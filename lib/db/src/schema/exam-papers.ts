import { pgTable, text, serial, integer, boolean, jsonb, timestamp, varchar } from "drizzle-orm/pg-core";

export const examPapersTable = pgTable("exam_papers", {
  id: serial("id").primaryKey(),
  class: varchar("class", { length: 4 }).notNull(),
  subject: text("subject").notNull(),
  board: text("board").notNull().default("CBSE"),
  title: text("title").notNull(),
  description: text("description"),
  totalMarks: integer("total_marks").notNull(),
  duration: integer("duration").notNull(),
  difficulty: text("difficulty").notNull().default("moderate"),
  sections: jsonb("sections"),
  solutions: jsonb("solutions"),
  isLocked: boolean("is_locked").notNull().default(false),
  isPublished: boolean("is_published").notNull().default(false),
  paperNumber: integer("paper_number"),
  generationStatus: text("generation_status").notNull().default("pending"),
  generatedBy: text("generated_by"),
  questionPaperPdfUrl: text("question_paper_pdf_url"),
  solutionPdfUrl: text("solution_pdf_url"),
  uploadedBy: text("uploaded_by"),
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
  examType: text("exam_type"),
  isPredicted: boolean("is_predicted").notNull().default(false),
  predictedForYear: integer("predicted_for_year"),
  accuracyScore: integer("accuracy_score"),
  backtestReasoning: text("backtest_reasoning"),
  weightageProfile: jsonb("weightage_profile"),
});

export type ExamPaper = typeof examPapersTable.$inferSelect;
