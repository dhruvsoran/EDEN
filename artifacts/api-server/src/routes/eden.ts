import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  studentsTable,
  doubtSessionsTable,
  studyPlansTable,
  smartNotesTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

// Create student
router.post("/students", async (req, res) => {
  try {
    const { fullName, class: cls, board, schoolName, parentWhatsapp, password } = req.body;
    if (!fullName || !cls || !board || !schoolName || !parentWhatsapp || !password) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const [student] = await db.insert(studentsTable).values({
      fullName,
      class: cls,
      board,
      schoolName,
      parentWhatsapp,
      passwordHash: password,
      edenScore: 50,
      previousScore: 50,
    }).returning();
    return res.status(201).json({
      id: student.id,
      fullName: student.fullName,
      class: student.class,
      board: student.board,
      schoolName: student.schoolName,
      parentWhatsapp: student.parentWhatsapp,
      edenScore: student.edenScore,
      createdAt: student.createdAt,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to create student" });
  }
});

// Login student
router.post("/students/login", async (req, res) => {
  try {
    const { fullName, password } = req.body;
    const [student] = await db
      .select()
      .from(studentsTable)
      .where(eq(studentsTable.fullName, fullName));
    if (!student || student.passwordHash !== password) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    return res.json({
      id: student.id,
      fullName: student.fullName,
      class: student.class,
      board: student.board,
      schoolName: student.schoolName,
      parentWhatsapp: student.parentWhatsapp,
      edenScore: student.edenScore,
      createdAt: student.createdAt,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Login failed" });
  }
});

// Get student
router.get("/students/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, id));
    if (!student) return res.status(404).json({ error: "Student not found" });
    return res.json({
      id: student.id,
      fullName: student.fullName,
      class: student.class,
      board: student.board,
      schoolName: student.schoolName,
      parentWhatsapp: student.parentWhatsapp,
      edenScore: student.edenScore,
      createdAt: student.createdAt,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to get student" });
  }
});

// Update student
router.put("/students/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { fullName, class: cls, board, schoolName, parentWhatsapp } = req.body;
    const [student] = await db
      .update(studentsTable)
      .set({ ...(fullName && { fullName }), ...(cls && { class: cls }), ...(board && { board }), ...(schoolName && { schoolName }), ...(parentWhatsapp && { parentWhatsapp }) })
      .where(eq(studentsTable.id, id))
      .returning();
    if (!student) return res.status(404).json({ error: "Student not found" });
    return res.json({
      id: student.id,
      fullName: student.fullName,
      class: student.class,
      board: student.board,
      schoolName: student.schoolName,
      parentWhatsapp: student.parentWhatsapp,
      edenScore: student.edenScore,
      createdAt: student.createdAt,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update student" });
  }
});

// Socratic doubt session (streaming)
router.post("/students/:id/doubt-sessions", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { subject, question, conversationHistory = [] } = req.body;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const systemPrompt = `You are Eden, a friendly AI study companion for Class 6-9 students in India. 
Your role is to help students understand topics using the Socratic method - NEVER give direct answers.
Instead, ask guiding questions that lead the student to figure out the answer themselves.

Rules:
1. NEVER give the direct answer to the question
2. Ask 1-2 thoughtful guiding questions that help the student think step by step
3. Keep language simple and friendly for ages 11-15
4. Stay strictly within NCERT / Board syllabus for ${subject}
5. If the student seems stressed or stuck, be encouraging and supportive
6. Keep responses concise - 2-4 sentences maximum
7. Use relatable examples from everyday Indian life

Current subject: ${subject}`;

    const messages = [
      { role: "system" as const, content: systemPrompt },
      ...conversationHistory.map((m: { role: string; content: string }) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user" as const, content: question },
    ];

    const stream = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 500,
      messages,
      stream: true,
    });

    let fullContent = "";
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullContent += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    // Save doubt session
    await db.insert(doubtSessionsTable).values({
      studentId,
      subject,
      topic: question.slice(0, 100),
      questionsCount: 1,
    });

    // Update Eden score
    const currentStudents = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (currentStudents[0]) {
      const newScore = Math.min(100, currentStudents[0].edenScore + 2);
      await db.update(studentsTable).set({ previousScore: currentStudents[0].edenScore, edenScore: newScore }).where(eq(studentsTable.id, studentId));
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error(err);
    res.write(`data: ${JSON.stringify({ error: "Failed to process doubt" })}\n\n`);
    res.end();
  }
});

// Get doubt history
router.get("/students/:id/doubt-history", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const sessions = await db
      .select()
      .from(doubtSessionsTable)
      .where(eq(doubtSessionsTable.studentId, studentId));
    return res.json(sessions);
  } catch (err) {
    return res.status(500).json({ error: "Failed to get doubt history" });
  }
});

// Get study plan
router.get("/students/:id/study-plan", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const [plan] = await db
      .select()
      .from(studyPlansTable)
      .where(eq(studyPlansTable.studentId, studentId));
    if (!plan) return res.status(404).json({ error: "No study plan found" });
    return res.json(plan);
  } catch (err) {
    return res.status(500).json({ error: "Failed to get study plan" });
  }
});

// Generate study plan
router.post("/students/:id/study-plan", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { examDate, targetSubject, dailyHours = 2 } = req.body;

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const subjects = ["Maths", "Science", "English", "Hindi", "Social Science"];
    const today = new Date();
    const exam = new Date(examDate);
    const daysUntilExam = Math.max(1, Math.floor((exam.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));

    const days = [];
    for (let i = 0; i < Math.min(daysUntilExam, 14); i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const subject = i < Math.floor(daysUntilExam / 2) ? targetSubject : subjects[i % subjects.length];
      days.push({
        date: date.toISOString().split("T")[0],
        subject,
        topic: `${subject} - Chapter ${Math.floor(i / 2) + 1}`,
        durationMinutes: dailyHours * 60,
        completed: false,
      });
    }

    // Delete existing plan
    await db.delete(studyPlansTable).where(eq(studyPlansTable.studentId, studentId));

    const [plan] = await db.insert(studyPlansTable).values({
      studentId,
      days,
      examDate,
      targetSubject,
    }).returning();

    return res.json(plan);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to generate study plan" });
  }
});

// Update study plan day
router.patch("/students/:id/study-plan/days/:dayIndex", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const dayIndex = parseInt(req.params.dayIndex);
    const { completed } = req.body;

    const [plan] = await db.select().from(studyPlansTable).where(eq(studyPlansTable.studentId, studentId));
    if (!plan) return res.status(404).json({ error: "Plan not found" });

    const days = plan.days as Array<{ date: string; subject: string; topic: string; durationMinutes: number; completed: boolean }>;
    if (days[dayIndex]) {
      days[dayIndex].completed = completed;
      await db.update(studyPlansTable).set({ days }).where(eq(studyPlansTable.id, plan.id));
    }

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update study plan" });
  }
});

// Get progress
router.get("/students/:id/progress", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const recentSessions = await db.select().from(doubtSessionsTable).where(eq(doubtSessionsTable.studentId, studentId));

    const subjects = ["Maths", "Science", "English", "Hindi", "Social Science"];
    const subjectPerformance = subjects.map((subject) => {
      const subjectSessions = recentSessions.filter(s => s.subject === subject);
      const doubtsCount = subjectSessions.length;
      const score = Math.min(100, 40 + doubtsCount * 10);
      return {
        subject,
        status: score >= 70 ? "strong" : score >= 40 ? "needs_work" : "urgent",
        studyMinutesThisWeek: doubtsCount * 20,
        doubtsAsked: doubtsCount,
        score,
      };
    });

    const [plan] = await db.select().from(studyPlansTable).where(eq(studyPlansTable.studentId, studentId));
    const planDays = (plan?.days as Array<{ completed: boolean }>) ?? [];
    const completedDays = planDays.filter(d => d.completed).length;

    return res.json({
      edenScore: student.edenScore,
      previousScore: student.previousScore,
      subjectPerformance,
      totalStudyMinutesThisWeek: recentSessions.length * 20,
      doubtsAskedThisWeek: recentSessions.length,
      planFollowedDays: completedDays,
      planTotalDays: planDays.length,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to get progress" });
  }
});

// Get notes
router.get("/students/:id/notes", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const subject = req.query.subject as string | undefined;
    let query = db.select().from(smartNotesTable).where(eq(smartNotesTable.studentId, studentId));
    const notes = await query;
    const filtered = subject ? notes.filter(n => n.subject === subject) : notes;
    return res.json(filtered);
  } catch (err) {
    return res.status(500).json({ error: "Failed to get notes" });
  }
});

// Generate note
router.post("/students/:id/notes", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { subject, topic } = req.body;

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const prompt = `Generate concise revision notes for a Class ${student.class} ${student.board} student on the topic: "${topic}" from ${subject}.

Format as:
- 5-8 bullet points covering key concepts
- Simple language for ages 11-15
- Include 3-5 key terms with brief definitions
- End with 1-2 exam tips

Keep it under 300 words. Use plain text, no markdown.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 500,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.choices[0]?.message?.content ?? "";

    // Extract key terms (simplified)
    const keyTerms = topic.split(" ").slice(0, 5).concat([subject]).filter(Boolean);

    const [note] = await db.insert(smartNotesTable).values({
      studentId,
      subject,
      topic,
      content,
      keyTerms,
    }).returning();

    return res.status(201).json(note);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to generate note" });
  }
});

// Delete note
router.delete("/students/:id/notes/:noteId", async (req, res) => {
  try {
    const noteId = parseInt(req.params.noteId);
    await db.delete(smartNotesTable).where(eq(smartNotesTable.id, noteId));
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete note" });
  }
});

export default router;
