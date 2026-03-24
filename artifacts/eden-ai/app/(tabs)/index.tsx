import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";
import { SpringButton } from "@/components/SpringButton";
import { FlameStreak } from "@/components/FlameStreak";
import { ProfileAvatar } from "@/components/ProfileAvatar";

type Progress = {
  edenScore: number;
  previousScore: number;
  subjectPerformance: Array<{ subject: string; status: string; doubtsAsked: number }>;
  doubtsAskedThisWeek: number;
  planFollowedDays: number;
  planTotalDays: number;
  streakDays: number;
};

const QUICK_ACTIONS = [
  { icon: "message-circle", label: "Ask Doubt", emoji: "💬", colorKey: "tint", bgKey: "successLight", route: "/(tabs)/chat" },
  { icon: "file-text", label: "Papers", emoji: "📄", colorKey: "blue", bgKey: "blueLight", route: "/(tabs)/papers" },
  { icon: "compass", label: "Planner", emoji: "🧭", colorKey: "warn", bgKey: "warnLight", route: "/(tabs)/planner" },
  { icon: "activity", label: "Progress", emoji: "📊", colorKey: "tint", bgKey: "successLight", route: "/(tabs)/progress" },
] as const;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = useColors();
  const [progress, setProgress] = useState<Progress | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => {
    if (student) fetchProgress();
  }, [student]);

  async function fetchProgress() {
    if (!student) return;
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/progress`);
      if (res.ok) setProgress(await res.json());
    } catch {}
  }

  const scoreChange = progress ? progress.edenScore - progress.previousScore : 0;
  const urgentSubjects = progress?.subjectPerformance.filter(s => s.status === "urgent") ?? [];
  const weakSubjects = progress?.subjectPerformance.filter(s => s.status === "needs_work") ?? [];
  const streak = progress?.streakDays ?? 0;

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const firstName = student?.fullName?.split(" ")[0] ?? "Student";
  const className = student?.class ? `Class ${student.class}` : "";
  const boardName = student?.board ?? "CBSE";
  const isBoardYear = student?.class === "10" || student?.class === "12";
  const currentScore = progress?.edenScore ?? student?.edenScore ?? 50;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.background }}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 110 }}
    >
      {/* Header gradient */}
      <LinearGradient
        colors={["#064E3B", "#065F46", "#057A55"]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 28 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 }}>
          <View>
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.6)" }}>{greeting} 👋</Text>
            <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: "#fff", marginTop: 2 }}>{firstName}</Text>
            {className && (
              <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.55)", marginTop: 2 }}>
                {className} · {boardName}{isBoardYear ? " 🎯" : ""}
              </Text>
            )}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {streak > 0 && (
              <View style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: "rgba(0,0,0,0.25)",
                borderRadius: 14,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.15)",
              }}>
                <FlameStreak streak={streak} color="#FF9500" size="sm" />
              </View>
            )}
            <ProfileAvatar size={38} onLight={false} />
          </View>
        </View>

        {/* ✅ FIXED: Eden Score card — solid dark background for Android visibility */}
        <View style={{
          padding: 20,
          backgroundColor: "rgba(0,0,0,0.30)",
          borderRadius: 20,
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.15)",
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.6)", marginBottom: 4 }}>
                Eden Score
              </Text>
              <Text style={{ fontSize: 48, fontFamily: "Inter_700Bold", color: "#fff", lineHeight: 54 }}>
                {currentScore}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                <Feather
                  name={scoreChange >= 0 ? "trending-up" : "trending-down"}
                  size={13}
                  color={scoreChange >= 0 ? "#34D399" : "#FCA5A5"}
                />
                <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: scoreChange >= 0 ? "#34D399" : "#FCA5A5" }}>
                  {scoreChange >= 0 ? "+" : ""}{scoreChange} this week
                </Text>
              </View>
            </View>

            <View style={{ alignItems: "flex-end", gap: 8 }}>
              <View style={{ alignItems: "center" }}>
                <View style={{ width: 80, height: 8, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 4, overflow: "hidden" }}>
                  <View style={{
                    height: "100%",
                    backgroundColor: "#34D399",
                    borderRadius: 4,
                    width: `${Math.min(100, currentScore)}%` as any,
                  }} />
                </View>
                <Text style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginTop: 4 }}>out of 100</Text>
              </View>
              <View style={{
                backgroundColor: "rgba(52,211,153,0.20)",
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderWidth: 1,
                borderColor: "rgba(52,211,153,0.35)",
              }}>
                <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: "#34D399" }}>
                  {currentScore >= 75 ? "Excellent" : currentScore >= 50 ? "Good" : "Keep going"}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Board year banner */}
      {isBoardYear && (
        <View style={{ marginHorizontal: 16, marginTop: 16, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1.5, borderColor: C.border, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: "#FFF8EC", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22 }}>🎯</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.text }}>Board Exam Year</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, lineHeight: 17, marginTop: 2 }}>
              Class {student?.class} {boardName} boards. Eden AI gives special board-focused guidance.
            </Text>
          </View>
        </View>
      )}

      {/* Papers Banner */}
      <SpringButton
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push("/(tabs)/papers" as any);
        }}
        scaleDown={0.97}
        style={{ marginHorizontal: 16, marginTop: 16, borderRadius: 20, overflow: "hidden" }}
      >
        <LinearGradient
          colors={["#064E3B", "#065F46", "#059669"]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}
        >
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" }}>
            <Feather name="file-text" size={26} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff" }}>Exam Papers</Text>
              <View style={{ backgroundColor: "rgba(255,255,255,0.2)", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                <Text style={{ fontSize: 9, fontFamily: "Inter_700Bold", color: "#fff" }}>NEW</Text>
              </View>
            </View>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.8)", lineHeight: 17 }}>
              {className} {boardName} papers · Practice in exam environment
            </Text>
          </View>
          <Feather name="chevron-right" size={20} color="rgba(255,255,255,0.7)" />
        </LinearGradient>
      </SpringButton>

      {/* Quick actions */}
      <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
        <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14, letterSpacing: -0.3 }}>Quick Access</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {QUICK_ACTIONS.map((item) => {
            const color = (C as any)[item.colorKey];
            const bg = (C as any)[item.bgKey];
            return (
              <SpringButton
                key={item.label}
                scaleDown={0.93}
                style={{ width: "47%", backgroundColor: bg, borderRadius: 18, padding: 18, gap: 10, borderWidth: 1, borderColor: color + "30" }}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push(item.route as any);
                }}
              >
                <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: color + "18", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color + "25" }}>
                  <Text style={{ fontSize: 22 }}>{item.emoji}</Text>
                </View>
                <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color }}>{item.label}</Text>
                <Feather name="chevron-right" size={14} color={color + "80"} style={{ position: "absolute", top: 18, right: 16 }} />
              </SpringButton>
            );
          })}
        </View>
      </View>

      {/* This week stats */}
      <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
        <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 12, letterSpacing: -0.3 }}>This Week</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {[
            { val: String(progress?.doubtsAskedThisWeek ?? 0), label: "Doubts asked", emoji: "💬" },
            { val: `${progress?.planFollowedDays ?? 0}/${progress?.planTotalDays ?? 7}`, label: "Plan followed", emoji: "📅" },
            { val: `${streak}🔥`, label: "Day streak", emoji: "" },
          ].map(item => (
            <View key={item.label} style={{ flex: 1, backgroundColor: C.surface, borderRadius: 16, padding: 14, alignItems: "center", gap: 6, borderWidth: 1, borderColor: C.border }}>
              <Text style={{ fontSize: 20, fontFamily: "Inter_700Bold", color: C.text }}>{item.val}</Text>
              <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center" }}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Personalised info */}
      {student && (
        <View style={{ marginHorizontal: 16, marginTop: 16, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: C.blueLight, alignItems: "center", justifyContent: "center" }}>
            <Feather name="book" size={22} color={C.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.text }}>Personalised for {className}</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, lineHeight: 17, marginTop: 2 }}>
              All doubts, notes, and plans tailored to {boardName} {className} syllabus.
            </Text>
          </View>
        </View>
      )}

      {/* Weak area alerts */}
      {(urgentSubjects.length > 0 || weakSubjects.length > 0) && (
        <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
          <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 12, letterSpacing: -0.3 }}>Needs Attention</Text>
          <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1.5, borderColor: C.border, padding: 16, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: C.urgentLight, alignItems: "center", justifyContent: "center" }}>
                <Feather name="alert-triangle" size={14} color={C.urgent} />
              </View>
              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.urgent }}>Focus Areas This Week</Text>
            </View>
            {urgentSubjects.map(s => (
              <View key={s.subject} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.urgentLight, borderRadius: 10, padding: 10 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.urgent }} />
                <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{s.subject}</Text>
                <View style={{ backgroundColor: C.urgent, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
                  <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff" }}>Urgent</Text>
                </View>
              </View>
            ))}
            {weakSubjects.map(s => (
              <View key={s.subject} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.warnLight, borderRadius: 10, padding: 10 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.warn }} />
                <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{s.subject}</Text>
                <View style={{ backgroundColor: C.warn, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
                  <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff" }}>Needs work</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={{ height: 16 }} />
    </ScrollView>
  );
}