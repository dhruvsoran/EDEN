import { pgTable, serial, text, integer, jsonb, boolean, timestamp, varchar } from "drizzle-orm/pg-core";

export const guestSessionsTable = pgTable("guest_sessions", {
  id: serial("id").primaryKey(),
  guestId: varchar("guest_id", { length: 64 }).notNull(),
  class: varchar("class", { length: 4 }).notNull(),
  subject: text("subject").notNull(),
  score: integer("score"),
  answers: jsonb("answers").notNull().default({}),
  timeSpentSeconds: integer("time_spent_seconds"),
  converted: boolean("converted").notNull().default(false),
  studentId: integer("student_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type GuestSession = typeof guestSessionsTable.$inferSelect;
