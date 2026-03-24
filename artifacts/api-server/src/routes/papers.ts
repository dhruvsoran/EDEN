import { Router } from "express";
import multer from "multer";
import { createRequire } from "module";
const _require = createRequire(import.meta.url);
const pdfParse: (buf: Buffer, opts?: any) => Promise<{ text: string; numpages: number }> = _require("pdf-parse");
import { db } from "@workspace/db";
import {
  examPapersTable,
  examAttemptsTable,
  studentsTable,
  aiLogsTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// ─── Helper: add Eden Score ─────────────────────────────────────────────────
export async function addEdenScore(studentId: number, points: number) {
  try {
    await db
      .update(studentsTable)
      .set({ edenScore: sql`${studentsTable.edenScore} + ${points}` })
      .where(eq(studentsTable.id, studentId));
  } catch (e) {
    console.error("[EdenScore] Failed:", e);
  }
}

// ─── Helper: extract text from PDF buffer ───────────────────────────────────
async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    const data = await pdfParse(buffer, { max: 0 });
    const text = data.text ?? "";
    console.log(`[PDF] Extracted ${text.length} chars from ${data.numpages} pages`);
    return text;
  } catch (err) {
    console.error("[PDF] Extraction failed:", err);
    return "";
  }
}

// ─── STUDENT PAPERS ──────────────────────────────────────────────────────────

// GET /api/eden/papers?class=10&subject=Maths
router.get("/papers", async (req, res) => {
  try {
    const cls = req.query.class as string;
    const subject = req.query.subject as string;

    const allPapers = await db.select().from(examPapersTable);
    const papers = allPapers.filter(p => {
      if (cls && p.class !== cls) return false;
      if (subject && p.subject.toLowerCase() !== subject.toLowerCase()) return false;
      return true;
    });

    // Strip solutions before returning
    return res.json(papers.map(p => ({
      id: p.id,
      class: p.class,
      subject: p.subject,
      board: p.board,
      title: p.title,
      description: p.description,
      totalMarks: p.totalMarks,
      duration: p.duration,
      difficulty: p.difficulty,
      isLocked: p.isLocked,
      questionCount: Array.isArray((p.sections as any)) ? (p.sections as any[]).reduce((acc: number, s: any) => acc + (s.questions?.length ?? 0), 0) : 0,
      uploadedAt: p.uploadedAt,
    })));
  } catch (err) {
    return res.status(500).json({ error: "Failed to get papers" });
  }
});

// GET /api/eden/papers/:id
router.get("/papers/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, id));
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    // Return without solutions
    const { solutions, ...paperWithoutSolutions } = paper;
    return res.json(paperWithoutSolutions);
  } catch (err) {
    return res.status(500).json({ error: "Failed to get paper" });
  }
});

// GET /api/eden/papers/:id/solutions?studentId=X
router.get("/papers/:id/solutions", async (req, res) => {
  try {
    const paperId = parseInt(req.params.id);
    const studentId = parseInt(req.query.studentId as string);

    if (!studentId) return res.status(400).json({ error: "studentId required" });

    // Only return if submitted attempt exists
    const [attempt] = await db
      .select()
      .from(examAttemptsTable)
      .where(sql`${examAttemptsTable.paperId} = ${paperId} AND ${examAttemptsTable.studentId} = ${studentId} AND ${examAttemptsTable.status} = 'submitted'`);

    if (!attempt) {
      return res.status(403).json({ error: "You must submit this paper before viewing solutions." });
    }

    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, paperId));
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    return res.json({ solutions: paper.solutions, attemptId: attempt.id, score: attempt.score });
  } catch (err) {
    return res.status(500).json({ error: "Failed to get solutions" });
  }
});

// ─── EXAM ATTEMPTS ────────────────────────────────────────────────────────────

// POST /api/eden/exam-attempts — start attempt
router.post("/exam-attempts", async (req, res) => {
  try {
    const { studentId, paperId } = req.body;
    if (!studentId || !paperId) return res.status(400).json({ error: "studentId and paperId required" });

    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, paperId));
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    // Check if locked (paid plan required)
    if (paper.isLocked) {
      const [student] = await db.select().from(studentsTable).where(eq(studentsTable.id, studentId));
      if (!student || student.plan !== "paid") {
        return res.status(403).json({ error: "LOCKED_PAPER", message: "This paper requires Eden Pro. Upgrade to access locked papers." });
      }
    }

    const [attempt] = await db.insert(examAttemptsTable).values({
      studentId,
      paperId,
      totalMarks: paper.totalMarks,
      answers: {},
      status: "in_progress",
    }).returning();

    return res.status(201).json(attempt);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to start attempt" });
  }
});

// PUT /api/eden/exam-attempts/:id — save progress
router.put("/exam-attempts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { answers } = req.body;
    const [attempt] = await db
      .update(examAttemptsTable)
      .set({ answers: answers ?? {} })
      .where(eq(examAttemptsTable.id, id))
      .returning();
    if (!attempt) return res.status(404).json({ error: "Attempt not found" });
    return res.json(attempt);
  } catch {
    return res.status(500).json({ error: "Failed to save progress" });
  }
});

// POST /api/eden/exam-attempts/:id/submit
router.post("/exam-attempts/:id/submit", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { answers, timeTakenSeconds } = req.body;

    const [existingAttempt] = await db.select().from(examAttemptsTable).where(eq(examAttemptsTable.id, id));
    if (!existingAttempt) return res.status(404).json({ error: "Attempt not found" });

    // Get paper with solutions
    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, existingAttempt.paperId));
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    // Auto-grade MCQ answers
    const sections: any[] = Array.isArray(paper.sections) ? paper.sections as any[] : [];
    const solutions: any[] = Array.isArray(paper.solutions) ? paper.solutions as any[] : [];
    const solutionMap: Record<string | number, any> = {};
    for (const sol of solutions) {
      solutionMap[sol.qNo] = sol;
    }

    let score = 0;
    const sectionBreakdown: Record<string, { correct: number; total: number; marks: number }> = {};

    for (const section of sections) {
      const secName = section.name ?? "Section";
      sectionBreakdown[secName] = { correct: 0, total: 0, marks: 0 };
      for (const q of (section.questions ?? [])) {
        sectionBreakdown[secName].total++;
        const studentAnswer = (answers ?? {})[q.qNo];
        if (q.type === "mcq" && studentAnswer) {
          const correctAnswer = solutionMap[q.qNo]?.correctAnswer ?? q.correctAnswer;
          if (correctAnswer && String(studentAnswer).trim().toLowerCase() === String(correctAnswer).trim().toLowerCase()) {
            score += q.marks ?? 1;
            sectionBreakdown[secName].correct++;
            sectionBreakdown[secName].marks += q.marks ?? 1;
          }
        }
      }
    }

    const [attempt] = await db
      .update(examAttemptsTable)
      .set({
        answers: answers ?? {},
        score,
        timeTakenSeconds: timeTakenSeconds ?? 0,
        status: "submitted",
        submittedAt: new Date(),
      })
      .where(eq(examAttemptsTable.id, id))
      .returning();

    // Eden Score: +5 base, +5 bonus if ≥75%, +3 if ≥50%
    const pct = paper.totalMarks > 0 ? (score / paper.totalMarks) * 100 : 0;
    let edenPoints = 5;
    if (pct >= 75) edenPoints += 5;
    else if (pct >= 50) edenPoints += 3;
    await addEdenScore(existingAttempt.studentId, edenPoints);

    // Log AI activity
    await db.insert(aiLogsTable).values({
      studentId: existingAttempt.studentId,
      type: "exam",
      subject: paper.subject,
      topic: paper.title,
      prompt: `Submitted: ${paper.title}`,
      response: `Score: ${score}/${paper.totalMarks}`,
    }).catch(() => {});

    return res.json({ attempt, score, totalMarks: paper.totalMarks, percentage: Math.round(pct), sectionBreakdown, edenPointsEarned: edenPoints });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to submit attempt" });
  }
});

// GET /api/eden/exam-attempts?studentId=X&paperId=Y
router.get("/exam-attempts", async (req, res) => {
  try {
    const studentId = parseInt(req.query.studentId as string);
    const paperId = req.query.paperId ? parseInt(req.query.paperId as string) : null;

    if (!studentId) return res.status(400).json({ error: "studentId required" });

    let q = db.select().from(examAttemptsTable).$dynamic();
    if (paperId) {
      q = q.where(sql`${examAttemptsTable.studentId} = ${studentId} AND ${examAttemptsTable.paperId} = ${paperId}`);
    } else {
      q = q.where(eq(examAttemptsTable.studentId, studentId));
    }

    const attempts = await q;
    return res.json(attempts);
  } catch {
    return res.status(500).json({ error: "Failed to get attempts" });
  }
});

export const studentPapersRouter = router;

// ─── ADMIN PAPERS ─────────────────────────────────────────────────────────────

const adminRouter = Router();

function requireAdmin(req: any, res: any, next: any) {
  if (req.headers["x-admin-phone"] !== "7818093944") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

// POST /api/admin/papers — upload + AI extract + save
const pdfUpload = upload.fields([
  { name: "questionPaper", maxCount: 1 },
  { name: "solutionPdf", maxCount: 1 },
]);

adminRouter.post("/papers", requireAdmin, pdfUpload, async (req: any, res) => {
  try {
    const { class: cls, subject, title, description, totalMarks, duration, difficulty, isLocked } = req.body;
    if (!cls || !subject || !title || !totalMarks || !duration) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const files = req.files as Record<string, Express.Multer.File[]>;
    const qpFile = files?.questionPaper?.[0];
    const solFile = files?.solutionPdf?.[0];

    let sections: any = null;
    let solutions: any = null;

    if (qpFile) {
      const qpText = await extractPdfText(qpFile.buffer);
      console.log(`[PDF] Question paper text length: ${qpText.length}`);
      if (qpText.trim().length > 50) {
        try {
          const qpResponse = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [{
              role: "user",
              content: `You are an expert exam paper parser for Indian board exams (CBSE/ICSE/State Board). Extract ALL questions from this ${subject} Class ${cls} exam paper.

Return ONLY valid JSON — no markdown, no extra text:
{
  "sections": [
    {
      "name": "Section A",
      "description": "Multiple Choice Questions",
      "totalMarks": 20,
      "questions": [
        {
          "qNo": 1,
          "type": "mcq",
          "question": "Full question text here",
          "options": ["(a) Option A", "(b) Option B", "(c) Option C", "(d) Option D"],
          "marks": 1,
          "chapter": "Chapter name if visible",
          "topic": "Topic name if visible",
          "likelihood": "very_likely"
        }
      ]
    }
  ]
}

Rules:
- type: "mcq" (multiple choice), "short" (short answer), "long" (essay/long answer), "truefalse", "fillblank", "assertion"
- Include ALL questions, even if formatting is imperfect
- For short/long questions, omit "options" field
- likelihood: "very_likely" | "likely" | "possible"
- If you cannot identify sections, put all in one section named "General"

EXAM PAPER TEXT:
${qpText.slice(0, 10000)}`
            }],
            response_format: { type: "json_object" },
            max_tokens: 4000,
          });
          const content = qpResponse.choices[0].message.content ?? "{}";
          console.log(`[AI] Question extraction response length: ${content.length}`);
          const parsed = JSON.parse(content);
          sections = parsed.sections ?? null;
          console.log(`[AI] Extracted ${sections?.length ?? 0} sections`);
        } catch (err) {
          console.error("[AI] Question extraction error:", err);
        }
      } else {
        console.log("[PDF] Text too short or empty — PDF may be image-based");
      }
    }

    if (solFile) {
      const solText = await extractPdfText(solFile.buffer);
      if (solText.trim()) {
        try {
          const solResponse = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [{
              role: "user",
              content: `Extract solutions/answers from this exam paper solution PDF into structured JSON.

Return ONLY valid JSON:
{
  "solutions": [
    {
      "qNo": 1,
      "solution": "Detailed step-by-step solution here",
      "correctAnswer": "(a) Option text (for MCQ) or the answer",
      "keyPoints": ["Key point 1", "Key point 2"],
      "marksBreakdown": "1 mark for correct answer"
    }
  ]
}

SOLUTIONS TEXT:
${solText.slice(0, 8000)}`
            }],
            response_format: { type: "json_object" },
            max_tokens: 4000,
          });
          const parsed = JSON.parse(solResponse.choices[0].message.content ?? "{}");
          solutions = parsed.solutions ?? null;
        } catch {}
      }
    }

    const [paper] = await db.insert(examPapersTable).values({
      class: cls,
      subject,
      board: req.body.board ?? "CBSE",
      title,
      description: description ?? null,
      totalMarks: parseInt(totalMarks),
      duration: parseInt(duration),
      difficulty: difficulty ?? "moderate",
      sections: sections ?? [],
      solutions: solutions ?? [],
      isLocked: isLocked === "on" || isLocked === "true" || isLocked === true,
      uploadedBy: "admin",
    }).returning();

    const extractionNote = !qpFile
      ? "No PDF uploaded"
      : sections
        ? `${sections.length} section(s) extracted`
        : "PDF may be image-based (scanned) — text extraction not possible";

    return res.status(201).json({
      paper,
      sectionsExtracted: !!sections,
      solutionsExtracted: !!solutions,
      extractionNote,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to create paper" });
  }
});

// GET /api/admin/papers
adminRouter.get("/papers", requireAdmin, async (_req, res) => {
  try {
    const papers = await db.select().from(examPapersTable);
    // Get attempt counts
    const rows = await db
      .select({ paperId: examAttemptsTable.paperId, count: sql<number>`count(*)` })
      .from(examAttemptsTable)
      .groupBy(examAttemptsTable.paperId);
    const attemptMap: Record<number, number> = {};
    for (const r of rows) attemptMap[r.paperId] = Number(r.count);

    return res.json(papers.map(p => ({ ...p, attemptCount: attemptMap[p.id] ?? 0 })));
  } catch {
    return res.status(500).json({ error: "Failed to get papers" });
  }
});

// PUT /api/admin/papers/:id
adminRouter.put("/papers/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { title, description, totalMarks, duration, difficulty, isLocked, sections, solutions } = req.body;
    const [paper] = await db
      .update(examPapersTable)
      .set({
        ...(title && { title }),
        ...(description !== undefined && { description }),
        ...(totalMarks && { totalMarks: parseInt(totalMarks) }),
        ...(duration && { duration: parseInt(duration) }),
        ...(difficulty && { difficulty }),
        ...(isLocked !== undefined && { isLocked: Boolean(isLocked) }),
        ...(sections && { sections }),
        ...(solutions && { solutions }),
      })
      .where(eq(examPapersTable.id, id))
      .returning();
    if (!paper) return res.status(404).json({ error: "Paper not found" });
    return res.json(paper);
  } catch {
    return res.status(500).json({ error: "Failed to update paper" });
  }
});

// DELETE /api/admin/papers/:id
adminRouter.delete("/papers/:id", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(examAttemptsTable).where(eq(examAttemptsTable.paperId, id));
    await db.delete(examPapersTable).where(eq(examPapersTable.id, id));
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: "Failed to delete paper" });
  }
});

// PATCH /api/admin/papers/:id/toggle-lock
adminRouter.patch("/papers/:id/toggle-lock", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, id));
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    const [updated] = await db
      .update(examPapersTable)
      .set({ isLocked: !paper.isLocked })
      .where(eq(examPapersTable.id, id))
      .returning();
    return res.json(updated);
  } catch {
    return res.status(500).json({ error: "Failed to toggle lock" });
  }
});

// GET /api/admin/exam-attempts
adminRouter.get("/exam-attempts", requireAdmin, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string ?? "100");
    const attempts = await db
      .select({
        id: examAttemptsTable.id,
        studentId: examAttemptsTable.studentId,
        paperId: examAttemptsTable.paperId,
        score: examAttemptsTable.score,
        totalMarks: examAttemptsTable.totalMarks,
        status: examAttemptsTable.status,
        timeTakenSeconds: examAttemptsTable.timeTakenSeconds,
        startedAt: examAttemptsTable.startedAt,
        submittedAt: examAttemptsTable.submittedAt,
        studentName: studentsTable.fullName,
        paperTitle: examPapersTable.title,
        paperSubject: examPapersTable.subject,
        paperClass: examPapersTable.class,
      })
      .from(examAttemptsTable)
      .leftJoin(studentsTable, eq(examAttemptsTable.studentId, studentsTable.id))
      .leftJoin(examPapersTable, eq(examAttemptsTable.paperId, examPapersTable.id))
      .limit(limit);

    return res.json(attempts);
  } catch {
    return res.status(500).json({ error: "Failed to get attempts" });
  }
});

export const adminPapersRouter = adminRouter;
