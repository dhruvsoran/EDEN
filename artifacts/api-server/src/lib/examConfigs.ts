export interface SectionConfig {
  name: string;
  description: string;
  questionCount: number;
  marksPerQuestion: number;
  totalMarks: number;
  type: "mcq" | "integer" | "short" | "long" | "mixed";
  negativeMarks?: number;
}

export interface ExamConfig {
  label: string;
  subjects: string[];
  sections: SectionConfig[];
  subjectSections: SectionConfig[];
  subjectTotalMarks: number;
  subjectDuration: number;
  totalMarks: number;
  duration: number;
  description: string;
  strategy: string;
  chapterTiers: Record<string, string[]>;
}

export const EXAM_CONFIGS: Record<string, ExamConfig> = {
  "CBSE-12": {
    label: "CBSE Class 12 Board",
    subjects: ["Physics", "Chemistry", "Mathematics", "Biology", "English", "Accountancy", "Economics", "Business Studies", "Computer Science"],
    sections: [
      { name: "Section A", description: "Multiple Choice Questions", questionCount: 20, marksPerQuestion: 1, totalMarks: 20, type: "mcq", negativeMarks: 0 },
      { name: "Section B", description: "Very Short Answer", questionCount: 5, marksPerQuestion: 2, totalMarks: 10, type: "short", negativeMarks: 0 },
      { name: "Section C", description: "Short Answer", questionCount: 6, marksPerQuestion: 3, totalMarks: 18, type: "short", negativeMarks: 0 },
      { name: "Section D", description: "Long Answer", questionCount: 3, marksPerQuestion: 5, totalMarks: 15, type: "long", negativeMarks: 0 },
      { name: "Section E", description: "Case-Based Questions", questionCount: 3, marksPerQuestion: 4, totalMarks: 12, type: "long", negativeMarks: 0 },
    ],
    subjectSections: [
      { name: "Section A", description: "Multiple Choice Questions", questionCount: 20, marksPerQuestion: 1, totalMarks: 20, type: "mcq", negativeMarks: 0 },
      { name: "Section B", description: "Very Short Answer", questionCount: 5, marksPerQuestion: 2, totalMarks: 10, type: "short", negativeMarks: 0 },
      { name: "Section C", description: "Short Answer", questionCount: 6, marksPerQuestion: 3, totalMarks: 18, type: "short", negativeMarks: 0 },
      { name: "Section D", description: "Long Answer", questionCount: 3, marksPerQuestion: 5, totalMarks: 15, type: "long", negativeMarks: 0 },
      { name: "Section E", description: "Case-Based Questions", questionCount: 3, marksPerQuestion: 4, totalMarks: 12, type: "long", negativeMarks: 0 },
    ],
    subjectTotalMarks: 75,
    subjectDuration: 180,
    totalMarks: 75,
    duration: 180,
    description: "CBSE Class 12 Board Examination — comprehensive theory and application-based paper covering full NCERT syllabus.",
    strategy: "Focus on NCERT concepts, definitions, derivations, and application-based questions. Chapters with higher PYQ frequency should be prioritized. Case-based questions (Section E) typically cover real-world applications of 2-3 related chapters.",
    chapterTiers: {
      Physics: ["Electric Charges and Fields", "Current Electricity", "Electromagnetic Induction", "Wave Optics", "Dual Nature of Radiation"],
      Chemistry: ["Electrochemistry", "Chemical Kinetics", "Coordination Compounds", "Aldehydes and Ketones", "Amines"],
      Mathematics: ["Relations and Functions", "Matrices and Determinants", "Calculus (Continuity & Differentiability)", "Integrals", "Probability"],
      Biology: ["Reproduction in Organisms", "Genetics and Evolution", "Human Health and Disease", "Biotechnology", "Ecology"],
    },
  },

  "JEE-Mains": {
    label: "JEE Mains",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    sections: [
      { name: "Section A (Physics)", description: "MCQ — 4 options, 1 correct (4/−1)", questionCount: 20, marksPerQuestion: 4, totalMarks: 80, type: "mcq", negativeMarks: -1 },
      { name: "Section B (Physics)", description: "Integer Type — attempt any 5 of 10 (4/0)", questionCount: 10, marksPerQuestion: 4, totalMarks: 20, type: "integer", negativeMarks: 0 },
      { name: "Section A (Chemistry)", description: "MCQ — 4 options, 1 correct (4/−1)", questionCount: 20, marksPerQuestion: 4, totalMarks: 80, type: "mcq", negativeMarks: -1 },
      { name: "Section B (Chemistry)", description: "Integer Type — attempt any 5 of 10 (4/0)", questionCount: 10, marksPerQuestion: 4, totalMarks: 20, type: "integer", negativeMarks: 0 },
      { name: "Section A (Mathematics)", description: "MCQ — 4 options, 1 correct (4/−1)", questionCount: 20, marksPerQuestion: 4, totalMarks: 80, type: "mcq", negativeMarks: -1 },
      { name: "Section B (Mathematics)", description: "Integer Type — attempt any 5 of 10 (4/0)", questionCount: 10, marksPerQuestion: 4, totalMarks: 20, type: "integer", negativeMarks: 0 },
    ],
    subjectSections: [
      { name: "Section A", description: "MCQ — 4 options, 1 correct (4 marks, −1 negative)", questionCount: 20, marksPerQuestion: 4, totalMarks: 80, type: "mcq", negativeMarks: -1 },
      { name: "Section B", description: "Integer Type — attempt any 5 of 10 (4 marks, no negative)", questionCount: 10, marksPerQuestion: 4, totalMarks: 20, type: "integer", negativeMarks: 0 },
    ],
    subjectTotalMarks: 100,
    subjectDuration: 60,
    totalMarks: 300,
    duration: 180,
    description: "JEE Mains — 90 questions total (30 per subject). Each subject: 20 MCQ (4/−1) + 10 integer-type (attempt any 5, 4/0). Max 100 marks per subject.",
    strategy: "High-weightage chapters appear almost every year. Section B integer-type questions often test formula application. Avoid random guessing in Section A due to −1 negative marking.",
    chapterTiers: {
      Physics: ["Mechanics", "Electrostatics", "Current Electricity", "Optics", "Modern Physics", "Thermodynamics"],
      Chemistry: ["Mole Concept", "Chemical Bonding", "Organic Reactions", "Coordination Chemistry", "Electrochemistry", "Thermodynamics"],
      Mathematics: ["Calculus", "Algebra (Complex Numbers, Matrices)", "Coordinate Geometry", "Probability", "Trigonometry", "3D Geometry"],
    },
  },

  "JEE-Advanced": {
    label: "JEE Advanced",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    sections: [
      { name: "Paper 1 – Section 1", description: "MCQ — only 1 correct (3 marks, −1)", questionCount: 6, marksPerQuestion: 3, totalMarks: 18, type: "mcq", negativeMarks: -1 },
      { name: "Paper 1 – Section 2", description: "MCQ — one or more correct (4 marks, −2 partial)", questionCount: 8, marksPerQuestion: 4, totalMarks: 32, type: "mcq", negativeMarks: -2 },
      { name: "Paper 1 – Section 3", description: "Integer type (3 marks, 0 negative)", questionCount: 4, marksPerQuestion: 3, totalMarks: 12, type: "integer", negativeMarks: 0 },
      { name: "Paper 2 – Section 1", description: "MCQ — only 1 correct (3 marks, −1)", questionCount: 6, marksPerQuestion: 3, totalMarks: 18, type: "mcq", negativeMarks: -1 },
      { name: "Paper 2 – Section 2", description: "MCQ — one or more correct (4 marks, −2 partial)", questionCount: 8, marksPerQuestion: 4, totalMarks: 32, type: "mcq", negativeMarks: -2 },
      { name: "Paper 2 – Section 3", description: "Integer type (3 marks, 0 negative)", questionCount: 4, marksPerQuestion: 3, totalMarks: 12, type: "integer", negativeMarks: 0 },
    ],
    subjectSections: [
      { name: "Section 1", description: "MCQ — only 1 correct (3 marks, −1 negative)", questionCount: 6, marksPerQuestion: 3, totalMarks: 18, type: "mcq", negativeMarks: -1 },
      { name: "Section 2", description: "MCQ — one or more correct, partial marking (4 marks, −2 partial)", questionCount: 8, marksPerQuestion: 4, totalMarks: 32, type: "mcq", negativeMarks: -2 },
      { name: "Section 3", description: "Integer type — non-negative integer answer (3 marks, 0 negative)", questionCount: 4, marksPerQuestion: 3, totalMarks: 12, type: "integer", negativeMarks: 0 },
    ],
    subjectTotalMarks: 62,
    subjectDuration: 180,
    totalMarks: 372,
    duration: 360,
    description: "JEE Advanced — 54 questions across Physics/Chemistry/Maths (18 per subject). Each subject: 6 MCQ-single (3/−1) + 8 MCQ-multi partial (4/−2) + 4 integer (3/0) = 62 marks per subject. Tests deep conceptual understanding with partial marking.",
    strategy: "JEE Advanced tests originality and depth. Multi-concept questions involving two or more chapters are common. High difficulty chapters like Calculus, Rotation, Organic mechanisms, and Electrochemistry appear frequently.",
    chapterTiers: {
      Physics: ["Mechanics (Rotation, SHM)", "Electromagnetism", "Optics", "Modern Physics", "Thermodynamics", "Fluid Mechanics"],
      Chemistry: ["Organic Chemistry (Named Reactions, Mechanisms)", "Coordination Chemistry", "Thermodynamics", "Electrochemistry", "Chemical Equilibrium"],
      Mathematics: ["Calculus (Integration, Differential Equations)", "Algebra (Complex Numbers, Binomial)", "Coordinate Geometry (Conics)", "Vectors & 3D", "Probability"],
    },
  },

  "NEET": {
    label: "NEET UG",
    subjects: ["Physics", "Chemistry", "Biology"],
    sections: [
      { name: "Physics – Section A", description: "35 MCQ — attempt all (4/−1)", questionCount: 35, marksPerQuestion: 4, totalMarks: 140, type: "mcq", negativeMarks: -1 },
      { name: "Physics – Section B", description: "15 MCQ — attempt any 10 (4/−1)", questionCount: 15, marksPerQuestion: 4, totalMarks: 40, type: "mcq", negativeMarks: -1 },
      { name: "Chemistry – Section A", description: "35 MCQ — attempt all (4/−1)", questionCount: 35, marksPerQuestion: 4, totalMarks: 140, type: "mcq", negativeMarks: -1 },
      { name: "Chemistry – Section B", description: "15 MCQ — attempt any 10 (4/−1)", questionCount: 15, marksPerQuestion: 4, totalMarks: 40, type: "mcq", negativeMarks: -1 },
      { name: "Biology – Section A", description: "70 MCQ — attempt all (4/−1)", questionCount: 70, marksPerQuestion: 4, totalMarks: 280, type: "mcq", negativeMarks: -1 },
      { name: "Biology – Section B", description: "30 MCQ — attempt any 20 (4/−1)", questionCount: 30, marksPerQuestion: 4, totalMarks: 80, type: "mcq", negativeMarks: -1 },
    ],
    subjectSections: [],
    subjectTotalMarks: 180,
    subjectDuration: 200,
    totalMarks: 720,
    duration: 200,
    description: "NEET UG — 200 questions total (attempt 180). Biology: 360 marks. Physics and Chemistry: 180 marks each. −1 for wrong answers.",
    strategy: "Biology (Botany + Zoology) is the highest scoring section — NCERT line-by-line reading is essential. Physics in NEET is formula-application focused. Chemistry focuses on NCERT facts and named reactions.",
    chapterTiers: {
      Physics: ["Laws of Motion", "Work Energy Power", "Current Electricity", "Optics", "Modern Physics", "Thermodynamics"],
      Chemistry: ["Mole Concept", "Chemical Bonding", "Organic Chemistry Basics", "Biomolecules", "Electrochemistry"],
      Biology: ["Cell Biology", "Genetics (Mendelian + Molecular)", "Plant Physiology", "Human Physiology", "Ecology", "Biotechnology", "Reproduction"],
    },
  },
};

export function getSubjectSections(examType: string, subject: string): SectionConfig[] {
  const config = EXAM_CONFIGS[examType];
  if (!config) return [];

  if (examType === "NEET") {
    if (subject === "Biology") {
      return [
        { name: "Section A", description: "70 MCQ — attempt all (4 marks, −1 negative)", questionCount: 70, marksPerQuestion: 4, totalMarks: 280, type: "mcq", negativeMarks: -1 },
        { name: "Section B", description: "30 MCQ — attempt any 20 (4 marks, −1 negative)", questionCount: 30, marksPerQuestion: 4, totalMarks: 80, type: "mcq", negativeMarks: -1 },
      ];
    }
    return [
      { name: "Section A", description: "35 MCQ — attempt all (4 marks, −1 negative)", questionCount: 35, marksPerQuestion: 4, totalMarks: 140, type: "mcq", negativeMarks: -1 },
      { name: "Section B", description: "15 MCQ — attempt any 10 (4 marks, −1 negative)", questionCount: 15, marksPerQuestion: 4, totalMarks: 40, type: "mcq", negativeMarks: -1 },
    ];
  }

  return config.subjectSections;
}

export function getSubjectTotalMarks(examType: string, subject: string): number {
  if (examType === "NEET" && subject === "Biology") return 360;
  return EXAM_CONFIGS[examType]?.subjectTotalMarks ?? 0;
}
