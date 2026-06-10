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
import { ai } from "@workspace/integrations-gemini-ai";
import { jsonrepair } from "jsonrepair";
import { batchProcessWithSSE } from "@workspace/integrations-gemini-ai/batch";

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
      isPredicted: p.isPredicted ?? false,
      examType: p.examType ?? null,
      predictedForYear: p.predictedForYear ?? null,
    })));
  } catch (err) {
    return res.status(500).json({ error: "Failed to get papers" });
  }
});

// GET /api/eden/papers/competitive?type=JEE|NEET  (must be before /:id)
router.get("/papers/competitive", async (req, res) => {
  try {
    const type = (req.query.type as string)?.toUpperCase();
    const allPapers = await db.select().from(examPapersTable);
    const papers = allPapers.filter(p => {
      if (!p.isPublished) return false;
      if (type === "JEE") return p.examType?.startsWith("JEE") ?? false;
      if (type === "NEET") return p.examType === "NEET";
      return p.examType === "JEE" || p.examType === "NEET" || p.examType?.startsWith("JEE") || false;
    });
    return res.json(papers.map(p => ({
      id: p.id,
      subject: p.subject,
      board: p.board,
      examType: p.examType,
      title: p.title,
      totalMarks: p.totalMarks,
      duration: p.duration,
      difficulty: p.difficulty,
      isLocked: p.isLocked,
      questionCount: Array.isArray(p.sections as any) ? (p.sections as any[]).reduce((acc: number, s: any) => acc + (s.questions?.length ?? 0), 0) : 0,
      uploadedAt: p.uploadedAt,
      isPredicted: p.isPredicted ?? false,
      predictedForYear: p.predictedForYear ?? null,
    })));
  } catch (err) {
    return res.status(500).json({ error: "Failed to get competitive papers" });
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

// GET /api/eden/exam-attempts/:id/analytics
router.get("/exam-attempts/:id/analytics", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid attempt id" });

    const [attempt] = await db.select().from(examAttemptsTable).where(eq(examAttemptsTable.id, id));
    if (!attempt) return res.status(404).json({ error: "Attempt not found" });

    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, attempt.paperId));
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    const sections: any[] = Array.isArray(paper.sections) ? paper.sections as any[] : [];
    const solutions: any[] = Array.isArray(paper.solutions) ? paper.solutions as any[] : [];
    const solutionMap: Record<string | number, any> = {};
    for (const sol of solutions) solutionMap[sol.qNo] = sol;

    const studentAnswers: Record<string | number, string> = (attempt.answers as any) ?? {};

    const sectionBreakdown: Record<string, { correct: number; total: number; scored: number; maxMarks: number; accuracy: number }> = {};
    const topicStats: Record<string, { correct: number; total: number; subject: string }> = {};

    for (const section of sections) {
      const secName = section.name ?? "Section";
      sectionBreakdown[secName] = { correct: 0, total: 0, scored: 0, maxMarks: 0, accuracy: 0 };
      for (const q of (section.questions ?? [])) {
        const qMarks = q.marks ?? 1;
        sectionBreakdown[secName].total++;
        sectionBreakdown[secName].maxMarks += qMarks;
        const topic = q.topic ?? q.chapter ?? "General";
        if (!topicStats[topic]) topicStats[topic] = { correct: 0, total: 0, subject: paper.subject };
        topicStats[topic].total++;

        const studentAnswer = studentAnswers[q.qNo];
        const correctAnswer = solutionMap[q.qNo]?.correctAnswer ?? q.correctAnswer;

        if (q.type === "mcq") {
          const isCorrect = correctAnswer && studentAnswer &&
            String(studentAnswer).trim().toLowerCase() === String(correctAnswer).trim().toLowerCase();
          if (isCorrect) {
            sectionBreakdown[secName].correct++;
            sectionBreakdown[secName].scored += qMarks;
            topicStats[topic].correct++;
          }
        } else {
          if (studentAnswer) {
            sectionBreakdown[secName].correct++;
            sectionBreakdown[secName].scored += qMarks;
            topicStats[topic].correct++;
          }
        }
      }
      const tot = sectionBreakdown[secName].total;
      sectionBreakdown[secName].accuracy = tot > 0 ? Math.round((sectionBreakdown[secName].correct / tot) * 100) : 0;
    }

    const weakTopics = Object.entries(topicStats)
      .map(([topic, stats]) => ({
        topic,
        subject: paper.subject,
        correct: stats.correct,
        total: stats.total,
        missed: stats.total - stats.correct,
        accuracy: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
      }))
      .filter(t => t.accuracy < 70)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 6);

    const strongTopics = Object.entries(topicStats)
      .map(([topic, stats]) => ({
        topic,
        accuracy: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
      }))
      .filter(t => t.accuracy >= 70)
      .sort((a, b) => b.accuracy - a.accuracy)
      .slice(0, 4);

    return res.json({
      sectionBreakdown,
      weakTopics,
      strongTopics,
      subject: paper.subject,
      paperTitle: paper.title,
    });
  } catch (err) {
    console.error("[analytics]", err);
    return res.status(500).json({ error: "Failed to compute analytics" });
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

// Fixes literal control characters inside JSON string values that break JSON.parse
function sanitizeJsonString(raw: string): string {
  let out = "";
  let inString = false;
  let escape = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const code = raw.charCodeAt(i);
    if (escape) { out += ch; escape = false; continue; }
    if (ch === "\\") { out += ch; escape = true; continue; }
    if (ch === '"') { inString = !inString; out += ch; continue; }
    if (inString) {
      if (code === 0x0A) { out += "\\n"; continue; }          // literal \n → \\n
      if (code === 0x0D) { out += "\\r"; continue; }          // literal \r → \\r
      if (code === 0x09) { out += "\\t"; continue; }          // literal \t → \\t
      if (code < 0x20 || code === 0x7F) { continue; }        // drop other control chars
    }
    out += ch;
  }
  return out;
}

const GEN_CLASSES = ["10", "11", "12"];
const GEN_SUBJECTS = ["Physics", "Chemistry", "Maths", "Biology", "English"];
const GEMINI_MODEL = "gemini-2.0-flash";

function buildPaperPrompt(cls: string, subject: string, paperNumber: number): string {
  const isClass11 = cls === "11";
  const sections = isClass11
    ? [
        { name: "Section A", count: 10, marks: 1, type: "mcq", desc: "MCQ — 4 options each" },
        { name: "Section B", count: 5, marks: 2, type: "short", desc: "Very Short Answer" },
        { name: "Section C", count: 5, marks: 4, type: "long", desc: "Short Answer" },
        { name: "Section D", count: 2, marks: 5, type: "long", desc: "Long Answer" },
      ]
    : [
        { name: "Section A", count: 20, marks: 1, type: "mcq", desc: "MCQ — 4 options each" },
        { name: "Section B", count: 5, marks: 2, type: "short", desc: "Very Short Answer" },
        { name: "Section C", count: 6, marks: 3, type: "long", desc: "Short Answer" },
        { name: "Section D", count: 3, marks: 5, type: "long", desc: "Long Answer" },
        { name: "Section E", count: 3, marks: 4, type: "long", desc: "Case-Based Questions" },
      ];

  const structureDesc = sections.map(s => `- ${s.name}: ${s.count} × ${s.marks}m (${s.desc})`).join("\n");
  const totalMarks = sections.reduce((a, s) => a + s.count * s.marks, 0);

  return `You are an expert CBSE ${subject} teacher. Generate ONLY the questions for CBSE Class ${cls} ${subject} Predicted Paper ${paperNumber} based on 2014-2024 PYQ patterns.

PAPER STRUCTURE (${totalMarks} marks total):
${structureDesc}

RULES:
- Vary chapters across the paper (cover the full syllabus)
- MCQ must have 4 options and one correctAnswer
- Questions must be unique compared to standard textbook exercises
- Paper ${paperNumber}: Make questions different from typical Paper 1 patterns

Return ONLY valid JSON (no markdown, no code fences):
{
  "sections": [
    {
      "name": "Section A",
      "totalMarks": ${sections[0].count * sections[0].marks},
      "questions": [
        {
          "qNo": 1,
          "type": "mcq",
          "question": "Question text",
          "options": ["(a) Option A", "(b) Option B", "(c) Option C", "(d) Option D"],
          "correctAnswer": "(a) Option A",
          "marks": 1,
          "topic": "Topic",
          "chapter": "Chapter"
        }
      ]
    }
  ]
}

Generate ALL ${sections.reduce((a, s) => a + s.count, 0)} questions across all ${sections.length} sections. For non-MCQ questions, omit the options field and set correctAnswer to the brief expected answer.`;
}

async function runGeminiGeneration(cls: string, subject: string, paperNumber: number): Promise<{ sections: any[]; solutions: any[] }> {
  const prompt = buildPaperPrompt(cls, subject, paperNumber);
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: {
      temperature: 0.7,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 0 },
    },
  });

  let raw = response.text ?? "";
  raw = raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/g, "").trim();
  raw = sanitizeJsonString(raw);

  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.sections) || parsed.sections.length === 0) {
    throw new Error("Invalid paper structure: missing sections array");
  }
  return { sections: parsed.sections, solutions: [] };
}

// POST /api/admin/papers/generate-all  — SSE streaming with batch utilities
adminRouter.post("/papers/generate-all", requireAdmin, async (req, res) => {
  const { class: cls, subject, papers } = req.body;

  if (!cls || !subject || !Array.isArray(papers) || papers.length === 0) {
    return res.status(400).json({ error: "class, subject, and papers[] required" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const send = (obj: object) => {
    try { res.write(`data: ${JSON.stringify(obj)}\n\n`); } catch {}
  };

  const totalMarks = cls === "11" ? 60 : 80;
  const duration = cls === "11" ? 150 : 180;

  type PaperJob = { n: number; paperId: number; title: string };

  const jobs: PaperJob[] = [];
  for (const n of papers) {
    const num = parseInt(n);
    if (isNaN(num) || num < 1 || num > 10) continue;

    const title = `CBSE Class ${cls} ${subject} Predicted Paper ${num}`;
    const isLocked = num > 5;

    const existing = await db.select().from(examPapersTable)
      .where(sql`${examPapersTable.class} = ${cls} AND ${examPapersTable.subject} = ${subject} AND ${examPapersTable.paperNumber} = ${num}`)
      .limit(1);

    let paperId: number;
    if (existing[0]) {
      paperId = existing[0].id;
      await db.update(examPapersTable).set({ generationStatus: "pending" }).where(eq(examPapersTable.id, paperId));
    } else {
      const [inserted] = await db.insert(examPapersTable).values({
        class: cls, subject, board: "CBSE", title, totalMarks, duration,
        difficulty: num <= 3 ? "easy" : num <= 7 ? "moderate" : "hard",
        isLocked, isPublished: true, paperNumber: num,
        generationStatus: "pending", generatedBy: GEMINI_MODEL,
        sections: [], solutions: [], uploadedBy: "gemini",
      }).returning();
      paperId = inserted.id;
    }
    jobs.push({ n: num, paperId, title });
  }

  if (jobs.length === 0) {
    send({ done: true, message: "No valid papers to generate." });
    res.end();
    return;
  }

  send({ type: "queued", total: jobs.length, message: `Queued ${jobs.length} paper(s) for generation...` });

  await batchProcessWithSSE(
    jobs,
    async (job: PaperJob) => {
      send({ type: "generating", current: job.n, total: jobs.length, message: `Generating: ${job.title}...` });
      const result = await runGeminiGeneration(cls, subject, job.n);
      await db.update(examPapersTable).set({
        sections: result.sections,
        solutions: result.solutions,
        generationStatus: "done",
        generatedBy: GEMINI_MODEL,
        isPublished: true,
      }).where(eq(examPapersTable.id, job.paperId));
      send({ type: "done_paper", paperId: job.paperId, title: job.title, message: `✓ ${job.title}` });
      return job.paperId;
    },
    (event) => {
      if (event.type === "progress" && event.error) {
        const idx = event.index as number;
        const job = jobs[idx];
        if (job) {
          db.update(examPapersTable).set({ generationStatus: "failed" }).where(eq(examPapersTable.id, job.paperId)).catch(() => {});
          send({ type: "failed_paper", paperId: job.paperId, message: `✗ ${job.title}: ${event.error}` });
        }
      }
    },
    { retries: 5, minTimeout: 2000, maxTimeout: 30000 }
  );

  send({ done: true, total: jobs.length, message: "Generation complete!" });
  res.end();
});

// POST /api/admin/papers/generate-single
adminRouter.post("/papers/generate-single", requireAdmin, async (req, res) => {
  const { class: cls, subject, paperNumber } = req.body;
  if (!cls || !subject || !paperNumber) return res.status(400).json({ error: "class, subject, paperNumber required" });

  const n = parseInt(paperNumber);
  if (isNaN(n) || n < 1 || n > 10) return res.status(400).json({ error: "paperNumber must be 1-10" });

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
      isLocked, isPublished: true, paperNumber: n,
      generationStatus: "pending", generatedBy: GEMINI_MODEL,
      sections: [], solutions: [], uploadedBy: "gemini",
    }).returning();
    paperId = inserted.id;
  }

  try {
    const result = await runGeminiGeneration(cls, subject, n);
    const [updated] = await db.update(examPapersTable).set({
      sections: result.sections, solutions: result.solutions,
      generationStatus: "done", generatedBy: GEMINI_MODEL, isPublished: true,
    }).where(eq(examPapersTable.id, paperId)).returning();
    return res.json({ paper: updated, success: true });
  } catch (e: any) {
    console.error("[generate-single]", e?.message ?? e);
    await db.update(examPapersTable).set({ generationStatus: "failed" }).where(eq(examPapersTable.id, paperId));
    return res.status(500).json({ error: `Generation failed: ${e?.message ?? "Unknown error"}` });
  }
});

// POST /api/admin/papers/:id/generate-solutions — AI step-by-step solutions
adminRouter.post("/papers/:id/generate-solutions", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid paper id" });
    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, id));
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    const sections: any[] = Array.isArray(paper.sections) ? paper.sections as any[] : [];
    if (sections.length === 0) return res.status(400).json({ error: "Paper has no questions" });

    const allQuestions: any[] = [];
    for (const sec of sections) {
      for (const q of (sec.questions ?? [])) {
        allQuestions.push({ ...q, sectionName: sec.name });
      }
    }
    if (allQuestions.length === 0) return res.status(400).json({ error: "No questions found in paper" });

    // Generate solutions in batches of 20 to avoid token limit truncation
    const BATCH_SIZE = 20;
    const allSolutions: any[] = [];
    for (let i = 0; i < allQuestions.length; i += BATCH_SIZE) {
      const batch = allQuestions.slice(i, i + BATCH_SIZE);
      const questionBlock = batch.map(q =>
        `Q${q.qNo} (${q.marks}m, ${q.type}): ${q.question}${Array.isArray(q.options) && q.options.length ? "\nOptions: " + q.options.join(" | ") : ""}`
      ).join("\n\n");

      const prompt = `You are an expert CBSE ${paper.subject} teacher for Class ${paper.class}.
Generate concise step-by-step solutions for every question below.
Keep each solution under 80 words. No LaTeX. Use plain text only.

Respond with a JSON code block like this:
\`\`\`json
{"solutions":[{"qNo":1,"correctAnswer":"A","solution":"Step-by-step explanation","keyPoints":["Point 1"],"marksBreakdown":"1m correct answer"}]}
\`\`\`

QUESTIONS:
${questionBlock}`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: { temperature: 0.2, maxOutputTokens: 8192, thinkingConfig: { thinkingBudget: 0 } },
      });

      let raw = response.text ?? "";
      // Extract JSON from code fence if present
      const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
      raw = fence ? fence[1].trim() : raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/g, "").trim();
      raw = sanitizeJsonString(raw);
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.solutions)) allSolutions.push(...parsed.solutions);
      } catch {
        // Attempt repair for minor JSON issues
        const repaired = jsonrepair(raw);
        const parsed = JSON.parse(repaired);
        if (Array.isArray(parsed.solutions)) allSolutions.push(...parsed.solutions);
      }
    }
    const solutions = allSolutions;

    const [updated] = await db.update(examPapersTable)
      .set({ solutions, generatedBy: GEMINI_MODEL })
      .where(eq(examPapersTable.id, id))
      .returning();

    return res.json({ success: true, solutionCount: solutions.length, paper: updated });
  } catch (e: any) {
    console.error("[generate-solutions]", e?.message ?? e);
    return res.status(500).json({ error: `Failed to generate solutions: ${e?.message ?? "Unknown error"}` });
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
      .where(sql`${examPapersTable.uploadedBy} = 'gemini'`)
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

// ─── AI PREDICTION PIPELINE ───────────────────────────────────────────────────

// POST /api/admin/papers/predict  (SSE streaming — use fetch() with ReadableStream on client)
adminRouter.post("/papers/predict", requireAdmin, async (req, res): Promise<void> => {
  const { examType, subject, targetYear } = req.body as { examType: string; subject: string; targetYear: number };
  if (!examType || !subject || !targetYear) {
    res.status(400).json({ error: "examType, subject, and targetYear are required" });
    return;
  }

  const year = parseInt(String(targetYear));
  if (isNaN(year)) {
    res.status(400).json({ error: "targetYear must be a number" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const send = (obj: object) => {
    try { res.write(`data: ${JSON.stringify(obj)}\n\n`); } catch {}
  };

  try {
    const { EXAM_CONFIGS, getSubjectSections, getSubjectTotalMarks } = await import("../lib/examConfigs.js");
    const config = EXAM_CONFIGS[examType];
    if (!config) {
      send({ type: "error", message: `Unknown exam type: ${examType}` });
      res.end();
      return;
    }

    const subjectSections = getSubjectSections(examType, subject);
    const subjectTotalMarks = getSubjectTotalMarks(examType, subject);

    // ── Agents 1, 2, 3 run in parallel ────────────────────────────────────
    send({ type: "agent_start", agent: "frequency", label: "Frequency Analyzer" });
    send({ type: "agent_start", agent: "difficulty", label: "Difficulty Distributor" });
    send({ type: "agent_start", agent: "trend", label: "Trend Detector" });

    const freqPrompt = `You are an expert exam analyst. Analyze 10 years (${year - 10} to ${year - 1}) of ${examType} ${subject} past papers.

Return a JSON object with chapter names as keys and their frequency percentage (how often they appear) as values.
Example: {"Electrostatics": 85, "Current Electricity": 90, "Optics": 70}

Focus on chapters most likely to appear in ${year}. Include all major chapters.
Return ONLY valid JSON, no markdown.`;

    const diffPrompt = `Analyze the difficulty distribution of ${examType} ${subject} papers from ${year - 10} to ${year - 1}.

For each chapter, describe whether it typically appears in easy, medium, or hard questions, and which chapters consistently appear in high-value questions.

Respond as JSON: {"chapterDifficulty": {"Chapter Name": "easy|medium|hard"}, "highValueChapters": ["Ch1", "Ch2"]}
Return ONLY valid JSON.`;

    const trendPrompt = `Compare ${examType} ${subject} paper trends: last 3 years (${year - 3} to ${year - 1}) vs previous 7 years (${year - 10} to ${year - 4}).

Identify topics rising in prominence, topics declining, and new question styles emerging in recent years.

Return JSON: {"rising": ["Topic1", "Topic2"], "falling": ["Topic3"], "newStyles": ["Style1"]}
Return ONLY valid JSON.`;

    function parseGeminiJson(resp: { text?: string | null }): any {
      const raw = sanitizeJsonString((resp.text ?? "").replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/g, "").trim());
      return JSON.parse(raw);
    }

    const [freqResult, diffResult, trendResult] = await Promise.all([
      ai.models.generateContent({ model: GEMINI_MODEL, contents: [{ role: "user", parts: [{ text: freqPrompt }] }], config: { temperature: 0.3, maxOutputTokens: 2048, thinkingConfig: { thinkingBudget: 0 } } })
        .then(parseGeminiJson).catch(() => null),
      ai.models.generateContent({ model: GEMINI_MODEL, contents: [{ role: "user", parts: [{ text: diffPrompt }] }], config: { temperature: 0.3, maxOutputTokens: 2048, thinkingConfig: { thinkingBudget: 0 } } })
        .then(parseGeminiJson).catch(() => null),
      ai.models.generateContent({ model: GEMINI_MODEL, contents: [{ role: "user", parts: [{ text: trendPrompt }] }], config: { temperature: 0.3, maxOutputTokens: 2048, thinkingConfig: { thinkingBudget: 0 } } })
        .then(parseGeminiJson).catch(() => null),
    ]);

    let weightageProfile: Record<string, number> = {};
    let freqAnalysis = "";
    if (freqResult) {
      weightageProfile = freqResult;
      freqAnalysis = JSON.stringify(freqResult);
      const topChapters = Object.entries(freqResult).sort((a: any, b: any) => b[1] - a[1]).slice(0, 5).map(([ch]) => ch).join(", ");
      send({ type: "agent_done", agent: "frequency", summary: `Top chapters: ${topChapters}` });
    } else {
      send({ type: "agent_error", agent: "frequency", error: "Analysis unavailable" });
      freqAnalysis = `Top chapters in ${examType} ${subject} appear regularly.`;
    }

    let diffAnalysis = "";
    if (diffResult) {
      diffAnalysis = JSON.stringify(diffResult);
      const hvChaps = (diffResult.highValueChapters ?? []).slice(0, 3).join(", ");
      send({ type: "agent_done", agent: "difficulty", summary: `High-value chapters: ${hvChaps}` });
    } else {
      send({ type: "agent_error", agent: "difficulty", error: "Analysis unavailable" });
      diffAnalysis = "Standard difficulty distribution applies.";
    }

    let trendAnalysis = "";
    if (trendResult) {
      trendAnalysis = JSON.stringify(trendResult);
      const rising = (trendResult.rising ?? []).slice(0, 3).join(", ");
      send({ type: "agent_done", agent: "trend", summary: `Rising topics: ${rising}` });
    } else {
      send({ type: "agent_error", agent: "trend", error: "Analysis unavailable" });
      trendAnalysis = "Stable trends observed.";
    }

    // ── Query prior backtest feedback (feedback loop) ──────────────────────
    const priorPredictions = await db
      .select()
      .from(examPapersTable)
      .where(eq(examPapersTable.examType, examType));
    const priorFeedback = priorPredictions
      .filter(p => p.isPredicted && p.subject === subject && typeof p.accuracyScore === "number")
      .sort((a, b) => (b.predictedForYear ?? 0) - (a.predictedForYear ?? 0))
      .slice(0, 3);
    const feedbackBlock = priorFeedback.length > 0
      ? `\nPRIOR PREDICTION ACCURACY FEEDBACK (incorporate lessons to improve this paper):\n${priorFeedback.map(p =>
          `- ${p.predictedForYear} paper scored ${p.accuracyScore}/100. Top weighted chapters: ${JSON.stringify(p.weightageProfile ?? {})}`
        ).join("\n")}`
      : "";

    // ── Agent 4: Paper Generator ───────────────────────────────────────────
    send({ type: "agent_start", agent: "generator", label: "Paper Generator" });

    const sectionDesc = subjectSections.map(s =>
      `- ${s.name}: ${s.questionCount} ${s.type} questions × ${s.marksPerQuestion} marks = ${s.totalMarks} marks${s.negativeMarks ? ` (${s.negativeMarks} negative marking)` : ""}`
    ).join("\n");

    const genPrompt = `You are an expert ${examType} ${subject} paper setter with 20 years of experience.

EXAM: ${config.label} — ${subject} section — ${year}
SUBJECT TOTAL MARKS: ${subjectTotalMarks}
DURATION: ${config.subjectDuration} minutes

PAPER STRUCTURE (generate ONLY ${subject} questions):
${sectionDesc}

ANALYSIS FROM AI AGENTS:
1. Chapter Frequency (last 10 years): ${freqAnalysis.slice(0, 1000)}
2. Difficulty Distribution: ${diffAnalysis.slice(0, 800)}
3. Recent Trends: ${trendAnalysis.slice(0, 800)}${feedbackBlock}

INSTRUCTIONS:
- Generate ONLY ${subject} questions for the ${year} predicted paper
- Heavily weight chapters with high frequency scores
- Include rising trend topics
- Follow the EXACT section structure above with the exact question counts
- For MCQ: provide 4 options labeled (A)-(D) and set correctAnswer
- For integer type: set correctAnswer to the expected numeric value as a string
- Questions must be original, accurate, and exam-quality

Return ONLY valid JSON:
{
  "sections": [
    {
      "name": "Section A",
      "totalMarks": ${subjectSections[0]?.totalMarks ?? 0},
      "questions": [
        {
          "qNo": 1,
          "type": "mcq",
          "question": "Full question text",
          "options": ["(A) ...", "(B) ...", "(C) ...", "(D) ..."],
          "correctAnswer": "(A) ...",
          "marks": ${subjectSections[0]?.marksPerQuestion ?? 4},
          "topic": "Topic name",
          "chapter": "Chapter name"
        }
      ]
    }
  ]
}`;

    const genResp = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts: [{ text: genPrompt }] }],
      config: { temperature: 0.7, maxOutputTokens: 8192, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } },
    });

    let genRaw = (genResp.text ?? "").replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/g, "").trim();
    const genParsed = JSON.parse(sanitizeJsonString(genRaw));
    if (!Array.isArray(genParsed.sections) || genParsed.sections.length === 0) {
      throw new Error("Generator produced invalid paper structure");
    }

    const sections = genParsed.sections;
    const totalQs = sections.reduce((a: number, s: any) => a + (s.questions?.length ?? 0), 0);
    send({ type: "agent_done", agent: "generator", summary: `Generated ${totalQs} questions across ${sections.length} sections` });

    // Save to DB
    const title = `${config.label} — ${subject} ${year} Predicted Paper`;
    const [saved] = await db.insert(examPapersTable).values({
      class: "12",
      subject,
      board: examType.startsWith("CBSE") ? "CBSE" : examType,
      title,
      totalMarks: subjectTotalMarks,
      duration: config.subjectDuration,
      difficulty: "hard",
      sections,
      solutions: [],
      isLocked: false,
      isPublished: true,
      generationStatus: "done",
      generatedBy: GEMINI_MODEL,
      uploadedBy: "prediction-lab",
      examType,
      isPredicted: true,
      predictedForYear: year,
      weightageProfile,
    }).returning();

    send({ type: "complete", paper: saved });
    res.end();
  } catch (e: any) {
    console.error("[predict]", e);
    send({ type: "error", message: e?.message ?? "Prediction failed" });
    res.end();
  }
});

// POST /api/admin/papers/:id/backtest
adminRouter.post("/papers/:id/backtest", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid paper id" });

    const [paper] = await db.select().from(examPapersTable).where(eq(examPapersTable.id, id));
    if (!paper) return res.status(404).json({ error: "Paper not found" });
    if (!paper.isPredicted) return res.status(400).json({ error: "Paper is not a predicted paper" });

    const sections = Array.isArray(paper.sections) ? paper.sections as any[] : [];
    const questionSample = sections.flatMap((s: any) => (s.questions ?? []).slice(0, 5)).slice(0, 15);
    const sampleText = questionSample.map((q: any) => `Q${q.qNo}: ${q.question} (Chapter: ${q.chapter ?? "N/A"})`).join("\n");

    const backtestPrompt = `You are an expert exam analyst with knowledge of Indian competitive exam papers.

PREDICTED PAPER DETAILS:
- Exam: ${paper.examType} — ${paper.subject} — ${paper.predictedForYear}
- Total Questions: ${sections.reduce((a: number, s: any) => a + (s.questions?.length ?? 0), 0)}
- Sections: ${sections.map((s: any) => s.name).join(", ")}

SAMPLE QUESTIONS FROM THE PREDICTED PAPER:
${sampleText}

TASK: Compare this predicted paper semantically against the actual ${paper.examType} ${paper.subject} paper that was held in ${paper.predictedForYear}.

Evaluate:
1. Did the chapters predicted actually appear in the real paper?
2. Was the difficulty level prediction accurate?
3. Were the trending topics correctly identified?
4. Overall structural accuracy (section format, marks distribution)

Score the prediction accuracy from 0 to 100 and explain the main hits and misses.

Return ONLY valid JSON:
{"score": <0-100>, "reasoning": "<2-3 sentence explanation of hits and misses>"}`;

    const btResp = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts: [{ text: backtestPrompt }] }],
      config: { temperature: 0.3, maxOutputTokens: 1024, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } },
    });

    let btRaw = (btResp.text ?? "").replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/g, "").trim();
    const btResult = JSON.parse(sanitizeJsonString(btRaw));
    const score = Math.max(0, Math.min(100, parseInt(btResult.score ?? "50")));
    const reasoning = btResult.reasoning ?? "Backtest completed.";

    await db.update(examPapersTable).set({ accuracyScore: score, backtestReasoning: reasoning }).where(eq(examPapersTable.id, id));

    return res.json({ score, reasoning });
  } catch (e: any) {
    console.error("[backtest]", e);
    return res.status(500).json({ error: `Backtest failed: ${e?.message ?? "Unknown error"}` });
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