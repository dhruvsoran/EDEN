import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const smartNotesTable = pgTable("smart_notes", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic").notNull(),
  content: text("content").notNull(),
  keyTerms: jsonb("key_terms").notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSmartNoteSchema = createInsertSchema(smartNotesTable).omit({ id: true, createdAt: true });
export type InsertSmartNote = z.infer<typeof insertSmartNoteSchema>;
export type SmartNote = typeof smartNotesTable.$inferSelect;
