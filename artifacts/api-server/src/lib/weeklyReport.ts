import cron from "node-cron";
import { Router } from "express";
import twilio from "twilio";
import { db } from "@workspace/db";
import {
  studentsTable,
  doubtSessionsTable,
  smartNotesTable,
  studyPlansTable,
  aiLogsTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";

function getTwilioClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return null;
  return twilio(sid, token);
}

function cleanPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return "+91" + digits.slice(1);
  if (digits.length === 10) return "+91" + digits;
  if (!phone.startsWith("+")) return "+" + digits;
  return phone;
}

async function sendWeeklyReport(student: any, stats: any) {
  const client = getTwilioClient();
  if (!client) {
    console.log(`[WeeklyReport] No Twilio configured. Skipping ${student.fullName}`);
    return;
  }

  const whatsappFrom = process.env.TWILIO_WHATSAPP_NUMBER;
  if (!whatsappFrom) {
    console.log(`[WeeklyReport] TWILIO_WHATSAPP_NUMBER not set. Skipping ${student.fullName}`);
    return;
  }

  const cleanedParent = cleanPhone(student.parentWhatsapp);
  const from = whatsappFrom.startsWith("whatsapp:") ? whatsappFrom : `whatsapp:${whatsappFrom}`;
  const to = `whatsapp:${cleanedParent}`;

  const scoreChange = stats.scoreChange >= 0 ? `+${stats.scoreChange}` : `${stats.scoreChange}`;
  const scoreTrend = stats.scoreChange >= 0 ? "📈" : "📉";
  const streakEmoji = stats.streakDays >= 5 ? "🔥🔥🔥" : stats.streakDays >= 3 ? "🔥🔥" : stats.streakDays >= 1 ? "🔥" : "❄️";
  const planTag = student.plan === "paid" ? "Eden Pro ⭐" : "Eden Free";

  const message =
    `🎓 *Eden AI — Weekly Report*\n` +
    `_${planTag} · ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long" })}_\n\n` +
    `Hi! Here's this week's learning update for *${student.fullName}* (Class ${student.class} · ${student.board}).\n\n` +
    `📊 *Activity This Week*\n` +
    `• Doubts asked: *${stats.doubtsAsked}*\n` +
    `• Notes created: *${stats.notesCreated}*\n` +
    `• Study plan followed: *${stats.planDays}/7 days*\n` +
    `• Exam papers practiced: *${stats.examPapers}*\n\n` +
    `⭐ *Eden Score: ${stats.edenScore}/100* ${scoreTrend} (${scoreChange} this week)\n` +
    `${streakEmoji} Streak: *${stats.streakDays} day${stats.streakDays !== 1 ? "s" : ""}*\n\n` +
    (stats.weakSubjects.length > 0 ? `⚠️ *Needs Attention:* ${stats.weakSubjects.join(", ")}\n\n` : "") +
    `✨ Keep encouraging ${student.fullName.split(" ")[0]} to ask more doubts on Eden AI — that's how they learn best!\n\n` +
    `_Powered by Eden AI — Personalised learning for Class 6–12_`;

  try {
    await client.messages.create({ body: message, from, to });
    console.log(`[WeeklyReport] ✅ Sent to ${to} for ${student.fullName}`);
  } catch (err: any) {
    console.error(`[WeeklyReport] ❌ Failed for ${student.fullName}:`, err.message);
  }
}

async function runWeeklyReports() {
  console.log("[WeeklyReport] 🚀 Starting weekly report job...");
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  try {
    const students = await db.select().from(studentsTable);
    console.log(`[WeeklyReport] Processing ${students.length} students...`);

    for (const student of students) {
      try {
        if (!student.parentWhatsapp) continue;

        const [doubtsRes] = await db
          .select({ count: sql<number>`count(*)` })
          .from(doubtSessionsTable)
          .where(sql`${doubtSessionsTable.studentId} = ${student.id} AND ${doubtSessionsTable.createdAt} >= ${oneWeekAgo}`);

        const [notesRes] = await db
          .select({ count: sql<number>`count(*)` })
          .from(smartNotesTable)
          .where(sql`${smartNotesTable.studentId} = ${student.id} AND ${smartNotesTable.createdAt} >= ${oneWeekAgo}`);

        const [examRes] = await db
          .select({ count: sql<number>`count(*)` })
          .from(aiLogsTable)
          .where(sql`${aiLogsTable.studentId} = ${student.id} AND ${aiLogsTable.type} = 'exam' AND ${aiLogsTable.createdAt} >= ${oneWeekAgo}`);

        const plans = await db
          .select()
          .from(studyPlansTable)
          .where(eq(studyPlansTable.studentId, student.id));

        const latestPlan = plans[plans.length - 1] as any;
        const planDays = latestPlan?.followedDays ?? 0;

        // Streak: count consecutive days with activity
        const recentLogs = await db
          .select({ date: sql<string>`DATE(${aiLogsTable.createdAt})` })
          .from(aiLogsTable)
          .where(eq(aiLogsTable.studentId, student.id));

        const uniqueDates = new Set(recentLogs.map(l => l.date));
        let streak = 0;
        const today = new Date();
        for (let i = 0; i < 30; i++) {
          const d = new Date(today);
          d.setDate(d.getDate() - i);
          const key = d.toISOString().slice(0, 10);
          if (uniqueDates.has(key)) { streak++; } else if (i > 0) { break; }
        }

        const stats = {
          doubtsAsked: Number(doubtsRes?.count ?? 0),
          notesCreated: Number(notesRes?.count ?? 0),
          examPapers: Number(examRes?.count ?? 0),
          planDays,
          edenScore: student.edenScore ?? 0,
          scoreChange: (student.edenScore ?? 0) - (student.previousScore ?? 0),
          streakDays: streak,
          weakSubjects: [] as string[],
        };

        await sendWeeklyReport(student, stats);
      } catch (err: any) {
        console.error(`[WeeklyReport] Error for student ${student.id}:`, err.message);
      }
    }
    console.log("[WeeklyReport] ✅ Weekly report job complete.");
  } catch (err: any) {
    console.error("[WeeklyReport] Fatal error:", err.message);
  }
}

export function startWeeklyReportScheduler() {
  // Every Sunday at 8:00 AM IST (UTC+5:30 → 2:30 AM UTC)
  cron.schedule("30 2 * * 0", runWeeklyReports, { timezone: "Asia/Kolkata" });
  console.log("[WeeklyReport] Scheduler registered: every Sunday 8:00 AM IST");
}

// Admin router: manual trigger endpoints
export const weeklyReportRouter = Router();

weeklyReportRouter.post("/weekly-report/trigger", async (req, res) => {
  const adminPhone = req.headers["x-admin-phone"];
  if (adminPhone !== "7818093944") {
    return res.status(403).json({ error: "Admin access required" });
  }
  runWeeklyReports().catch(console.error);
  return res.json({ success: true, message: "Weekly report job triggered in background." });
});
