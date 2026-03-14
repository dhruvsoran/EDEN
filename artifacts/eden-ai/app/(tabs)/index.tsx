import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

type Progress = {
  edenScore: number;
  previousScore: number;
  subjectPerformance: Array<{
    subject: string;
    status: string;
    studyMinutesThisWeek: number;
    doubtsAsked: number;
  }>;
  doubtsAskedThisWeek: number;
  planFollowedDays: number;
  planTotalDays: number;
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { student, logout } = useStudent();
  const C = Colors.light;
  const [progress, setProgress] = useState<Progress | null>(null);
  const fadeAnim = new Animated.Value(0);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => {
    if (student) {
      fetchProgress();
    }
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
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

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  })();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.offWhite }}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 100 }}
    >
      {/* Header */}
      <LinearGradient
        colors={[C.forest, C.forestMid]}
        style={[styles.header, { paddingTop: topPad + 16 }]}
      >
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>{greeting}</Text>
            <Text style={styles.studentName}>{student?.fullName?.split(" ")[0] ?? "Student"}</Text>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.classBadge}>
              <Text style={styles.classBadgeText}>Class {student?.class}</Text>
            </View>
            <Pressable onPress={logout} style={styles.logoutBtn}>
              <Feather name="log-out" size={18} color="rgba(255,255,255,0.5)" />
            </Pressable>
          </View>
        </View>

        {/* Eden Score card */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreLeft}>
            <Text style={styles.scoreLabel}>Eden Score</Text>
            <Text style={styles.scoreValue}>{progress?.edenScore ?? student?.edenScore ?? 50}</Text>
            <View style={styles.scoreDelta}>
              <Feather
                name={scoreChange >= 0 ? "trending-up" : "trending-down"}
                size={13}
                color={scoreChange >= 0 ? C.tintLight : C.urgent}
              />
              <Text style={[styles.scoreDeltaText, { color: scoreChange >= 0 ? C.tintLight : C.urgent }]}>
                {scoreChange >= 0 ? "+" : ""}{scoreChange} this week
              </Text>
            </View>
          </View>
          <View style={styles.scoreBarWrap}>
            <View style={styles.scoreBarBg}>
              <View style={[styles.scoreBarFill, { width: `${progress?.edenScore ?? student?.edenScore ?? 50}%` }]} />
            </View>
            <Text style={styles.scoreBarLabel}>/100</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Quick actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Access</Text>
        <View style={styles.quickGrid}>
          {[
            { icon: "message-circle", label: "Ask Doubt", color: C.tint, bg: C.successLight, route: "/(tabs)/chat" },
            { icon: "calendar", label: "Study Plan", color: C.blue, bg: C.blueLight, route: "/(tabs)/planner" },
            { icon: "book-open", label: "My Notes", color: C.warn, bg: C.warnLight, route: "/(tabs)/notes" },
            { icon: "activity", label: "Progress", color: C.sage, bg: "#E8F0EB", route: "/(tabs)/progress" },
          ].map((item) => (
            <Pressable
              key={item.label}
              style={({ pressed }) => [styles.quickCard, { backgroundColor: item.bg }, pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push(item.route as any);
              }}
            >
              <View style={[styles.quickIcon, { backgroundColor: item.color + "22" }]}>
                <Feather name={item.icon as any} size={22} color={item.color} />
              </View>
              <Text style={[styles.quickLabel, { color: item.color }]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Weak area alert */}
      {(urgentSubjects.length > 0 || weakSubjects.length > 0) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Needs Attention</Text>
          <View style={styles.alertCard}>
            <View style={styles.alertHeader}>
              <Feather name="alert-triangle" size={16} color={C.urgent} />
              <Text style={styles.alertTitle}>Focus Areas This Week</Text>
            </View>
            {urgentSubjects.map(s => (
              <View key={s.subject} style={styles.alertRow}>
                <View style={[styles.statusDot, { backgroundColor: C.urgent }]} />
                <Text style={styles.alertSubject}>{s.subject}</Text>
                <Text style={styles.alertStatus}>Urgent</Text>
              </View>
            ))}
            {weakSubjects.map(s => (
              <View key={s.subject} style={styles.alertRow}>
                <View style={[styles.statusDot, { backgroundColor: C.warn }]} />
                <Text style={styles.alertSubject}>{s.subject}</Text>
                <Text style={[styles.alertStatus, { color: C.warn }]}>Needs work</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Stats row */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>This Week</Text>
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{progress?.doubtsAskedThisWeek ?? 0}</Text>
            <Text style={styles.statLabel}>Doubts asked</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{progress?.planFollowedDays ?? 0}/{progress?.planTotalDays ?? 7}</Text>
            <Text style={styles.statLabel}>Plan followed</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{student?.board ?? "CBSE"}</Text>
            <Text style={styles.statLabel}>Board</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const C = Colors.light;

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  greeting: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.55)",
  },
  studentName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    marginTop: 2,
  },
  classBadge: {
    backgroundColor: "rgba(0,168,107,0.2)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(0,168,107,0.3)",
  },
  classBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.tintLight,
  },
  logoutBtn: {
    padding: 6,
  },
  scoreCard: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  scoreLeft: {
    flex: 1,
  },
  scoreLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.6)",
  },
  scoreValue: {
    fontSize: 40,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    lineHeight: 46,
  },
  scoreDelta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  scoreDeltaText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  scoreBarWrap: {
    alignItems: "flex-end",
    gap: 6,
  },
  scoreBarBg: {
    width: 100,
    height: 6,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 3,
    overflow: "hidden",
  },
  scoreBarFill: {
    height: "100%",
    backgroundColor: C.tintLight,
    borderRadius: 3,
  },
  scoreBarLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.4)",
    fontFamily: "Inter_400Regular",
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 28,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
    marginBottom: 14,
    letterSpacing: -0.3,
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  quickCard: {
    width: "47%",
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  alertCard: {
    backgroundColor: C.urgentLight,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: C.urgent + "30",
    gap: 10,
  },
  alertHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  alertTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.urgent,
  },
  alertRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  alertSubject: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.textDark,
  },
  alertStatus: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.urgent,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: C.borderLight,
  },
  statValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "center",
  },
});
