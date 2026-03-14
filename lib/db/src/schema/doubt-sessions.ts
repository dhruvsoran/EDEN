import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const doubtSessionsTable = pgTable("doubt_sessions", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic").notNull(),
  questionsCount: integer("questions_count").notNull().default(0),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDoubtSessionSchema = createInsertSchema(doubtSessionsTable).omit({ id: true, createdAt: true });
export type InsertDoubtSession = z.infer<typeof insertDoubtSessionSchema>;
export type DoubtSession = typeof doubtSessionsTable.$inferSelect;
