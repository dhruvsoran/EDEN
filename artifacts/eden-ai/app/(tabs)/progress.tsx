import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";
import { FlameStreak } from "@/components/FlameStreak";
import { GlassCard } from "@/components/GlassCard";
import { ProfileAvatar } from "@/components/ProfileAvatar";

type SubjectPerf = {
  subject: string;
  status: string;
  studyMinutesThisWeek: number;
  doubtsAsked: number;
  score: number;
};

type Progress = {
  edenScore: number;
  previousScore: number;
  subjectPerformance: SubjectPerf[];
  totalStudyMinutesThisWeek: number;
  doubtsAskedThisWeek: number;
  planFollowedDays: number;
  planTotalDays: number;
  streakDays: number;
};

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const { student, refreshStudent } = useStudent();
  const C = useColors();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { fetchProgress(); }, [student]);

  async function fetchProgress() {
    if (!student) return;
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/progress`);
      if (res.ok) setProgress(await res.json());
    } catch {}
    setLoading(false);
  }

  async function onRefresh() {
    setRefreshing(true);
    await fetchProgress();
    await refreshStudent();
    setRefreshing(false);
  }

  function statusColor(status: string): string {
    if (status === "strong" || status === "excellent") return C.tint;
    if (status === "needs_work") return C.warn;
    return C.urgent;
  }

  function statusLabel(status: string): string {
    if (status === "strong" || status === "excellent") return "Strong";
    if (status === "needs_work") return "Needs Work";
    return "Urgent";
  }

  const scoreChange = progress ? progress.edenScore - progress.previousScore : 0;
  const totalHours = Math.floor((progress?.totalStudyMinutesThisWeek ?? 0) / 60);
  const totalMins = (progress?.totalStudyMinutesThisWeek ?? 0) % 60;
  const streak = progress?.streakDays ?? 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.tint} />}
    >
      {/* Header with glassmorphism overlay */}
      <LinearGradient
        colors={[C.forest, C.forestMid]}
        style={{ paddingTop: topPad + 12, paddingHorizontal: 20, paddingBottom: 28 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: "#fff", letterSpacing: -0.5 }}>Progress</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {streak > 0 && (
              <GlassCard intensity={20} borderRadius={14} style={{ paddingHorizontal: 14, paddingVertical: 9 }}>
                <FlameStreak streak={streak} color="#FF9500" size="sm" />
              </GlassCard>
            )}
            <ProfileAvatar size={36} onLight={false} />
          </View>
        </View>

        {/* Score */}
        <View style={{ alignItems: "center", marginBottom: 16 }}>
          <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.6)", textTransform: "uppercase", letterSpacing: 0.5 }}>Eden Score</Text>
          <Text style={{ fontSize: 72, fontFamily: "Inter_700Bold", color: "#fff", lineHeight: 80, letterSpacing: -2 }}>
            {loading ? "--" : (progress?.edenScore ?? student?.edenScore ?? 50)}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Feather name={scoreChange >= 0 ? "trending-up" : "trending-down"} size={14} color={scoreChange >= 0 ? C.tintLight : C.urgent} />
            <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: scoreChange >= 0 ? C.tintLight : C.urgent }}>
              {scoreChange >= 0 ? "+" : ""}{scoreChange} from last week
            </Text>
          </View>
        </View>

        <View style={{ height: 8, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 4, overflow: "hidden" }}>
          <View style={{ height: "100%", backgroundColor: C.tintLight, borderRadius: 4, width: `${progress?.edenScore ?? student?.edenScore ?? 50}%` as any }} />
        </View>
        <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.5)", textAlign: "right", marginTop: 4 }}>
          {progress?.edenScore ?? student?.edenScore ?? 50} / 100
        </Text>
      </LinearGradient>

      {loading ? (
        <View style={{ paddingTop: 60, alignItems: "center" }}>
          <ActivityIndicator color={C.tint} />
        </View>
      ) : (
        <>
          {/* Streak card */}
          {streak > 0 && (
            <GlassCard style={{ marginHorizontal: 16, marginTop: 16, padding: 18, flexDirection: "row", alignItems: "center", gap: 16 }} intensity={20}>
              <FlameStreak streak={streak} color="#FF6B00" size="lg" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>
                  {streak === 1 ? "First day! Keep going 🔥" : `${streak}-day streak! Amazing!`}
                </Text>
                <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>
                  Complete today's plan to keep the flame alive
                </Text>
              </View>
            </GlassCard>
          )}

          {/* Stats grid */}
          <View style={{ flexDirection: "row", padding: 16, gap: 12 }}>
            {[
              { icon: "clock", label: "Study time", val: `${totalHours}h ${totalMins}m`, color: C.tint },
              { icon: "message-circle", label: "Doubts asked", val: String(progress?.doubtsAskedThisWeek ?? 0), color: C.blue },
              { icon: "check-square", label: "Plan days", val: `${progress?.planFollowedDays ?? 0}/${progress?.planTotalDays ?? 7}`, color: C.warn },
            ].map(item => (
              <GlassCard key={item.label} intensity={15} borderRadius={18} style={{ flex: 1, padding: 14, alignItems: "center", gap: 6 }}>
                <Feather name={item.icon as any} size={20} color={item.color} />
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text }}>{item.val}</Text>
                <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center" }}>{item.label}</Text>
              </GlassCard>
            ))}
          </View>

          {/* Subject performance */}
          <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
            <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.3, marginBottom: 14 }}>Subject Performance</Text>
            {!progress?.subjectPerformance?.length ? (
              <GlassCard intensity={15} borderRadius={16} style={{ padding: 20, alignItems: "center" }}>
                <Text style={{ color: C.textMuted, fontFamily: "Inter_400Regular", fontSize: 14 }}>Ask doubts to see your subject performance</Text>
              </GlassCard>
            ) : (
              <View style={{ gap: 10 }}>
                {progress.subjectPerformance.map(perf => (
                  <GlassCard key={perf.subject} intensity={15} borderRadius={14} style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, width: 130 }}>
                      <Feather name="book" size={16} color={statusColor(perf.status)} />
                      <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text }}>{perf.subject}</Text>
                    </View>
                    <View style={{ flex: 1, gap: 6, alignItems: "flex-end" }}>
                      <View style={{ width: "100%", height: 6, backgroundColor: C.gray100, borderRadius: 3, overflow: "hidden" }}>
                        <View style={{ height: "100%", backgroundColor: statusColor(perf.status), borderRadius: 3, width: `${perf.score}%` as any }} />
                      </View>
                      <View style={{ backgroundColor: statusColor(perf.status) + "18", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                        <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: statusColor(perf.status) }}>
                          {statusLabel(perf.status)}
                        </Text>
                      </View>
                    </View>
                  </GlassCard>
                ))}
              </View>
            )}
          </View>

          {/* Advice */}
          {progress?.subjectPerformance.some(s => s.status === "urgent" || s.status === "needs_work") && (
            <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
              <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.3, marginBottom: 14 }}>Eden's Advice</Text>
              <GlassCard intensity={20} borderRadius={16} style={{ padding: 16, gap: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <Feather name="feather" size={16} color={C.tint} />
                  <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.tintDark }}>Focus this week on:</Text>
                </View>
                {progress.subjectPerformance
                  .filter(s => s.status === "urgent" || s.status === "needs_work")
                  .map(s => (
                    <View key={s.subject} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: statusColor(s.status) }} />
                      <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, flex: 1 }}>
                        {s.subject} — {s.doubtsAsked === 0 ? "No practice this week" : `${s.doubtsAsked} doubt${s.doubtsAsked === 1 ? "" : "s"} asked`}
                      </Text>
                    </View>
                  ))}
              </GlassCard>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}
