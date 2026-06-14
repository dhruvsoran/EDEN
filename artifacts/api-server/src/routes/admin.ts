import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { studentsTable, smartNotesTable, doubtSessionsTable, studyPlansTable, aiLogsTable, chatbotConfigTable, guestSessionsTable, examAttemptsTable } from "@workspace/db";
import { eq, desc, count, sql } from "drizzle-orm";
import jwt from "jsonwebtoken";

const router: IRouter = Router();

function getAdminJwtSecret(): string {
  return process.env.JWT_SECRET ?? "eden-dev-secret-please-set-jwt-secret-env";
}

// Middleware — verify admin JWT token
function requireAdmin(req: any, res: any, next: any) {
  const auth = req.headers["authorization"] as string | undefined;
  // Support legacy x-admin-phone header during transition
  const legacyPhone = req.headers["x-admin-phone"] as string | undefined;

  if (auth?.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(auth.slice(7), getAdminJwtSecret()) as any;
      if (payload.role === "admin") return next();
    } catch {}
    return res.status(403).json({ error: "Invalid or expired admin token" });
  }

  // Legacy fallback (phone header) — still accepted for now
  if (legacyPhone === (process.env.ADMIN_PHONE ?? "7818093944")) return next();

  return res.status(403).json({ error: "Access denied" });
}

// Admin login — verifies name + password server-side
router.post("/login", (req, res) => {
  const { name, password, phone } = req.body;

  const adminName = process.env.ADMIN_NAME ?? "Dhruv";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "199999";
  const adminPhone = process.env.ADMIN_PHONE ?? "7818093944";

  // New: name + password login
  if (name !== undefined || password !== undefined) {
    if (name?.trim() === adminName && password === adminPassword) {
      const token = jwt.sign({ role: "admin" }, getAdminJwtSecret(), { expiresIn: "24h" });
      return res.json({ success: true, role: "admin", token });
    }
    return res.status(401).json({ error: "Invalid admin credentials" });
  }

  // Legacy: phone-only login
  if (phone === adminPhone) {
    const token = jwt.sign({ role: "admin" }, getAdminJwtSecret(), { expiresIn: "24h" });
    return res.json({ success: true, role: "admin", phone, token });
  }
  return res.status(401).json({ error: "Invalid admin credentials" });
});

// Dashboard stats
router.get("/stats", requireAdmin, async (_req, res) => {
  try {
    const [studentCount] = await db.select({ count: count() }).from(studentsTable);
    const [noteCount] = await db.select({ count: count() }).from(smartNotesTable);
    const [doubtCount] = await db.select({ count: count() }).from(doubtSessionsTable);
    const [logCount] = await db.select({ count: count() }).from(aiLogsTable);

    // Class distribution
    const classDist = await db
      .select({ class: studentsTable.class, count: count() })
      .from(studentsTable)
      .groupBy(studentsTable.class)
      .orderBy(studentsTable.class);

    // Board distribution
    const boardDist = await db
      .select({ board: studentsTable.board, count: count() })
      .from(studentsTable)
      .groupBy(studentsTable.board);

    // Recent activity (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [recentStudents] = await db
      .select({ count: count() })
      .from(studentsTable)
      .where(sql`${studentsTable.createdAt} >= ${sevenDaysAgo}`);

    const [recentLogs] = await db
      .select({ count: count() })
      .from(aiLogsTable)
      .where(sql`${aiLogsTable.createdAt} >= ${sevenDaysAgo}`);

    // Top AI log types
    const logTypeDist = await db
      .select({ type: aiLogsTable.type, count: count() })
      .from(aiLogsTable)
      .groupBy(aiLogsTable.type);

    return res.json({
      totalStudents: studentCount.count,
      totalNotes: noteCount.count,
      totalDoubts: doubtCount.count,
      totalAiLogs: logCount.count,
      newStudentsThisWeek: recentStudents.count,
      aiCallsThisWeek: recentLogs.count,
      classDist,
      boardDist,
      logTypeDist,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch stats" });
  }
});

// Get all students
router.get("/students", requireAdmin, async (_req, res) => {
  try {
    const students = await db
      .select({
        id: studentsTable.id,
        fullName: studentsTable.fullName,
        class: studentsTable.class,
        board: studentsTable.board,
        schoolName: studentsTable.schoolName,
        parentWhatsapp: studentsTable.parentWhatsapp,
        edenScore: studentsTable.edenScore,
        createdAt: studentsTable.createdAt,
      })
      .from(studentsTable)
      .orderBy(desc(studentsTable.createdAt));

    // Add AI log counts per student
    const logCounts = await db
      .select({ studentId: aiLogsTable.studentId, count: count() })
      .from(aiLogsTable)
      .groupBy(aiLogsTable.studentId);

    const countMap = new Map(logCounts.map(r => [r.studentId, r.count]));

    return res.json(students.map(s => ({
      ...s,
      aiInteractions: countMap.get(s.id) ?? 0,
    })));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch students" });
  }
});

// Get a single student's profile + all their AI logs
router.get("/students/:id", requireAdmin, async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
    if (!student) return res.status(404).json({ error: "Student not found" });

    const logs = await db
      .select()
      .from(aiLogsTable)
      .where(eq(aiLogsTable.studentId, studentId))
      .orderBy(desc(aiLogsTable.createdAt))
      .limit(200);

    const notes = await db
      .select()
      .from(smartNotesTable)
      .where(eq(smartNotesTable.studentId, studentId))
      .orderBy(desc(smartNotesTable.createdAt));

    const doubts = await db
      .select()
      .from(doubtSessionsTable)
      .where(eq(doubtSessionsTable.studentId, studentId))
      .orderBy(desc(doubtSessionsTable.createdAt));

    return res.json({
      student: {
        id: student.id,
        fullName: student.fullName,
        class: student.class,
        board: student.board,
        schoolName: student.schoolName,
        parentWhatsapp: student.parentWhatsapp,
        edenScore: student.edenScore,
        createdAt: student.createdAt,
      },
      logs,
      notes,
      doubts,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch student" });
  }
});

// Delete a student permanently
router.delete("/students/:id", requireAdmin, async (req, res) => {
  try {
    const studentId = parseInt(req.params.id);
    // Delete related data first
    await db.delete(aiLogsTable).where(eq(aiLogsTable.studentId, studentId));
    await db.delete(smartNotesTable).where(eq(smartNotesTable.studentId, studentId));
    await db.delete(doubtSessionsTable).where(eq(doubtSessionsTable.studentId, studentId));
    await db.delete(studyPlansTable).where(eq(studyPlansTable.studentId, studentId));
    await db.delete(studentsTable).where(eq(studentsTable.id, studentId));
    return res.json({ success: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to delete student" });
  }
});

// Get all AI logs (with student info)
router.get("/ai-logs", requireAdmin, async (req, res) => {
  try {
    const { type, studentId, limit = "100" } = req.query;

    let query = db
      .select({
        id: aiLogsTable.id,
        studentId: aiLogsTable.studentId,
        studentName: studentsTable.fullName,
        studentClass: studentsTable.class,
        studentBoard: studentsTable.board,
        type: aiLogsTable.type,
        subject: aiLogsTable.subject,
        topic: aiLogsTable.topic,
        prompt: aiLogsTable.prompt,
        response: aiLogsTable.response,
        tokensUsed: aiLogsTable.tokensUsed,
        metadata: aiLogsTable.metadata,
        createdAt: aiLogsTable.createdAt,
      })
      .from(aiLogsTable)
      .leftJoin(studentsTable, eq(aiLogsTable.studentId, studentsTable.id))
      .orderBy(desc(aiLogsTable.createdAt))
      .limit(parseInt(limit as string));

    const logs = await query;

    // Apply filters in JS (simple approach)
    let filtered = logs;
    if (type && type !== "all") filtered = filtered.filter(l => l.type === type);
    if (studentId) filtered = filtered.filter(l => l.studentId === parseInt(studentId as string));

    return res.json(filtered);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch AI logs" });
  }
});

// ── Chatbot Config ────────────────────────────────────────────────────────────
router.get("/chatbot-config", requireAdmin, async (_req, res) => {
  try {
    const configs = await db.select().from(chatbotConfigTable);
    return res.json(configs);
  } catch {
    return res.status(500).json({ error: "Failed to get config" });
  }
});

router.put("/chatbot-config/:key", requireAdmin, async (req, res) => {
  try {
    const { key } = req.params;
    const { value, description } = req.body;
    if (!value) return res.status(400).json({ error: "value required" });

    const existing = await db.select().from(chatbotConfigTable).where(eq(chatbotConfigTable.configKey, key));
    if (existing.length > 0) {
      const [updated] = await db
        .update(chatbotConfigTable)
        .set({ configValue: value, ...(description && { description }) })
        .where(eq(chatbotConfigTable.configKey, key))
        .returning();
      return res.json(updated);
    } else {
      const [created] = await db
        .insert(chatbotConfigTable)
        .values({ configKey: key, configValue: value, description: description ?? "" })
        .returning();
      return res.json(created);
    }
  } catch {
    return res.status(500).json({ error: "Failed to update config" });
  }
});

// ── Guest Sessions ────────────────────────────────────────────────────────────
router.get("/guest-sessions", requireAdmin, async (req, res) => {
  try {
    const limit = parseInt((req.query.limit as string) ?? "100");
    const sessions = await db
      .select({
        id: guestSessionsTable.id,
        guestId: guestSessionsTable.guestId,
        class: guestSessionsTable.class,
        subject: guestSessionsTable.subject,
        score: guestSessionsTable.score,
        converted: guestSessionsTable.converted,
        studentId: guestSessionsTable.studentId,
        createdAt: guestSessionsTable.createdAt,
      })
      .from(guestSessionsTable)
      .limit(limit);

    const total = await db.select({ count: count() }).from(guestSessionsTable);
    const converted = await db.select({ count: count() }).from(guestSessionsTable).where(eq(guestSessionsTable.converted, true));

    return res.json({
      sessions,
      stats: { total: Number(total[0]?.count ?? 0), converted: Number(converted[0]?.count ?? 0) },
    });
  } catch {
    return res.status(500).json({ error: "Failed to get guest sessions" });
  }
});

// ── Admin: update student plan ─────────────────────────────────────────────
router.patch("/students/:id/plan", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { plan } = req.body;
    if (!plan || !["free", "paid"].includes(plan)) return res.status(400).json({ error: "Invalid plan" });

    const [student] = await db
      .update(studentsTable)
      .set({ plan, planActivatedAt: plan === "paid" ? new Date() : null })
      .where(eq(studentsTable.id, id))
      .returning();
    return res.json(student);
  } catch {
    return res.status(500).json({ error: "Failed to update plan" });
  }
});

// ── Admin: Diagnostic Questions CRUD ──────────────────────────────────────────
import { diagnosticQuestionsTable } from "@workspace/db";

router.get("/diagnostic-questions", requireAdmin, async (_req, res) => {
  try {
    const questions = await db.select().from(diagnosticQuestionsTable);
    return res.json(questions);
  } catch {
    return res.status(500).json({ error: "Failed to get questions" });
  }
});

router.post("/diagnostic-questions", requireAdmin, async (req, res) => {
  try {
    const { class: cls, subject, question, options, correctAnswer, explanation, topic, difficulty } = req.body;
    if (!cls || !subject || !question || !correctAnswer) return res.status(400).json({ error: "Missing required fields" });

    const [q] = await db.insert(diagnosticQuestionsTable).values({
      class: cls, subject, question,
      options: options ?? [],
      correctAnswer,
      explanation: explanation ?? "",
      topic: topic ?? "",
      difficulty: difficulty ?? "medium",
    }).returning();
    return res.status(201).json(q);
  } catch {
    return res.status(500).json({ error: "Failed to create question" });
  }
});

router.delete("/diagnostic-questions/:id", requireAdmin, async (req, res) => {
  try {
    await db.delete(diagnosticQuestionsTable).where(eq(diagnosticQuestionsTable.id, parseInt(req.params.id)));
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: "Failed to delete question" });
  }
});

export default router;

