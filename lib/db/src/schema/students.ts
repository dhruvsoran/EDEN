import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const studentsTable = pgTable("students", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: text("email"),
  class: text("class").notNull(),
  board: text("board").notNull(),
  schoolName: text("school_name").notNull(),
  parentWhatsapp: text("parent_whatsapp").notNull(),
  passwordHash: text("password_hash").notNull(),
  edenScore: integer("eden_score").notNull().default(0),
  previousScore: integer("previous_score").notNull().default(0),
  plan: text("plan").notNull().default("free"),
  planActivatedAt: timestamp("plan_activated_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertStudentSchema = createInsertSchema(studentsTable).omit({ id: true, createdAt: true });
export type InsertStudent = z.infer<typeof insertStudentSchema>;
export type Student = typeof studentsTable.$inferSelect;
