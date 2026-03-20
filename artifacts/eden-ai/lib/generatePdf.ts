import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

export type ExamSection = {
  name: string;
  description: string;
  totalMarks: number;
  questions: ExamQuestion[];
};

export type ExamQuestion = {
  qNo: number;
  type: "mcq" | "short" | "long" | "truefalse" | "fillblank" | "assertion";
  question: string;
  options?: string[];
  correctAnswer?: string;
  marks: number;
  topic: string;
  chapter: string;
  solution?: string;
};

export type ExamPaper = {
  title: string;
  board: string;
  class: string;
  subject: string;
  totalMarks: number;
  duration: string;
  generalInstructions: string[];
  sections: ExamSection[];
  generatedAt: string;
};

function buildPaperHtml(paper: ExamPaper, showSolutions: boolean): string {
  const headerColor = "#064E3B";
  const accentColor = "#00A86B";

  const sectionsHtml = paper.sections.map(section => {
    const questionsHtml = section.questions.map(q => {
      const qType = q.type === "mcq" ? "MCQ" : q.type === "truefalse" ? "T/F" : q.type === "fillblank" ? "Fill" : q.type === "assertion" ? "A/R" : "";
      const typeBadge = qType ? `<span style="background:#E0F7EF;color:#064E3B;font-size:10px;padding:2px 7px;border-radius:10px;font-weight:600;margin-left:8px">${qType}</span>` : "";

      const optionsHtml = q.options && q.options.length > 0
        ? `<div style="margin-top:10px;padding-left:10px;display:grid;grid-template-columns:1fr 1fr;gap:6px">${q.options.map(o =>
            `<div style="background:#F9FAFB;border:1px solid #E5E7EB;border-radius:6px;padding:7px 10px;font-size:13px">${o}</div>`
          ).join("")}</div>`
        : "";

      const solutionHtml = showSolutions && q.solution
        ? `<div style="margin-top:12px;border-left:3px solid ${accentColor};padding:10px 14px;background:#F0FDF4;border-radius:0 8px 8px 0">
            <div style="font-size:11px;font-weight:700;color:${accentColor};text-transform:uppercase;margin-bottom:6px">Solution</div>
            <div style="font-size:13px;color:#1F2937;line-height:1.7;white-space:pre-line">${q.solution}</div>
           </div>`
        : "";

      const answerHtml = showSolutions && q.correctAnswer
        ? `<div style="margin-top:8px;font-size:12px;font-weight:700;color:${accentColor}">✓ Answer: ${q.correctAnswer}</div>`
        : "";

      return `
        <div style="margin-bottom:18px;padding:14px 16px;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:10px;page-break-inside:avoid">
          <div style="display:flex;align-items:flex-start;gap:10px">
            <div style="min-width:30px;height:30px;border-radius:8px;background:${headerColor};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0">Q${q.qNo}</div>
            <div style="flex:1">
              <div style="font-size:14px;color:#111827;line-height:1.6;font-weight:500">${q.question}${typeBadge}</div>
              ${optionsHtml}
              ${answerHtml}
              ${solutionHtml}
              <div style="margin-top:10px;font-size:11px;color:#9CA3AF">${q.chapter} · ${q.topic} · <b>[${q.marks} mark${q.marks > 1 ? "s" : ""}]</b></div>
            </div>
          </div>
        </div>`;
    }).join("");

    return `
      <div style="margin-bottom:28px">
        <div style="background:${headerColor};color:#fff;padding:10px 18px;border-radius:10px;margin-bottom:14px">
          <div style="font-size:16px;font-weight:700">${section.name}</div>
          <div style="font-size:12px;opacity:0.85;margin-top:2px">${section.description} · ${section.totalMarks} Marks</div>
        </div>
        ${questionsHtml}
      </div>`;
  }).join("");

  const instructionsHtml = paper.generalInstructions.map(i => `<li style="margin-bottom:5px">${i}</li>`).join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, Arial, sans-serif; background: #F3F4F6; padding: 20px; color: #111827; }
    @media print { body { background: white; } }
  </style>
</head>
<body>
  <div style="max-width:800px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 2px 20px rgba(0,0,0,0.08)">
    <!-- Header -->
    <div style="background:linear-gradient(135deg,${headerColor},${accentColor});padding:24px 28px;text-align:center">
      <div style="font-size:13px;color:rgba(255,255,255,0.75);text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">${paper.board} Board Examination</div>
      <div style="font-size:22px;font-weight:800;color:#fff;letter-spacing:-0.3px">Class ${paper.class} ${paper.subject}</div>
      <div style="font-size:13px;color:rgba(255,255,255,0.8);margin-top:4px">${paper.title}</div>
      <div style="display:flex;justify-content:center;gap:24px;margin-top:16px">
        <div style="background:rgba(255,255,255,0.15);border-radius:8px;padding:8px 20px;text-align:center">
          <div style="font-size:18px;font-weight:700;color:#fff">${paper.totalMarks}</div>
          <div style="font-size:10px;color:rgba(255,255,255,0.7)">Total Marks</div>
        </div>
        <div style="background:rgba(255,255,255,0.15);border-radius:8px;padding:8px 20px;text-align:center">
          <div style="font-size:18px;font-weight:700;color:#fff">${paper.duration}</div>
          <div style="font-size:10px;color:rgba(255,255,255,0.7)">Duration</div>
        </div>
      </div>
    </div>

    <div style="padding:24px 28px">
      <!-- Instructions -->
      <div style="margin-bottom:24px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:14px 18px">
        <div style="font-size:13px;font-weight:700;color:#92400E;margin-bottom:8px">📋 General Instructions</div>
        <ol style="padding-left:16px;font-size:13px;color:#78350F;line-height:1.6">${instructionsHtml}</ol>
      </div>

      ${showSolutions ? `<div style="background:#ECFDF5;border:2px solid #10B981;border-radius:10px;padding:12px 16px;margin-bottom:20px;text-align:center">
        <div style="font-size:14px;font-weight:700;color:#065F46">📖 STEP-BY-STEP SOLUTIONS INCLUDED</div>
        <div style="font-size:12px;color:#047857;margin-top:2px">Board-style explanations for every question</div>
      </div>` : ""}

      <!-- Sections -->
      ${sectionsHtml}

      <!-- Footer -->
      <div style="border-top:1px solid #E5E7EB;padding-top:14px;margin-top:8px;text-align:center;font-size:11px;color:#9CA3AF">
        Generated by Eden AI · ${new Date(paper.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} · For revision purposes only
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function downloadExamPdf(paper: ExamPaper, showSolutions: boolean) {
  const html = buildPaperHtml(paper, showSolutions);
  const filename = `Eden_${paper.class}_${paper.subject.replace(/\s/g, "_")}_${showSolutions ? "Solutions" : "Paper"}.pdf`;

  if (Platform.OS === "web") {
    // Web: open in new tab for printing
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => win.print(), 500);
    }
    return;
  }

  const { uri } = await Print.printToFileAsync({ html, base64: false });
  await Sharing.shareAsync(uri, {
    mimeType: "application/pdf",
    dialogTitle: filename,
    UTI: "com.adobe.pdf",
  });
}
