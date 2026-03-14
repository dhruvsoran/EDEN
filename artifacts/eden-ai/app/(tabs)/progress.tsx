import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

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
};

function statusColor(status: string): string {
  if (status === "strong") return Colors.light.tint;
  if (status === "needs_work") return Colors.light.warn;
  return Colors.light.urgent;
}

function statusLabel(status: string): string {
  if (status === "strong") return "Strong";
  if (status === "needs_work") return "Needs Work";
  return "Urgent";
}

function statusIcon(status: string): string {
  if (status === "strong") return "check-circle";
  if (status === "needs_work") return "alert-circle";
  return "x-circle";
}

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const { student, refreshStudent } = useStudent();
  const C = Colors.light;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchProgress();
  }, [student]);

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

  const scoreChange = progress ? progress.edenScore - progress.previousScore : 0;
  const totalHours = Math.floor((progress?.totalStudyMinutesThisWeek ?? 0) / 60);
  const totalMins = (progress?.totalStudyMinutesThisWeek ?? 0) % 60;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.offWhite }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.tint} />}
    >
      {/* Header */}
      <LinearGradient
        colors={[C.forest, C.forestMid]}
        style={[styles.headerGrad, { paddingTop: topPad + 12 }]}
      >
        <Text style={styles.headerTitle}>Progress</Text>

        {/* Big score */}
        <View style={styles.scoreBig}>
          <Text style={styles.scoreBigLabel}>Eden Score</Text>
          <Text style={styles.scoreBigValue}>{loading ? "--" : (progress?.edenScore ?? student?.edenScore ?? 50)}</Text>
          <View style={styles.scoreRow}>
            <Feather
              name={scoreChange >= 0 ? "trending-up" : "trending-down"}
              size={14}
              color={scoreChange >= 0 ? C.tintLight : C.urgent}
            />
            <Text style={[styles.scoreChange, { color: scoreChange >= 0 ? C.tintLight : C.urgent }]}>
              {scoreChange >= 0 ? "+" : ""}{scoreChange} from last week
            </Text>
          </View>
        </View>

        {/* Score bar */}
        <View style={styles.bigBarBg}>
          <View style={[styles.bigBarFill, { width: `${progress?.edenScore ?? student?.edenScore ?? 50}%` }]} />
        </View>
        <Text style={styles.bigBarLabel}>{progress?.edenScore ?? student?.edenScore ?? 50} / 100</Text>
      </LinearGradient>

      {/* Weekly stats */}
      {loading ? (
        <View style={styles.loader}><ActivityIndicator color={C.tint} /></View>
      ) : (
        <>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Feather name="clock" size={20} color={C.tint} />
              <Text style={styles.statVal}>{totalHours}h {totalMins}m</Text>
              <Text style={styles.statLab}>Study time</Text>
            </View>
            <View style={styles.statCard}>
              <Feather name="message-circle" size={20} color={C.blue} />
              <Text style={styles.statVal}>{progress?.doubtsAskedThisWeek ?? 0}</Text>
              <Text style={styles.statLab}>Doubts asked</Text>
            </View>
            <View style={styles.statCard}>
              <Feather name="check-square" size={20} color={C.warn} />
              <Text style={styles.statVal}>{progress?.planFollowedDays ?? 0}/{progress?.planTotalDays ?? 7}</Text>
              <Text style={styles.statLab}>Plan days</Text>
            </View>
          </View>

          {/* Subject heatmap */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Subject Performance</Text>
            <View style={styles.subjectList}>
              {progress?.subjectPerformance.map((perf) => (
                <View key={perf.subject} style={styles.subjectRow}>
                  <View style={styles.subjectLeft}>
                    <Feather name={statusIcon(perf.status) as any} size={18} color={statusColor(perf.status)} />
                    <Text style={styles.subjectName}>{perf.subject}</Text>
                  </View>
                  <View style={styles.subjectRight}>
                    <View style={styles.subjectBarWrap}>
                      <View style={[styles.subjectBarFill, { width: `${perf.score}%`, backgroundColor: statusColor(perf.status) }]} />
                    </View>
                    <View style={[styles.subjectBadge, { backgroundColor: statusColor(perf.status) + "18" }]}>
                      <Text style={[styles.subjectBadgeText, { color: statusColor(perf.status) }]}>
                        {statusLabel(perf.status)}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Advice */}
          {(progress?.subjectPerformance.some(s => s.status === "urgent" || s.status === "needs_work")) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Eden's Advice</Text>
              <View style={styles.adviceCard}>
                <View style={styles.adviceHeader}>
                  <Feather name="feather" size={16} color={C.tint} />
                  <Text style={styles.adviceTitle}>Focus this week on:</Text>
                </View>
                {progress?.subjectPerformance
                  .filter(s => s.status === "urgent" || s.status === "needs_work")
                  .map(s => (
                    <View key={s.subject} style={styles.adviceRow}>
                      <View style={[styles.adviceDot, { backgroundColor: statusColor(s.status) }]} />
                      <Text style={styles.adviceText}>
                        {s.subject} — {s.doubtsAsked === 0 ? "No practice this week" : `${s.doubtsAsked} doubt${s.doubtsAsked === 1 ? "" : "s"} asked`}
                      </Text>
                    </View>
                  ))}
              </View>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const C = Colors.light;

const styles = StyleSheet.create({
  headerGrad: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: "#fff",
    letterSpacing: -0.5,
    marginBottom: 20,
  },
  scoreBig: {
    alignItems: "center",
    marginBottom: 16,
  },
  scoreBigLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.6)",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  scoreBigValue: {
    fontSize: 72,
    fontFamily: "Inter_700Bold",
    color: "#fff",
    lineHeight: 80,
    letterSpacing: -2,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  scoreChange: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  bigBarBg: {
    height: 8,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 4,
    overflow: "hidden",
    marginTop: 8,
  },
  bigBarFill: {
    height: "100%",
    backgroundColor: C.tintLight,
    borderRadius: 4,
  },
  bigBarLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.5)",
    textAlign: "right",
    marginTop: 4,
  },
  loader: {
    paddingTop: 60,
    alignItems: "center",
  },
  statsGrid: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  statVal: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
  },
  statLab: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "center",
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  subjectList: {
    gap: 10,
  },
  subjectRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: C.borderLight,
    gap: 12,
  },
  subjectLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: 130,
  },
  subjectName: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.textDark,
  },
  subjectRight: {
    flex: 1,
    gap: 8,
    alignItems: "flex-end",
  },
  subjectBarWrap: {
    width: "100%",
    height: 6,
    backgroundColor: C.gray100,
    borderRadius: 3,
    overflow: "hidden",
  },
  subjectBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  subjectBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  subjectBadgeText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  adviceCard: {
    backgroundColor: C.successLight,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: C.tint + "25",
  },
  adviceHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  adviceTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.tintDark,
  },
  adviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  adviceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  adviceText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textMid,
    flex: 1,
  },
});
