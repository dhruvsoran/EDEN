import cron from "node-cron";
import twilio from "twilio";
import { db } from "@workspace/db";
import {
  studentsTable,
  doubtSessionsTable,
  smartNotesTable,
  studyPlansTable,
  aiLogsTable,
} from "@workspace/db";
import { eq, gte, sql } from "drizzle-orm";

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

function getSubjectEmoji(subject: string): string {
  const map: Record<string, string> = {
    Maths: "📐", Science: "🔬", Physics: "⚛️", Chemistry: "🧪",
    Biology: "🧬", English: "📖", Hindi: "🇮🇳", History: "🏛️",
    Geography: "🌍", Economics: "📈", Accountancy: "📊",
    "Social Science": "🌐", "Business Studies": "💼",
  };
  return map[subject] ?? "📚";
}

async function sendWeeklyReport(student: any, stats: any) {
  const client = getTwilioClient();
  if (!client) {
    console.log(`[WeeklyReport] No Twilio configured. Would have sent report for ${student.fullName} to ${student.parentWhatsapp}`);
    return;
  }

  const fromNumber = process.env.TWILIO_PHONE_NUMBER;
  if (!fromNumber) return;

  const cleanedParent = cleanPhone(student.parentWhatsapp);

  const scoreChange = stats.scoreChange >= 0 ? `+${stats.scoreChange}` : `${stats.scoreChange}`;
  const scoreTrend = stats.scoreChange >= 0 ? "📈" : "📉";
  const streakEmoji = stats.streakDays >= 5 ? "🔥🔥🔥" : stats.streakDays >= 3 ? "🔥🔥" : stats.streakDays >= 1 ? "🔥" : "❄️";

  const weakAreas = stats.weakSubjects.length > 0
    ? `⚠️ *Needs Attention:* ${stats.weakSubjects.map((s: string) => getSubjectEmoji(s) + " " + s).join(", ")}\n`
    : "";

  const message = `🎓 *Eden AI — Weekly Report*\n\n` +
    `Hi! Here is this week's learning update for *${student.fullName}* (Class ${student.class} · ${student.board}).\n\n` +
    `📊 *This Week's Activity*\n` +
    `• Questions asked: *${stats.doubtsAsked}*\n` +
    `• Notes created: *${stats.notesCreated}*\n` +
    `• Study plan followed: *${stats.planDays}/7 days*\n` +
    `• Exam papers practiced: *${stats.examPapers}*\n\n` +
    `⭐ *Eden Score: ${stats.edenScore}/100* ${scoreTrend} (${scoreChange} this week)\n` +
    `${streakEmoji} Streak: *${stats.streakDays} day${stats.streakDays !== 1 ? "s" : ""}*\n\n` +
    weakAreas +
    `\n✨ Keep encouraging ${student.fullName.split(" ")[0]} to ask more doubts — that's how they learn best!\n\n` +
    `_Eden AI — Personalised learning for Class 6–12_`;

  try {
    const from = fromNumber.startsWith("whatsapp:") ? fromNumber : `whatsapp:${fromNumber}`;
    await client.messages.create({
      body: message,
      from,
      to: `whatsapp:${cleanedParent}`,
    });
    console.log(`[WeeklyReport] ✅ Sent to ${cleanedParent} for ${student.fullName}`);
  } catch (err: any) {
    console.error(`[WeeklyReport] Failed for ${student.fullName}:`, err.message);
  }
}

async function runWeeklyReports() {
  console.log("[WeeklyReport] Starting weekly report job...");
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  try {
    const students = await db.select().from(studentsTable);
    console.log(`[WeeklyReport] Processing ${students.length} students...`);

    for (const student of students) {
      try {
        if (!student.parentWhatsapp) continue;

        // Get weekly stats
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

        const latestPlan = plans[plans.length - 1];
        const planDays = latestPlan?.followedDays ?? 0;

        // Compute streak from DB (simple: count consecutive days with activity)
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
  // Every Sunday at 8:00 AM India time (IST = UTC+5:30 → 2:30 AM UTC)
  // Cron: minute hour day month weekday
  // 0 2 * * 0 = 2:30 AM UTC every Sunday
  cron.schedule("30 2 * * 0", runWeeklyReports, {
    timezone: "Asia/Kolkata",
  });

  console.log("[WeeklyReport] Scheduler registered: runs every Sunday at 8:00 AM IST");
}
