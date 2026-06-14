import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  studentsTable,
  doubtSessionsTable,
  studyPlansTable,
  smartNotesTable,
  aiLogsTable,
  chatbotConfigTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";
import twilio from "twilio";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

function getJwtSecret(): string {
  return process.env.JWT_SECRET ?? "eden-dev-secret-please-set-jwt-secret-env";
}

function signStudentToken(studentId: number, plan: string): string {
  return jwt.sign({ id: studentId, plan }, getJwtSecret(), { expiresIn: "90d" });
}

function isBcryptHash(s: string): boolean {
  return s.startsWith("$2b$") || s.startsWith("$2a$");
}

// Twilio client (lazy init)
function getTwilioClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return null;
  return twilio(sid, token);
}

function cleanPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return "+91" + digits.slice(1);
  if (digits.length === 10) return "+91" + digits;
  if (!phone.startsWith("+")) return "+" + digits;
  return phone;
}

async function logAiActivity(studentId: number, type: string, subject?: string, topic?: string, prompt?: string, response?: string, metadata?: any) {
  try {
    await db.insert(aiLogsTable).values({
      studentId,
      type,
      subject: subject ?? null,
      topic: topic ?? null,
      prompt: prompt ? prompt.slice(0, 500) : null,
      response: response ? response.slice(0, 1000) : null,
      metadata: metadata ?? null,
    });
  } catch {}
}

const router: IRouter = Router();

// Send OTP via Twilio Verify
router.post("/send-otp", async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: "Phone number required" });

    const cleaned = cleanPhone(phone.toString().trim());
    const client = getTwilioClient();
    const verifySid = process.env.TWILIO_VERIFY_SID;

    if (!client || !verifySid) {
      console.log(`[OTP-dev] Twilio Verify not configured. Phone: ${cleaned}`);
      return res.json({ success: true, dev: true });
    }

    await client.verify.v2.services(verifySid)
      .verifications.create({ to: cleaned, channel: "sms" });

    return res.json({ success: true });
  } catch (err: any) {
    console.error("OTP send error:", err);
    return res.status(500).json({ error: "Failed to send OTP. Please check the number and try again." });
  }
});

// Verify OTP via Twilio Verify
router.post("/verify-otp", async (req, res) => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.status(400).json({ error: "Phone and OTP required" });

    const cleaned = cleanPhone(phone.toString().trim());
    const client = getTwilioClient();
    const verifySid = process.env.TWILIO_VERIFY_SID;

    if (!client || !verifySid) {
      console.log(`[OTP-dev] Dev mode — auto-approving OTP for ${cleaned}`);
      return res.json({ success: true, verified: true });
    }

    const check = await client.verify.v2
      .services(verifySid)
      .verificationChecks.create({ to: cleaned, code: otp.toString().trim() });

    if (check.status === "approved") {
      return res.json({ success: true, verified: true });
    } else {
      return res.status(400).json({ error: "Incorrect OTP. Please try again." });
    }
  } catch (err: any) {
    console.error("OTP verify error:", err);
    return res.status(400).json({ error: "OTP verification failed. Please try again." });
  }
});

// FREE PLAN LIMITS
const FREE_EXAM_PAPERS_PER_SUBJECT = 5;
const FREE_NOTES_LIMIT = 10;
const FREE_DOUBTS_PER_DAY = 20;

function serializeStudent(s: any) {
  return {
    id: s.id,
    fullName: s.fullName,
    email: s.email ?? null,
    class: s.class,
    board: s.board,
    schoolName: s.schoolName,
    parentWhatsapp: s.parentWhatsapp,
    edenScore: s.edenScore,
    plan: s.plan ?? "free",
    planActivatedAt: s.planActivatedAt ?? null,
    createdAt: s.createdAt,
  };
}

// Create student
router.post("/students", async (req, res) => {
  try {
    const { fullName, email, class: cls, board, schoolName, parentWhatsapp, password } = req.body;
    if (!fullName || !cls || !board || !schoolName || !parentWhatsapp || !password) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    // Check duplicate email
    if (email) {
      const existing = await db.select({ id: studentsTable.id }).from(studentsTable).where(eq(studentsTable.email, email.toLowerCase().trim()));
      if (existing.length > 0) {
        return res.status(409).json({ error: "An account with this email already exists." });
      }
    }
    // Hash password before storing
    const passwordHash = await bcrypt.hash(password, 10);
    const [student] = await db.insert(studentsTable).values({
      fullName,
      email: email ? email.toLowerCase().trim() : null,
      class: cls,
      board,
      schoolName,
      parentWhatsapp,
      passwordHash,
      edenScore: 0,
      previousScore: 0,
      plan: "free",
    }).returning();
    const token = signStudentToken(student.id, student.plan ?? "free");
    return res.status(201).json({ ...serializeStudent(student), token });
  } catch (err: any) {
    console.error(err);
    return res.status(500).json({ error: "Failed to create student" });
  }
});

// Login student — supports email or full name
router.post("/students/login", async (req, res) => {
  try {
    const { fullName, email, password } = req.body;
    if (!password) return res.status(400).json({ error: "Password required" });

    let student: any = null;

    // Try email first (new flow)
    if (email) {
      const rows = await db.select().from(studentsTable).where(eq(studentsTable.email, email.toLowerCase().trim()));
      if (rows.length > 0) student = rows[0];
    }

    // Fall back to fullName match (legacy + name-based login)
    if (!student && fullName) {
      const rows = await db.select().from(studentsTable).where(eq(studentsTable.fullName, fullName));
      if (rows.length > 0) student = rows[0];
    }

    if (!student) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Verify password — supports bcrypt hashes and legacy plaintext (lazy migration)
    let isValid = false;
    if (isBcryptHash(student.passwordHash)) {
      isValid = await bcrypt.compare(password, student.passwordHash);
    } else {
      // Legacy plaintext — compare directly, then re-hash for next time
      isValid = student.passwordHash === password;
      if (isValid) {
        const newHash = await bcrypt.hash(password, 10);
        await db.update(studentsTable).set({ passwordHash: newHash }).where(eq(studentsTable.id, student.id));
      }
    }

    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = signStudentToken(student.id, student.plan ?? "free");
    return res.json({ ...serializeStudent(student), token });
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
    return res.json(serializeStudent(student));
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
    return res.json(serializeStudent(student));
  } catch (err) {
    return res.status(500).json({ error: "Failed to update student" });
  }
});

// Usage stats for freemium tracking
router.get("/students/:id/usage", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const plan = student.plan ?? "free";

    const examRows = await db
      .select({
        subject: aiLogsTable.subject,
        count: sql<number>`count(*)`,
      })
      .from(aiLogsTable)
      .where(sql`${aiLogsTable.studentId} = ${studentId} AND ${aiLogsTable.type} = 'exam'`)
      .groupBy(aiLogsTable.subject);

    const examUsage: Record<string, number> = {};
    for (const row of examRows) {
      if (row.subject) examUsage[row.subject] = Number(row.count);
    }

    const [notesRes] = await db
      .select({ count: sql<number>`count(*)` })
      .from(smartNotesTable)
      .where(eq(smartNotesTable.studentId, studentId));
    const notesUsed = Number(notesRes?.count ?? 0);

    const [doubtsRes] = await db
      .select({ count: sql<number>`count(*)` })
      .from(aiLogsTable)
      .where(sql`${aiLogsTable.studentId} = ${studentId} AND ${aiLogsTable.type} = 'doubt' AND DATE(${aiLogsTable.createdAt}) = CURRENT_DATE`);
    const doubtsToday = Number(doubtsRes?.count ?? 0);

    return res.json({
      plan,
      limits: {
        examPapersPerSubject: plan === "paid" ? null : FREE_EXAM_PAPERS_PER_SUBJECT,
        notesTotal: plan === "paid" ? null : FREE_NOTES_LIMIT,
        doubtsPerDay: plan === "paid" ? null : FREE_DOUBTS_PER_DAY,
      },
      usage: {
        examPapersPerSubject: examUsage,
        notesTotal: notesUsed,
        doubtsToday,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to get usage" });
  }
});

// ============================================================
// ADMIN ROUTES
// ============================================================

// Admin middleware helper
function isAdmin(req: any): boolean {
  return req.headers["x-admin-phone"] === "7818093944";
}

// Admin — upgrade/downgrade via plan body (existing route)
router.post("/students/:id/upgrade", async (req, res) => {
  try {
    if (!isAdmin(req)) return res.status(403).json({ error: "Admin access required" });
    const studentId = parseInt(req.params.id);
    const { plan } = req.body;
    if (!["free", "paid"].includes(plan)) {
      return res.status(400).json({ error: "Invalid plan. Must be 'free' or 'paid'" });
    }
    const [student] = await db
      .update(studentsTable)
      .set({ plan, planActivatedAt: plan === "paid" ? new Date() : null })
      .where(eq(studentsTable.id, studentId))
      .returning();
    if (!student) return res.status(404).json({ error: "Student not found" });
    return res.json({ success: true, student: serializeStudent(student) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to upgrade plan" });
  }
});

// ✅ NEW: Admin — Activate Pro (called from admin panel)
router.post("/admin/students/:id/upgrade", async (req, res) => {
  try {
    if (!isAdmin(req)) return res.status(403).json({ error: "Admin access required" });
    const studentId = parseInt(req.params.id);
    const [student] = await db
      .update(studentsTable)
      .set({ plan: "paid", planActivatedAt: new Date() })
      .where(eq(studentsTable.id, studentId))
      .returning();
    if (!student) return res.status(404).json({ error: "Student not found" });
    console.log(`[Admin] ✅ Upgraded ${student.fullName} to Pro`);
    return res.json({ success: true, student: serializeStudent(student) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to upgrade plan" });
  }
});

// ✅ NEW: Admin — Revoke Pro (called from admin panel)
router.post("/admin/students/:id/downgrade", async (req, res) => {
  try {
    if (!isAdmin(req)) return res.status(403).json({ error: "Admin access required" });
    const studentId = parseInt(req.params.id);
    const [student] = await db
      .update(studentsTable)
      .set({ plan: "free", planActivatedAt: null })
      .where(eq(studentsTable.id, studentId))
      .returning();
    if (!student) return res.status(404).json({ error: "Student not found" });
    console.log(`[Admin] ⬇️ Downgraded ${student.fullName} to Free`);
    return res.json({ success: true, student: serializeStudent(student) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to downgrade plan" });
  }
});

// Socratic doubt session (streaming)
router.post("/students/:id/doubt-sessions", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { subject: subjectHint, question, conversationHistory = [] } = req.body;

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    const cls = student?.class ?? "8";
    const board = student?.board ?? "CBSE";

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const subjectLine = subjectHint
      ? `Subject: ${subjectHint}\nClass ${cls} context: ${getClassContext(cls, subjectHint)}`
      : `Auto-detect the subject from the student's question. You can assist with any Class ${cls} ${board} NCERT subject (Physics, Chemistry, Maths, Biology, English, Social Science, Economics, History, Geography, Accountancy, etc.).`;

    const systemPrompt = `You are Eden, a warm and encouraging AI tutor for a Class ${cls} ${board} student in India.
Your role is to use the Socratic method — guide the student to discover the answer themselves through questions, NOT by giving the answer directly.

${subjectLine}

Rules:
1. NEVER give the direct answer — always guide with questions
2. Ask 1-2 thoughtful guiding questions per response that build on what the student already knows
3. Use Class ${cls} NCERT syllabus for ${board} — stay within that scope
4. Keep language very simple and friendly for a Class ${cls} student (age ${getAge(cls)})
5. Use relatable examples from everyday Indian life (cricket, food, festivals, etc.)
6. If the student is stuck, offer a small hint but still frame it as a question
7. Be encouraging — celebrate small wins, never make the student feel bad
8. Responses should be 2-4 sentences maximum — use **bold** for key terms, bullet points for steps
9. Occasionally reference specific Class ${cls} ${board} chapters or concepts when relevant`;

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
      subject: subjectHint ?? "General",
      topic: question.slice(0, 100),
      questionsCount: 1,
    });

    logAiActivity(studentId, "doubt", subjectHint ?? "General", question.slice(0, 80), question, fullContent);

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

// Generate AI study plan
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

// Add weak topics from exam results to existing study plan
router.post("/students/:id/study-plan/add-weak-topics", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { weakTopics = [], subject = "General" } = req.body;

    if (!weakTopics.length) return res.status(400).json({ error: "No weak topics provided." });

    const [planRow] = await db.select().from(studyPlansTable).where(eq(studyPlansTable.studentId, studentId));
    if (!planRow) return res.status(404).json({ error: "No study plan found. Create a plan first from the Planner tab." });

    const days: any[] = Array.isArray(planRow.days) ? [...planRow.days] : [];
    const today = new Date().toISOString().split("T")[0];
    const DAILY_LIMIT_MINUTES = 180;
    const added: any[] = [];

    for (const wt of weakTopics) {
      const topicLabel = wt.topic ?? "Unknown Topic";
      const topicSubject = wt.subject ?? subject;

      const isDuplicate = days.some(d =>
        d.topic?.includes(`Revision: ${topicLabel}`) || d.topic === `Revision: ${topicLabel}`
      );
      if (isDuplicate) continue;

      const targetDay = days.find(d => {
        if (d.date < today || d.completed) return false;
        const dayTotal = days
          .filter(x => x.date === d.date)
          .reduce((acc: number, x: any) => acc + (x.durationMinutes ?? 0), 0);
        return dayTotal + 30 <= DAILY_LIMIT_MINUTES;
      });

      if (!targetDay) continue;

      const newTask = {
        date: targetDay.date,
        subject: topicSubject,
        topic: `Revision: ${topicLabel}`,
        tip: `Weak area from recent exam — practice more questions on this topic.`,
        durationMinutes: 30,
        completed: false,
      };
      days.push(newTask);
      added.push(newTask);
    }

    days.sort((a, b) => a.date.localeCompare(b.date));

    const [updated] = await db
      .update(studyPlansTable)
      .set({ days })
      .where(eq(studyPlansTable.studentId, studentId))
      .returning();

    return res.json({ plan: updated, added, skipped: weakTopics.length - added.length });
  } catch (err) {
    console.error("[add-weak-topics]", err);
    return res.status(500).json({ error: "Failed to add weak topics to plan" });
  }
});

// Apply strategy chat plan to the student's study plan
router.post("/students/:id/study-plan/apply-strategy", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { conversationHistory = [] } = req.body;

    if (!conversationHistory.length) {
      return res.status(400).json({ error: "No conversation to apply." });
    }

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    // Fetch existing plan
    const [existingPlan] = await db.select().from(studyPlansTable).where(eq(studyPlansTable.studentId, studentId));

    const today = new Date().toISOString().split("T")[0];
    const existingDays: Array<{ date: string; subject: string; topic: string; tip?: string; durationMinutes: number; completed: boolean }> =
      Array.isArray(existingPlan?.days) ? existingPlan.days as any[] : [];

    // Derive the daily limit from existing plan (default 2h)
    const dailyLimitMinutes = existingDays.length > 0
      ? (existingDays[0].durationMinutes ?? 120)
      : 120;

    // Use AI to extract structured tasks from the conversation
    const extractPrompt = `You are a study plan parser. Read this strategy chat conversation and extract all specific, actionable study tasks that were recommended.

For each task, output:
- date: YYYY-MM-DD (today is ${today}; if the AI said "Day 1" use today, "Day 2" use tomorrow, etc. If it said a specific date use that)
- subject: the subject name (e.g. "Physics", "Maths", "Chemistry")
- topic: the specific topic or chapter (e.g. "Newton's Laws of Motion", "Quadratic Equations")
- tip: a short study tip (max 8 words), or ""
- durationMinutes: estimated study duration in minutes (default 60 if not specified)

Return ONLY valid JSON in this exact format:
{"tasks":[{"date":"YYYY-MM-DD","subject":"Physics","topic":"Laws of Motion","tip":"Focus on applications","durationMinutes":60}]}

If no specific tasks or schedule was discussed, return: {"tasks":[]}

CONVERSATION:
${conversationHistory.map((m: { role: string; content: string }) => `${m.role === "user" ? "Student" : "AI"}: ${m.content}`).join("\n\n")}`;

    let extractedTasks: Array<{ date: string; subject: string; topic: string; tip: string; durationMinutes: number }> = [];
    try {
      const aiResp = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: extractPrompt }],
        max_tokens: 1000,
        temperature: 0.1,
        response_format: { type: "json_object" },
      });
      const raw = aiResp.choices[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(raw);
      extractedTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
    } catch (e) {
      console.error("[apply-strategy] extraction failed", e);
      return res.status(500).json({ error: "Could not extract tasks from conversation." });
    }

    if (extractedTasks.length === 0) {
      return res.json({ added: [], clashes: [], overloaded: [], message: "No specific tasks were found in the conversation. Keep chatting with the AI to get a concrete plan!", plan: existingPlan ?? null });
    }

    // Validate and deduplicate tasks
    const added: typeof existingDays = [];
    const clashes: string[] = [];
    const overloaded: string[] = [];

    // Build a map of date → total duration so far (existing + newly added in this batch)
    const dateMinutes: Record<string, number> = {};
    for (const day of existingDays) {
      if (!day.completed) {
        dateMinutes[day.date] = (dateMinutes[day.date] ?? 0) + (day.durationMinutes ?? 0);
      }
    }

    for (const task of extractedTasks) {
      const taskDate = task.date;
      if (!taskDate || taskDate < today) continue; // skip past dates

      // Clash check: same subject + topic already in existing or just-added
      const allDaysSoFar = [...existingDays, ...added];
      const hasClash = allDaysSoFar.some(
        d => d.date === taskDate && d.subject === task.subject &&
          d.topic.toLowerCase().includes(task.topic.toLowerCase().split(" ")[0])
      );
      if (hasClash) {
        clashes.push(`${task.subject} – "${task.topic}" on ${taskDate} (already in plan)`);
        continue;
      }

      // Overload check: total minutes on that date would exceed limit
      const currentMinutes = dateMinutes[taskDate] ?? 0;
      if (currentMinutes + task.durationMinutes > dailyLimitMinutes) {
        overloaded.push(`${task.subject} – "${task.topic}" on ${taskDate} (would exceed your ${dailyLimitMinutes / 60}h daily limit)`);
        continue;
      }

      // Add the task
      dateMinutes[taskDate] = currentMinutes + task.durationMinutes;
      added.push({
        date: taskDate,
        subject: task.subject,
        topic: task.topic,
        tip: task.tip || undefined,
        durationMinutes: task.durationMinutes,
        completed: false,
      });
    }

    // Persist: merge into existing plan (sorted by date)
    let updatedPlan = existingPlan;
    if (added.length > 0) {
      const mergedDays = [...existingDays, ...added].sort((a, b) => a.date.localeCompare(b.date));

      if (existingPlan) {
        const [p] = await db.update(studyPlansTable)
          .set({ days: mergedDays })
          .where(eq(studyPlansTable.id, existingPlan.id))
          .returning();
        updatedPlan = p;
      } else {
        // No plan yet — create one from strategy
        const [p] = await db.insert(studyPlansTable).values({
          studentId,
          days: mergedDays,
          examDate: null,
          targetSubject: added[0]?.subject ?? null,
        }).returning();
        updatedPlan = p;
      }
    }

    return res.json({ added, clashes, overloaded, plan: updatedPlan });
  } catch (err) {
    console.error("[apply-strategy]", err);
    return res.status(500).json({ error: "Failed to apply strategy." });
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
    // In the /students/:id/progress route
    // Replace this entire subjectPerformance block:

    const subjectPerformance = subjects.map((subject) => {
      const subjectSessions = recentSessions.filter(s => s.subject === subject);
      const subjectNotes = notes.filter(n => n.subject === subject);
      const doubtsCount = subjectSessions.length;
      const notesCount = subjectNotes.length;

      // Score based on actual activity — starts at 0
      const score = Math.min(100, (doubtsCount * 15) + (notesCount * 10));

      return {
        subject,
        status: score >= 70 ? "strong" : score >= 30 ? "needs_work" : "urgent",
        studyMinutesThisWeek: doubtsCount * 20,
        doubtsAsked: doubtsCount,
        notesCreated: notesCount,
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

// Generate AI note
router.post("/students/:id/notes", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { subject, topic } = req.body;

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const prompt = `Create structured revision notes for a Class ${student.class} ${student.board} student on:
Subject: ${subject}
Topic: ${topic}

Use EXACTLY this format with these section headers:

OVERVIEW:
Write 2 sentences explaining what this topic is and why it matters.

KEY CONCEPTS:
- Concept 1 — explanation
- Concept 2 — explanation
- Concept 3 — explanation
(6-8 bullet points total)

FORMULAS & RULES:
- Formula/Rule 1
- Formula/Rule 2
(skip this section if not applicable)

DIAGRAM NOTE:
Describe 1 simple diagram or visual that helps understand this topic.

COMMON MISTAKES:
- Mistake students make 1
- Mistake students make 2

EXAM TIP:
1-2 sentences on exactly what CBSE Class ${student.class} examiners ask.

KEY TERMS:
term1 | term2 | term3 | term4 | term5

Keep language simple for Class ${student.class} (age ${getAge(student.class)}). Under 400 words total.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 700,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.choices[0]?.message?.content ?? "";

    const keyTermsMatch = content.match(/KEY TERMS:\s*\n?(.*)/i);
    let keyTerms: string[] = [];
    if (keyTermsMatch) {
      keyTerms = keyTermsMatch[1]
        .split("|")
        .map((t: string) => t.trim())
        .filter((t: string) => t.length > 0 && t.length < 40)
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

    logAiActivity(studentId, "note", subject, topic, `Generate notes for ${topic} (${subject})`, content.slice(0, 500));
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
// EXAM PREDICTOR
// ============================================================
router.post("/students/:id/exam-predictor", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { subject, yearsBack = 8, targetClass } = req.body;

    if (!subject) return res.status(400).json({ error: "Subject is required" });

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    if ((student.plan ?? "free") === "free") {
      const [usageRes] = await db
        .select({ count: sql<number>`count(*)` })
        .from(aiLogsTable)
        .where(sql`${aiLogsTable.studentId} = ${studentId} AND ${aiLogsTable.type} = 'exam' AND lower(${aiLogsTable.subject}) = lower(${subject})`);
      const used = Number(usageRes?.count ?? 0);
      if (used >= FREE_EXAM_PAPERS_PER_SUBJECT) {
        return res.status(403).json({
          error: "FREE_LIMIT_REACHED",
          message: `You've used all ${FREE_EXAM_PAPERS_PER_SUBJECT} free ${subject} exam papers. Upgrade to Eden Pro for unlimited papers.`,
          used,
          limit: FREE_EXAM_PAPERS_PER_SUBJECT,
          subject,
        });
      }
    }

    const cls = targetClass ?? student.class;
    const currentYear = new Date().getFullYear();
    const fromYear = currentYear - parseInt(String(yearsBack));
    const clsNum = parseInt(cls);
    const isBoardClass = clsNum === 10 || clsNum === 12;
    const totalMarks = isBoardClass ? 80 : 60;
    const duration = isBoardClass ? "3 Hours" : "2.5 Hours";

    const structureGuide = isBoardClass ? `
BOARD EXAM PATTERN (Class ${cls} CBSE):
- Section A: 20 × 1 mark = 20 marks (MCQ, Assertion-Reason, True/False, VSA)
- Section B: 5 × 2 marks = 10 marks (Short Answer I)
- Section C: 6 × 3 marks = 18 marks (Short Answer II)
- Section D: 3 × 5 marks = 15 marks (Long Answer)
- Section E: 3 × 4 marks = 12 marks (Case-study / Source-based)
Total = ${totalMarks} marks, ${duration}
Use questions from ACTUAL Class ${cls} CBSE board papers (2018-${currentYear - 1}).
For Class 10/12, questions MUST follow the exact latest CBSE sample paper pattern.
Include Competency-Based Questions (CBQ) as per NEP 2020 reforms.` : `
SCHOOL EXAM PATTERN (Class ${cls}):
- Section A: 10 × 1 mark = 10 marks (MCQ, T/F)
- Section B: 5 × 2 marks = 10 marks (Short Answer)
- Section C: 5 × 4 marks = 20 marks (Long Answer)
- Section D: 2 × 5 marks = 10 marks (Value-based)
Total = ${totalMarks} marks, ${duration}`;

    const prompt = `You are an expert CBSE exam paper setter and analyst. You have detailed knowledge of EVERY Class ${cls} ${subject} CBSE board paper from ${fromYear} to ${currentYear - 1}.

${structureGuide}

Generate a complete predicted exam paper for Class ${cls} ${subject} based on PYQ analysis.

IMPORTANT RULES:
1. Questions MUST be based on actual NCERT Class ${cls} ${subject} syllabus
2. Use REAL topics that appeared in CBSE PYQs repeatedly
3. Follow the EXACT marking scheme above
4. MCQ options must be plausible with only one correct answer
5. Long answer questions must require detailed explanation
6. For Class 10/12: mark questions that appeared in board exams with high frequency

Respond ONLY with this exact JSON structure:
{
  "examPaper": {
    "title": "${currentYear}-${currentYear + 1} Predicted Paper",
    "board": "CBSE",
    "class": "${cls}",
    "subject": "${subject}",
    "totalMarks": ${totalMarks},
    "duration": "${duration}",
    "generalInstructions": [
      "All questions are compulsory.",
      "The question paper has five sections.",
      "There is no overall choice. However, internal choices have been provided.",
      "Figures to the right indicate full marks.",
      "Write neatly and legibly."
    ],
    "sections": [
      {
        "name": "Section A",
        "description": "Multiple Choice / Objective Questions",
        "totalMarks": 20,
        "questions": [
          {
            "qNo": 1,
            "type": "mcq",
            "question": "Full question text",
            "options": ["(a) Option A", "(b) Option B", "(c) Option C", "(d) Option D"],
            "correctAnswer": "(b) Option B",
            "marks": 1,
            "topic": "Topic name",
            "chapter": "Chapter name",
            "likelihood": "very_likely"
          }
        ]
      }
    ]
  },
  "pyqAnalysis": {
    "totalPapersAnalyzed": ${yearsBack},
    "yearsRange": "${fromYear}–${currentYear - 1}",
    "topFrequentTopics": [
      {"topic": "Topic", "timesAsked": 7, "avgMarks": 3, "trend": "increasing"}
    ],
    "chapterWeightage": [
      {"chapter": "Chapter", "weightagePercent": 20, "mustStudy": true}
    ],
    "examStrategy": {
      "mustDoTopics": ["Topic 1", "Topic 2"],
      "lastMinuteTips": ["Tip 1", "Tip 2", "Tip 3"],
      "expectedDifficulty": "${isBoardClass ? "board-level" : "moderate"}"
    }
  }
}

Generate questions for ALL sections. For Section A include at least 10 questions. Make questions REAL and educationally sound.`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 10000,
      messages: [{ role: "user", content: prompt }],
    });

    const usage = response.usage;
    console.log("=== EXAM PREDICTOR TOKEN USAGE ===");
    console.log("Input tokens:", usage?.prompt_tokens);
    console.log("Output tokens:", usage?.completion_tokens);
    console.log("Total tokens:", usage?.total_tokens);
    const cost = ((usage?.prompt_tokens ?? 0) * 0.0000025) + ((usage?.completion_tokens ?? 0) * 0.00001);
    console.log("Estimated cost: $" + cost.toFixed(4));
    console.log("==================================");

    const raw = response.choices[0]?.message?.content ?? "{}";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(500).json({ error: "Failed to parse AI response" });

    const result = JSON.parse(jsonMatch[0]);

    if (!result.examPaper || !result.examPaper.sections || result.examPaper.sections.length === 0) {
      return res.status(500).json({ error: "AI returned incomplete paper. Please try again." });
    }

    logAiActivity(studentId, "exam", subject, `Class ${cls} ${subject} Paper`, `Generate board exam paper`, result.examPaper?.title ?? "", { cls });

    return res.json({ ...result, generatedAt: new Date().toISOString() });
  } catch (err) {
    console.error("Exam predictor error:", err);
    return res.status(500).json({ error: "Failed to generate exam prediction" });
  }
});

// Generate solutions
router.post("/students/:id/exam-solutions", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { examPaper } = req.body;

    if (!examPaper) return res.status(400).json({ error: "Exam paper is required" });

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const allQuestions: any[] = [];
    for (const section of (examPaper.sections ?? [])) {
      for (const q of (section.questions ?? [])) {
        allQuestions.push({ qNo: q.qNo, section: section.name, question: q.question, type: q.type, marks: q.marks, topic: q.topic, chapter: q.chapter, correctAnswer: q.correctAnswer, options: q.options });
      }
    }

    const prompt = `You are an expert CBSE teacher for Class ${examPaper.class} ${examPaper.subject}.

Provide step-by-step board-style solutions for every question in this exam paper.

Questions:
${allQuestions.map(q => `Q${q.qNo} [${q.marks}m, ${q.type}] - ${q.question}${q.options ? "\nOptions: " + q.options.join(" | ") : ""}${q.correctAnswer ? "\nAnswer: " + q.correctAnswer : ""}`).join("\n\n")}

Rules:
1. For MCQs: State the correct answer and EXPLAIN why it is correct
2. For short/long answers: Write a complete point-by-point answer for full CBSE marks
3. Use "Step 1:", "Step 2:" for numerical questions
4. Keep language appropriate for Class ${examPaper.class} students
5. For Class 10/12: follow CBSE marking scheme

Respond with JSON:
{
  "solutions": [
    {
      "qNo": 1,
      "solution": "Step-by-step solution here (use \\n for line breaks)",
      "keyPoints": ["Key point 1", "Key point 2"],
      "marksBreakdown": "1 mark for correct identification"
    }
  ]
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 10000,
      messages: [{ role: "user", content: prompt }],
    });

    const usage = response.usage;
    console.log("=== SOLUTIONS TOKEN USAGE ===");
    console.log("Input tokens:", usage?.prompt_tokens);
    console.log("Output tokens:", usage?.completion_tokens);
    console.log("Total tokens:", usage?.total_tokens);
    const cost = ((usage?.prompt_tokens ?? 0) * 0.0000025) + ((usage?.completion_tokens ?? 0) * 0.00001);
    console.log("Estimated cost: $" + cost.toFixed(4));
    console.log("=============================");

    const raw = response.choices[0]?.message?.content ?? "{}";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(500).json({ error: "Failed to parse solutions" });

    const result = JSON.parse(jsonMatch[0]);
    return res.json(result);
  } catch (err) {
    console.error("Solutions error:", err);
    return res.status(500).json({ error: "Failed to generate solutions" });
  }
});

// ============================================================
// STRATEGY CHAT (replaces Planner — uses master prompt from DB)
// ============================================================
router.post("/students/:id/strategy-chat", async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const { messages: conversationHistory = [], userMessage } = req.body;

    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    const cls = student?.class ?? "10";
    const board = student?.board ?? "CBSE";

    // Fetch master prompt from DB
    let masterPrompt = `You are Eden, a warm and encouraging study strategist for Indian Class 10/11/12 students. 
Ask one clear question at a time to understand the student's exam situation, then generate a detailed day-wise study plan.
Focus on CBSE/board exam preparation. Be specific, practical, and motivating.
After collecting information about their exam, timeline, hours available, weak subjects, and study preferences, 
generate a concrete day-wise study plan prioritizing weak subjects and high-weightage topics.`;

    try {
      const [config] = await db.select().from(chatbotConfigTable).where(eq(chatbotConfigTable.configKey, "strategy_master_prompt"));
      if (config?.configValue) masterPrompt = config.configValue;
    } catch {}

    const systemPrompt = `${masterPrompt}

Student context: Class ${cls} ${board} student, Name: ${student?.fullName ?? "Student"}
Today's date: ${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`;

    const messages: any[] = [
      { role: "system", content: systemPrompt },
      ...conversationHistory,
      { role: "user", content: userMessage },
    ];

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");

    const stream = await openai.chat.completions.create({
      model: "gpt-4o",
      messages,
      stream: true,
      max_tokens: 1500,
      temperature: 0.7,
    });

    let fullContent = "";
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? "";
      if (text) {
        fullContent += text;
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();

    logAiActivity(studentId, "plan", undefined, "Strategy chat", userMessage, fullContent.slice(0, 500));
  } catch (err) {
    console.error(err);
    res.write(`data: ${JSON.stringify({ error: "Failed to generate strategy" })}\n\n`);
    res.end();
  }
});

// ============================================================
// Helper functions
// ============================================================
function getClassContext(cls: string, subject: string): string {
  const contexts: Record<string, string> = {
    "6": "Class 6 students are transitioning from primary school. Use very simple language, everyday analogies, and lots of encouragement. Avoid complex terminology.",
    "7": "Class 7 students are building on Class 6 concepts. They can handle slightly more abstract thinking. Relate to daily life examples.",
    "8": "Class 8 students are developing analytical skills. They understand cause-effect relationships. Help them connect concepts together.",
    "9": "Class 9 students are entering the board exam years. They need to think analytically. Help them understand applications and exam patterns.",
    "10": "Class 10 is a BOARD EXAM year. Students need precise, exam-ready answers. Follow CBSE marking scheme. Teach them how to write answers that score full marks. Emphasize key terms, diagrams, and structured responses.",
    "11": "Class 11 students are transitioning to senior secondary level with advanced concepts. Be thorough and conceptually clear. Prepare them for JEE/NEET/board level thinking.",
    "12": "Class 12 is a BOARD EXAM year and the gateway to college. Be highly precise and exam-focused. Every answer should follow CBSE/ICSE board patterns. Students need answers that can score 5/5 in boards. Cover all aspects of the topic comprehensively.",
  };
  return contexts[cls] ?? contexts["9"];
}

function getAge(cls: string): string {
  const ages: Record<string, string> = {
    "6": "11-12",
    "7": "12-13",
    "8": "13-14",
    "9": "14-15",
    "10": "15-16",
    "11": "16-17",
    "12": "17-18",
  };
  return ages[cls] ?? "13-14";
}

export default router;