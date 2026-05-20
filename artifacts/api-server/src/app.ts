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
}

runMigrations();

export default app;