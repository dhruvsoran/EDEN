import express, { type Express } from "express";
import cors from "cors";
import router from "./routes";
import { weeklyReportRouter } from "./lib/weeklyReport";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const app: Express = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api", router);
app.use("/api/eden/admin", weeklyReportRouter);

async function runMigrations() {
  try {
    await db.execute(sql`ALTER TABLE exam_papers ADD COLUMN IF NOT EXISTS exam_type text`);
    await db.execute(sql`ALTER TABLE exam_papers ADD COLUMN IF NOT EXISTS is_predicted boolean NOT NULL DEFAULT false`);
    await db.execute(sql`ALTER TABLE exam_papers ADD COLUMN IF NOT EXISTS predicted_for_year integer`);
    await db.execute(sql`ALTER TABLE exam_papers ADD COLUMN IF NOT EXISTS accuracy_score integer`);
    await db.execute(sql`ALTER TABLE exam_papers ADD COLUMN IF NOT EXISTS backtest_reasoning text`);
    await db.execute(sql`ALTER TABLE exam_papers ADD COLUMN IF NOT EXISTS weightage_profile jsonb`);
    console.log("[Migration] exam_papers prediction columns: OK");
  } catch (e) {
    console.error("[Migration] Failed:", e);
  }

  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS blogs (
        id serial PRIMARY KEY,
        title text NOT NULL,
        content text NOT NULL,
        excerpt text,
        cover_image_url text,
        author text NOT NULL DEFAULT 'Eden Team',
        tags text,
        is_published boolean NOT NULL DEFAULT true,
        published_at timestamp DEFAULT now(),
        created_at timestamp NOT NULL DEFAULT now()
      )
    `);
    console.log("[Migration] blogs table: OK");
  } catch (e) {
    console.error("[Migration] blogs table failed:", e);
  }

  try {
    await db.execute(sql`ALTER TABLE students ADD COLUMN IF NOT EXISTS email text`);
    console.log("[Migration] students.email column: OK");
  } catch (e) {
    console.error("[Migration] students.email failed:", e);
  }
}

runMigrations();

export default app;