import { pgTable, serial, integer, jsonb, text, timestamp } from "drizzle-orm/pg-core";

export const examAttemptsTable = pgTable("exam_attempts", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull(),
  paperId: integer("paper_id").notNull(),
  answers: jsonb("answers").notNull().default({}),
  score: integer("score"),
  totalMarks: integer("total_marks").notNull(),
  timeTakenSeconds: integer("time_taken_seconds"),
  status: text("status").notNull().default("in_progress"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  submittedAt: timestamp("submitted_at"),
});

export type ExamAttempt = typeof examAttemptsTable.$inferSelect;
