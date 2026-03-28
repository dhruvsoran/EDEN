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
      if (!p.isPublished) return false;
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

// ─── GEMINI PAPER GENERATION ──────────────────────────────────────────────────

const GEMINI_API_KEY = process.env.GEMINI_API_KEY ?? "";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";
const GEN_CLASSES = ["10", "11", "12"];
const GEN_SUBJECTS = ["Physics", "Chemistry", "Maths", "Biology", "English"];

async function generateWithGemini(cls: string, subject: string, paperNumber: number): Promise<{ sections: any[]; solutions: any[] } | null> {
  const marksStr = cls === "11"
    ? "Section A 10×1m, B 5×2m, C 5×4m, D 2×5m. 60 marks 2.5hrs."
    : "Section A 20×1m, B 5×2m, C 6×3m, D 3×5m, E 3×4m. 80 marks 3hrs.";
  const prompt = `Generate CBSE Class ${cls} ${subject} Predicted Paper ${paperNumber} based on 2014-2024 PYQs.
Class ${cls}: ${marksStr}
Return ONLY valid JSON no markdown:
{ "sections":[{ "name": "string", "totalMarks": 0, "questions":[{ "qNo": 1, "type": "mcq|short|long", "question": "string", "options": ["a","b","c","d"], "correctAnswer": "string", "marks": 1, "topic": "string", "chapter": "string" }] }], "solutions":[{ "qNo": 1, "solution": "string", "keyPoints": ["string"], "marksBreakdown": "string" }] }`;

  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
  };

  try {
    const resp = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!resp.ok) {
      const err = await resp.text();
      console.error(`[Gemini] Error ${resp.status}:`, err.slice(0, 200));
      return null;
    }
    const data: any = await resp.json();
    let raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    // Strip markdown code fences
    raw = raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/g, "").trim();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.sections)) return null;
    return { sections: parsed.sections, solutions: parsed.solutions ?? [] };
  } catch (e) {
    console.error("[Gemini] Parse error:", e);
    return null;
  }
}

// POST /api/admin/papers/generate-all  — SSE streaming
adminRouter.post("/papers/generate-all", requireAdmin, async (req, res) => {
  const TOTAL = GEN_CLASSES.length * GEN_SUBJECTS.length * 10; // 150

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const send = (obj: object) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  let current = 0;
  for (const cls of GEN_CLASSES) {
    for (const subject of GEN_SUBJECTS) {
      for (let n = 1; n <= 10; n++) {
        current++;
        const isLocked = n > 5;
        const title = `CBSE Class ${cls} ${subject} Predicted Paper ${n}`;

        // Skip already done
        const existing = await db.select().from(examPapersTable)
          .where(sql`${examPapersTable.class} = ${cls} AND ${examPapersTable.subject} = ${subject} AND ${examPapersTable.paperNumber} = ${n}`)
          .limit(1);
        if (existing[0]?.generationStatus === "done") {
          send({ current, total: TOTAL, message: `Skipped: ${title}` });
          continue;
        }

        const totalMarks = cls === "11" ? 60 : 80;
        const duration = cls === "11" ? 150 : 180;

        send({ current, total: TOTAL, message: `Generating: ${title}...` });

        // Insert/update with pending status
        let paperId: number;
        if (existing[0]) {
          paperId = existing[0].id;
          await db.update(examPapersTable).set({ generationStatus: "pending" }).where(eq(examPapersTable.id, paperId));
        } else {
          const [inserted] = await db.insert(examPapersTable).values({
            class: cls, subject, board: "CBSE", title,
            totalMarks, duration, difficulty: n <= 3 ? "easy" : n <= 7 ? "moderate" : "hard",
            isLocked, isPublished: false, paperNumber: n,
            generationStatus: "pending", generatedBy: "gemini-2.0-flash",
            sections: [], solutions: [], uploadedBy: "gemini",
          }).returning();
          paperId = inserted.id;
        }

        // Try with one retry
        let result = await generateWithGemini(cls, subject, n);
        if (!result) {
          await new Promise(r => setTimeout(r, 3000));
          result = await generateWithGemini(cls, subject, n);
        }

        if (result) {
          await db.update(examPapersTable).set({
            sections: result.sections, solutions: result.solutions,
            generationStatus: "done", generatedBy: "gemini-2.0-flash",
          }).where(eq(examPapersTable.id, paperId));
          send({ current, total: TOTAL, message: `Done: ${title}` });
        } else {
          await db.update(examPapersTable).set({ generationStatus: "failed" }).where(eq(examPapersTable.id, paperId));
          send({ current, total: TOTAL, message: `Failed: ${title}` });
        }

        if (n < 10 || subject !== GEN_SUBJECTS[GEN_SUBJECTS.length - 1]) {
          await new Promise(r => setTimeout(r, 2000));
        }
      }
    }
  }

  send({ current: TOTAL, total: TOTAL, message: "All done!", done: true });
  res.end();
});

// POST /api/admin/papers/generate-single
adminRouter.post("/papers/generate-single", requireAdmin, async (req, res) => {
  const { class: cls, subject, paperNumber } = req.body;
  if (!cls || !subject || !paperNumber) return res.status(400).json({ error: "class, subject, paperNumber required" });

  const n = parseInt(paperNumber);
  const isLocked = n > 5;
  const totalMarks = cls === "11" ? 60 : 80;
  const duration = cls === "11" ? 150 : 180;
  const title = `CBSE Class ${cls} ${subject} Predicted Paper ${n}`;

  const [existing] = await db.select().from(examPapersTable)
    .where(sql`${examPapersTable.class} = ${cls} AND ${examPapersTable.subject} = ${subject} AND ${examPapersTable.paperNumber} = ${n}`)
    .limit(1);

  let paperId: number;
  if (existing) {
    paperId = existing.id;
    await db.update(examPapersTable).set({ generationStatus: "pending" }).where(eq(examPapersTable.id, paperId));
  } else {
    const [inserted] = await db.insert(examPapersTable).values({
      class: cls, subject, board: "CBSE", title, totalMarks, duration,
      difficulty: n <= 3 ? "easy" : n <= 7 ? "moderate" : "hard",
      isLocked, isPublished: false, paperNumber: n,
      generationStatus: "pending", generatedBy: "gemini-2.0-flash",
      sections: [], solutions: [], uploadedBy: "gemini",
    }).returning();
    paperId = inserted.id;
  }

  let result = await generateWithGemini(cls, subject, n);
  if (!result) {
    await new Promise(r => setTimeout(r, 3000));
    result = await generateWithGemini(cls, subject, n);
  }

  if (result) {
    const [updated] = await db.update(examPapersTable).set({
      sections: result.sections, solutions: result.solutions,
      generationStatus: "done", generatedBy: "gemini-2.0-flash",
    }).where(eq(examPapersTable.id, paperId)).returning();
    return res.json({ paper: updated, success: true });
  } else {
    await db.update(examPapersTable).set({ generationStatus: "failed" }).where(eq(examPapersTable.id, paperId));
    return res.status(500).json({ error: "Gemini generation failed after 2 attempts" });
  }
});

// POST /api/admin/papers/:id/generate-solutions — Gemini step-by-step solutions
adminRouter.post("/papers/:id/generate-solutions", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid paper id" });
    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, id));
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    const sections: any[] = Array.isArray(paper.sections) ? paper.sections as any[] : [];
    if (sections.length === 0) return res.status(400).json({ error: "Paper has no questions" });

    // Build a flat list of questions with context
    const allQuestions: any[] = [];
    for (const sec of sections) {
      for (const q of (sec.questions ?? [])) {
        allQuestions.push({ ...q, sectionName: sec.name });
      }
    }
    if (allQuestions.length === 0) return res.status(400).json({ error: "No questions found in paper" });

    const questionBlock = allQuestions.slice(0, 60).map(q =>
      `Q${q.qNo} (${q.marks}m, ${q.type}): ${q.question}${Array.isArray(q.options) && q.options.length ? "\nOptions: " + q.options.join(" | ") : ""}`
    ).join("\n\n");

    const prompt = `You are an expert CBSE ${paper.subject} teacher for Class ${paper.class}.
Generate detailed step-by-step solutions for every question in this exam paper.

Return ONLY valid JSON, no markdown:
{
  "solutions": [
    {
      "qNo": 1,
      "correctAnswer": "Answer text or option letter",
      "solution": "Full step-by-step solution with explanation",
      "keyPoints": ["Key concept 1", "Key concept 2"],
      "marksBreakdown": "1 mark for correct answer / Step 1: 1m, Step 2: 2m"
    }
  ]
}

QUESTIONS:
${questionBlock}`;

    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 8192 },
    };

    const resp = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const err = await resp.text();
      console.error("[Gemini:solutions] Error:", err.slice(0, 200));
      return res.status(502).json({ error: "Gemini API error" });
    }

    const data: any = await resp.json();
    let raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    raw = raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/g, "").trim();
    const parsed = JSON.parse(raw);
    const solutions = Array.isArray(parsed.solutions) ? parsed.solutions : [];

    const [updated] = await db.update(examPapersTable)
      .set({ solutions, generatedBy: "gemini-2.0-flash" })
      .where(eq(examPapersTable.id, id))
      .returning();

    return res.json({ success: true, solutionCount: solutions.length, paper: updated });
  } catch (e) {
    console.error("[generate-solutions]", e);
    return res.status(500).json({ error: "Failed to generate solutions" });
  }
});

// GET /api/admin/papers/:id/preview — full paper with sections + solutions
adminRouter.get("/papers/:id/preview", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid paper id" });
    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, id));
    if (!paper) return res.status(404).json({ error: "Paper not found" });
    const attemptRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(examAttemptsTable)
      .where(eq(examAttemptsTable.paperId, id));
    return res.json({ ...paper, attemptCount: Number(attemptRows[0]?.count ?? 0) });
  } catch {
    return res.status(500).json({ error: "Failed to get paper preview" });
  }
});

// GET /api/admin/papers/generation-status
adminRouter.get("/papers/generation-status", requireAdmin, async (_req, res) => {
  try {
    const all = await db.select({
      subject: examPapersTable.subject,
      class: examPapersTable.class,
      generationStatus: examPapersTable.generationStatus,
      count: sql<number>`count(*)`,
    }).from(examPapersTable)
      .where(sql`${examPapersTable.generatedBy} = 'gemini-2.0-flash'`)
      .groupBy(examPapersTable.subject, examPapersTable.class, examPapersTable.generationStatus);

    const done = all.filter(r => r.generationStatus === "done").reduce((a, r) => a + Number(r.count), 0);
    const failed = all.filter(r => r.generationStatus === "failed").reduce((a, r) => a + Number(r.count), 0);
    const pending = all.filter(r => r.generationStatus === "pending").reduce((a, r) => a + Number(r.count), 0);

    return res.json({ done, failed, pending, total: 150, breakdown: all });
  } catch {
    return res.status(500).json({ error: "Failed to get generation status" });
  }
});

// PATCH /api/admin/papers/:id/publish
adminRouter.patch("/papers/:id/publish", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, id));
    if (!paper) return res.status(404).json({ error: "Paper not found" });
    const [updated] = await db.update(examPapersTable).set({ isPublished: !paper.isPublished }).where(eq(examPapersTable.id, id)).returning();
    return res.json(updated);
  } catch {
    return res.status(500).json({ error: "Failed to toggle publish" });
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
