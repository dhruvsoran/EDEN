import { pgTable, serial, text, jsonb, varchar } from "drizzle-orm/pg-core";

export const diagnosticQuestionsTable = pgTable("diagnostic_questions", {
  id: serial("id").primaryKey(),
  class: varchar("class", { length: 4 }).notNull(),
  subject: text("subject").notNull(),
  question: text("question").notNull(),
  options: jsonb("options").notNull(),
  correctAnswer: text("correct_answer").notNull(),
  explanation: text("explanation").notNull(),
  topic: text("topic").notNull(),
  difficulty: text("difficulty").notNull().default("medium"),
});

export type DiagnosticQuestion = typeof diagnosticQuestionsTable.$inferSelect;
