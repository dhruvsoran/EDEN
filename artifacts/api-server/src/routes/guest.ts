import { Router } from "express";
import { db } from "@workspace/db";
import { diagnosticQuestionsTable, guestSessionsTable, studentsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

// GET /api/guest/diagnostic-questions?class=10&subject=Maths
router.get("/diagnostic-questions", async (req, res) => {
  try {
    const cls = req.query.class as string;
    const subject = req.query.subject as string;
    if (!cls || !subject) return res.status(400).json({ error: "class and subject are required" });

    const questions = await db
      .select()
      .from(diagnosticQuestionsTable)
      .where(sql`${diagnosticQuestionsTable.class} = ${cls} AND lower(${diagnosticQuestionsTable.subject}) = lower(${subject})`)
      .limit(10);

    if (questions.length === 0) {
      return res.status(404).json({ error: "No diagnostic questions found for this class/subject. Please try another combination." });
    }

    // Shuffle and return 10
    const shuffled = questions.sort(() => Math.random() - 0.5).slice(0, 10);
    // Never send correct answer in the list
    return res.json(shuffled.map(q => ({
      id: q.id,
      question: q.question,
      options: q.options,
      topic: q.topic,
      difficulty: q.difficulty,
    })));
  } catch (err) {
    return res.status(500).json({ error: "Failed to get diagnostic questions" });
  }
});

// POST /api/guest/submit-diagnostic
router.post("/submit-diagnostic", async (req, res) => {
  try {
    const { guestId, class: cls, subject, answers, timeSpentSeconds } = req.body;
    if (!guestId || !cls || !subject || !answers) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Get questions to evaluate answers
    const questions = await db
      .select()
      .from(diagnosticQuestionsTable)
      .where(sql`${diagnosticQuestionsTable.class} = ${cls} AND lower(${diagnosticQuestionsTable.subject}) = lower(${subject})`);

    const qMap: Record<number, any> = {};
    for (const q of questions) qMap[q.id] = q;

    let score = 0;
    const results: Record<number, { correct: boolean; correctAnswer: string; explanation: string }> = {};

    for (const [qIdStr, answer] of Object.entries(answers)) {
      const qId = parseInt(qIdStr);
      const q = qMap[qId];
      if (!q) continue;
      const isCorrect = String(answer).trim().toLowerCase() === String(q.correctAnswer).trim().toLowerCase();
      if (isCorrect) score++;
      results[qId] = { correct: isCorrect, correctAnswer: q.correctAnswer, explanation: q.explanation };
    }

    // Save session
    const [session] = await db.insert(guestSessionsTable).values({
      guestId,
      class: cls,
      subject,
      score,
      answers: answers as any,
      timeSpentSeconds: timeSpentSeconds ?? 0,
      converted: false,
    }).returning();

    return res.json({ sessionId: session.id, score, total: Object.keys(answers).length, results });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to submit diagnostic" });
  }
});

// POST /api/guest/convert — links guest session to student account
router.post("/convert", async (req, res) => {
  try {
    const { guestId, studentId } = req.body;
    if (!guestId || !studentId) return res.status(400).json({ error: "guestId and studentId required" });

    await db.update(guestSessionsTable)
      .set({ converted: true, studentId })
      .where(eq(guestSessionsTable.guestId, guestId));

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to convert guest" });
  }
});

export default router;
