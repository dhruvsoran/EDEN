import { Router } from "express";
import { db } from "@workspace/db";
import { diagnosticQuestionsTable, guestSessionsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

// ─── GET /api/guest/diagnostic-questions?class=10&subject=Physics ───────────
// Returns 10 MCQs. Generates via AI if none cached in DB.
router.get("/diagnostic-questions", async (req, res) => {
  try {
    const cls = req.query.class as string;
    const subject = req.query.subject as string;
    if (!cls || !subject) return res.status(400).json({ error: "class and subject are required" });

    // Check DB cache first
    const cached = await db
      .select()
      .from(diagnosticQuestionsTable)
      .where(sql`${diagnosticQuestionsTable.class} = ${cls} AND lower(${diagnosticQuestionsTable.subject}) = lower(${subject})`);

    if (cached.length >= 10) {
      const shuffled = cached.sort(() => Math.random() - 0.5).slice(0, 10);
      return res.json(shuffled.map(q => ({
        id: q.id,
        question: q.question,
        options: q.options,
        topic: q.topic,
        difficulty: q.difficulty,
      })));
    }

    // Not cached — generate via OpenAI
    console.log(`[Guest] Generating MCQs for Class ${cls} ${subject}...`);
    const aiRes = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      max_tokens: 3000,
      messages: [{
        role: "user",
        content: `Generate exactly 10 diagnostic MCQ questions for Class ${cls} ${subject} (Indian board curriculum — CBSE/ICSE).

Return ONLY valid JSON:
{
  "questions": [
    {
      "question": "Full question text",
      "options": ["(A) Option A", "(B) Option B", "(C) Option C", "(D) Option D"],
      "correctAnswer": "(A) Option A",
      "explanation": "Brief explanation of why this is correct",
      "topic": "Chapter/topic name",
      "difficulty": "easy|medium|hard"
    }
  ]
}

Rules:
- Mix difficulties: 3 easy, 5 medium, 2 hard
- Cover different chapters/topics (not all from same chapter)
- Questions must be relevant to board exam pattern
- correctAnswer must exactly match one of the options
- Options must include the letter prefix like (A) (B) (C) (D)`,
      }],
    });

    const content = aiRes.choices[0].message.content ?? "{}";
    const parsed = JSON.parse(content);
    const generated: any[] = parsed.questions ?? [];

    if (generated.length === 0) {
      return res.status(500).json({ error: "Failed to generate questions. Please try again." });
    }

    // Save to DB for future use
    const inserted = await db.insert(diagnosticQuestionsTable).values(
      generated.slice(0, 10).map((q: any) => ({
        class: cls,
        subject,
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation ?? "",
        topic: q.topic ?? subject,
        difficulty: q.difficulty ?? "medium",
      }))
    ).returning();

    console.log(`[Guest] Generated and cached ${inserted.length} questions for Class ${cls} ${subject}`);

    return res.json(inserted.map((q: any) => ({
      id: q.id,
      question: q.question,
      options: q.options,
      topic: q.topic,
      difficulty: q.difficulty,
    })));
  } catch (err) {
    console.error("[Guest] Generate questions error:", err);
    return res.status(500).json({ error: "Failed to generate questions. Please try again." });
  }
});

// ─── POST /api/guest/submit-diagnostic ───────────────────────────────────────
router.post("/submit-diagnostic", async (req, res) => {
  try {
    const { guestId, class: cls, subject, answers, timeSpentSeconds } = req.body;
    if (!guestId || !cls || !subject || !answers) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Fetch the questions that were answered (by ID)
    const questionIds = Object.keys(answers).map(Number).filter(Boolean);
    if (questionIds.length === 0) return res.status(400).json({ error: "No answers provided" });

    const questions = await db
      .select()
      .from(diagnosticQuestionsTable)
      .where(sql`${diagnosticQuestionsTable.id} = ANY(ARRAY[${sql.join(questionIds.map(id => sql`${id}`), sql`, `)}]::int[])`);

    const qMap: Record<number, any> = {};
    for (const q of questions) qMap[q.id] = q;

    let score = 0;
    const results: Record<number, { correct: boolean; correctAnswer: string; explanation: string; topic: string }> = {};
    const topicMap: Record<string, { correct: number; total: number }> = {};

    for (const [qIdStr, answer] of Object.entries(answers)) {
      const qId = parseInt(qIdStr);
      const q = qMap[qId];
      if (!q) continue;

      const isCorrect = String(answer).trim().toLowerCase() === String(q.correctAnswer).trim().toLowerCase();
      if (isCorrect) score++;

      results[qId] = {
        correct: isCorrect,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        topic: q.topic,
      };

      const topic = q.topic ?? "General";
      if (!topicMap[topic]) topicMap[topic] = { correct: 0, total: 0 };
      topicMap[topic].total++;
      if (isCorrect) topicMap[topic].correct++;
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

    const total = Object.keys(answers).length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    // Build topic breakdown
    const topicBreakdown = Object.entries(topicMap).map(([topic, data]) => ({
      topic,
      correct: data.correct,
      total: data.total,
      percentage: Math.round((data.correct / data.total) * 100),
    })).sort((a, b) => a.percentage - b.percentage);

    return res.json({
      sessionId: session.id,
      score,
      total,
      percentage,
      results,
      topicBreakdown,
    });
  } catch (err) {
    console.error("[Guest] Submit error:", err);
    return res.status(500).json({ error: "Failed to submit answers" });
  }
});

// ─── POST /api/guest/convert ──────────────────────────────────────────────────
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
