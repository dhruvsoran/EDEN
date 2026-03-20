import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";

export const aiLogsTable = pgTable("ai_logs", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull(),
  type: text("type").notNull(), // "doubt" | "note" | "exam" | "plan" | "revision"
  subject: text("subject"),
  topic: text("topic"),
  prompt: text("prompt"),
  response: text("response"),
  tokensUsed: integer("tokens_used"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type AiLog = typeof aiLogsTable.$inferSelect;
