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
      edenScore: 0,
      previousScore: 0,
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

// Socratic doubt session (streaming) — personalized to student's class
router.post("/students/:id/doubt-sessions", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { subject, question, conversationHistory = [] } = req.body;

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    const cls = student?.class ?? "8";
    const board = student?.board ?? "CBSE";

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const systemPrompt = `You are Eden, a warm and encouraging AI tutor for a Class ${cls} ${board} student in India.
Your role is to use the Socratic method — guide the student to discover the answer themselves through questions, NOT by giving the answer directly.

Class ${cls} context: ${getClassContext(cls, subject)}

Rules:
1. NEVER give the direct answer — always guide with questions
2. Ask 1-2 thoughtful guiding questions per response that build on what the student already knows
3. Use Class ${cls} NCERT syllabus for ${board} — stay within that scope
4. Keep language very simple and friendly for a Class ${cls} student (age ${getAge(cls)})
5. Use relatable examples from everyday Indian life (cricket, food, festivals, etc.)
6. If the student is stuck, offer a small hint but still frame it as a question
7. Be encouraging — celebrate small wins, never make the student feel bad
8. Responses should be 2-4 sentences maximum
9. Occasionally reference specific Class ${cls} ${board} chapters or concepts when relevant

Subject: ${subject}`;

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

    await db.insert(doubtSessionsTable).values({
      studentId,
      subject,
      topic: question.slice(0, 100),
      questionsCount: 1,
    });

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

// Generate AI-powered study plan personalised to student's class
router.post("/students/:id/study-plan", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { examDate, targetSubject, dailyHours = 2 } = req.body;

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const today = new Date();
    const exam = new Date(examDate);
    const daysUntilExam = Math.max(1, Math.floor((exam.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
    const planDays = Math.min(daysUntilExam, 14);

    // Use AI to generate class-specific topics for the study plan
    const planPrompt = `Generate a ${planDays}-day study plan for a Class ${student.class} ${student.board} student.
Target subject: ${targetSubject} (give this 60% of the days)
Other subjects: Maths, Science, English, Hindi, Social Science (share remaining 40%)
Daily study time: ${dailyHours} hours

For each day provide EXACTLY this JSON format (no markdown, just raw JSON array):
[
  {"day": 1, "subject": "Maths", "topic": "Polynomials - Types and Degree", "tip": "Focus on examples"},
  ...
]

Rules:
- Use actual Class ${student.class} ${student.board} NCERT chapter names and topics
- Topics must be specific (e.g., "Fractions - LCM and HCF" not just "Fractions")
- Vary topics across the plan — don't repeat
- For target subject, cover high-weightage chapters first
- Keep tips short and actionable (max 8 words)
Generate exactly ${planDays} items.`;

    let aiDays: Array<{ day: number; subject: string; topic: string; tip: string }> = [];
    try {
      const aiResponse = await openai.chat.completions.create({
        model: "gpt-5.2",
        max_completion_tokens: 2000,
        messages: [{ role: "user", content: planPrompt }],
      });
      const raw = aiResponse.choices[0]?.message?.content ?? "[]";
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        aiDays = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.error("AI plan generation failed, using fallback", e);
    }

    const subjects = ["Maths", "Science", "English", "Hindi", "Social Science"];
    const days = [];
    for (let i = 0; i < planDays; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const aiDay = aiDays[i];
      const fallbackSubject = i < Math.floor(planDays / 2) ? targetSubject : subjects[i % subjects.length];
      days.push({
        date: date.toISOString().split("T")[0],
        subject: aiDay?.subject ?? fallbackSubject,
        topic: aiDay?.topic ?? `${fallbackSubject} - Chapter ${Math.floor(i / 2) + 1}`,
        tip: aiDay?.tip ?? "Review your notes",
        durationMinutes: dailyHours * 60,
        completed: false,
      });
    }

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

// Delete study plan
router.delete("/students/:id/study-plan", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    await db.delete(studyPlansTable).where(eq(studyPlansTable.studentId, studentId));
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete study plan" });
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

    const recentSessions = await db.select().from(doubtSessionsTable).where(eq(doubtSessionsTable.studentId, studentId));
    const notes = await db.select().from(smartNotesTable).where(eq(smartNotesTable.studentId, studentId));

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

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    return res.json({
      edenScore: student.edenScore,
      previousScore: student.previousScore,
      subjectPerformance,
      totalStudyMinutesThisWeek: recentSessions.length * 20,
      doubtsAskedThisWeek: recentSessions.length,
      planFollowedDays: completedDays,
      planTotalDays: planDays.length,
      topicsRevised: notes.length,
      streakDays: Math.min(completedDays, 7),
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
    const notes = await db.select().from(smartNotesTable).where(eq(smartNotesTable.studentId, studentId));
    const filtered = subject ? notes.filter(n => n.subject === subject) : notes;
    return res.json(filtered);
  } catch (err) {
    return res.status(500).json({ error: "Failed to get notes" });
  }
});

// Generate AI note — personalised to student's class
router.post("/students/:id/notes", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { subject, topic } = req.body;

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const prompt = `Create concise revision notes for a Class ${student.class} ${student.board} student on:
Subject: ${subject}
Topic: ${topic}

Format (plain text only, no markdown symbols):
Start with a 1-sentence overview of the topic.
Then list 6-8 key points, each starting with a bullet (•).
Then write "KEY TERMS:" followed by 4-6 important terms with short definitions (term: definition).
End with "EXAM TIP:" and 1-2 sentences on what examiners typically ask about this topic in Class ${student.class} ${student.board} exams.

Make the language appropriate for a Class ${student.class} student (age ${getAge(student.class)}).
Keep total under 350 words. Use Indian examples where relevant.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 700,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.choices[0]?.message?.content ?? "";

    // Extract key terms from content
    const keyTermsMatch = content.match(/KEY TERMS:([\s\S]*?)(?:EXAM TIP:|$)/i);
    let keyTerms: string[] = [];
    if (keyTermsMatch) {
      keyTerms = keyTermsMatch[1]
        .split("\n")
        .map(line => line.split(":")[0].replace(/^[•\-\*\s]+/, "").trim())
        .filter(t => t.length > 0 && t.length < 40)
        .slice(0, 6);
    }
    if (keyTerms.length === 0) {
      keyTerms = topic.split(" ").slice(0, 4).concat([subject]).filter(Boolean);
    }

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

// ============================================================
// EXAM PREDICTOR — analyze CBSE PYQ patterns & predict questions
// ============================================================
router.post("/students/:id/exam-predictor", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { subject, yearsBack = 8, targetClass } = req.body;

    if (!subject) return res.status(400).json({ error: "Subject is required" });

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const cls = targetClass ?? student.class;
    const currentYear = new Date().getFullYear();
    const fromYear = currentYear - parseInt(String(yearsBack));

    const prompt = `You are an expert CBSE exam analyst with deep knowledge of Class ${cls} question papers from ${fromYear} to ${currentYear - 1}.

Analyze the CBSE Class ${cls} ${subject} previous year question papers from the last ${yearsBack} years and generate an exam prediction report.

Respond ONLY with valid JSON in this exact format:
{
  "analysis": {
    "totalQuestionsAnalyzed": 120,
    "examYearsAnalyzed": "${fromYear}–${currentYear - 1}",
    "topFrequentTopics": [
      {"topic": "Topic name", "frequency": 8, "avgMarks": 3, "trend": "increasing"},
      {"topic": "Topic name", "frequency": 6, "avgMarks": 5, "trend": "stable"}
    ],
    "chapterWeightage": [
      {"chapter": "Chapter name", "weightagePercent": 25, "mustStudy": true},
      {"chapter": "Chapter name", "weightagePercent": 15, "mustStudy": true}
    ],
    "questionTypeBreakdown": [
      {"type": "MCQ (1 mark)", "percentage": 20},
      {"type": "Short Answer (2 marks)", "percentage": 30},
      {"type": "Long Answer (5 marks)", "percentage": 25}
    ]
  },
  "predictedQuestions": [
    {
      "question": "Full question text here",
      "marks": 3,
      "topic": "Topic name",
      "chapter": "Chapter name",
      "likelihood": "very_likely",
      "frequency": "Asked 6 times in last ${yearsBack} years",
      "hint": "Think about..."
    }
  ],
  "examStrategy": {
    "mustDoTopics": ["Topic 1", "Topic 2", "Topic 3"],
    "skipIfShortOnTime": ["Topic A", "Topic B"],
    "lastMinuteTips": ["Tip 1 (concise)", "Tip 2", "Tip 3"],
    "expectedDifficulty": "moderate"
  }
}

Rules:
- Use REAL Class ${cls} CBSE ${subject} syllabus topics
- Base predictions on actual CBSE PYQ patterns — topics asked repeatedly are more likely
- Include 8-10 predicted questions with high exam relevance
- Vary question types: MCQ, short answer (2-3 marks), long answer (5 marks)
- Mark likelihood as: "very_likely" (asked 5+ times), "likely" (asked 3-4 times), "possible" (asked 1-2 times)
- Include hints for each question to guide revision
- Make examStrategy genuinely useful for a Class ${cls} student`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 3000,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(500).json({ error: "Failed to parse AI response" });

    const result = JSON.parse(jsonMatch[0]);
    return res.json({ ...result, class: cls, subject, yearsBack, generatedAt: new Date().toISOString() });
  } catch (err) {
    console.error("Exam predictor error:", err);
    return res.status(500).json({ error: "Failed to generate exam prediction" });
  }
});

// ============================================================
// Helper functions
// ============================================================
function getClassContext(cls: string, subject: string): string {
  const contexts: Record<string, string> = {
    "6": "Students in Class 6 are transitioning from primary school. They are learning foundational concepts. Use very simple language, analogies to everyday objects, and lots of encouragement.",
    "7": "Class 7 students are building on Class 6 concepts. They can handle slightly more abstract thinking. Relate concepts to things they observe in daily life.",
    "8": "Class 8 students are preparing for board-exam style thinking. They understand cause-effect relationships. Help them connect different concepts together.",
    "9": "Class 9 students are entering the board exam years. They need to think analytically and understand applications. Help them think like an examiner.",
  };
  return contexts[cls] ?? contexts["8"];
}

function getAge(cls: string): string {
  const ages: Record<string, string> = {
    "6": "11-12",
    "7": "12-13",
    "8": "13-14",
    "9": "14-15",
  };
  return ages[cls] ?? "13-14";
}

export default router;
