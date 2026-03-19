import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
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

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const className = student?.class ? `Class ${student.class}` : "";
  const boardName = student?.board ?? "CBSE";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.background }}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 110 }}
    >
      {/* Header */}
      <LinearGradient
        colors={[C.forest, C.forestMid]}
        style={{ paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 24 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
          <View>
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.55)" }}>{greeting}</Text>
            <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff", marginTop: 2 }}>
              {student?.fullName?.split(" ")[0] ?? "Student"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {className && (
              <View style={{ backgroundColor: "rgba(0,168,107,0.2)", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: "rgba(0,168,107,0.3)" }}>
                <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.tintLight }}>{className}</Text>
              </View>
            )}
            <View style={{ backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.7)" }}>{boardName}</Text>
            </View>
          </View>
        </View>

        {/* Score card */}
        <View style={{ backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 18, padding: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.6)" }}>Eden Score</Text>
            <Text style={{ fontSize: 42, fontFamily: "Inter_700Bold", color: "#fff", lineHeight: 48 }}>
              {progress?.edenScore ?? student?.edenScore ?? 50}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
              <Feather name={scoreChange >= 0 ? "trending-up" : "trending-down"} size={13} color={scoreChange >= 0 ? C.tintLight : C.urgent} />
              <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: scoreChange >= 0 ? C.tintLight : C.urgent }}>
                {scoreChange >= 0 ? "+" : ""}{scoreChange} this week
              </Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end", gap: 6 }}>
            <View style={{ width: 100, height: 6, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 3, overflow: "hidden" }}>
              <View style={{ height: "100%", backgroundColor: C.tintLight, borderRadius: 3, width: `${progress?.edenScore ?? student?.edenScore ?? 50}%` }} />
            </View>
            <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", fontFamily: "Inter_400Regular" }}>/100</Text>
          </View>
        </View>
      </LinearGradient>

      {/* EXAM PREDICTOR banner */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push("/exam-predictor" as any);
        }}
        style={({ pressed }) => [{
          margin: 16,
          borderRadius: 20,
          overflow: "hidden",
          opacity: pressed ? 0.9 : 1,
        }]}
      >
        <LinearGradient
          colors={["#C0392B", "#E84545", "#FF6B6B"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}
        >
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }}>
            <Feather name="target" size={26} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff" }}>Exam Predictor</Text>
              <View style={{ backgroundColor: "rgba(255,255,255,0.25)", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                <Text style={{ fontSize: 9, fontFamily: "Inter_700Bold", color: "#fff" }}>NEW</Text>
              </View>
            </View>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.85)", lineHeight: 17 }}>
              AI analyses {className} {boardName} PYQs from last 8 years and predicts likely exam questions
            </Text>
          </View>
          <Feather name="chevron-right" size={20} color="rgba(255,255,255,0.7)" />
        </LinearGradient>
      </Pressable>

      {/* Quick actions */}
      <View style={{ paddingHorizontal: 16 }}>
        <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14, letterSpacing: -0.3 }}>Quick Access</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {[
            { icon: "message-circle", label: "Ask Doubt", color: C.tint, bg: C.successLight, route: "/(tabs)/chat" },
            { icon: "calendar", label: "Study Plan", color: C.blue, bg: C.blueLight, route: "/(tabs)/planner" },
            { icon: "book-open", label: "My Notes", color: C.warn, bg: C.warnLight, route: "/(tabs)/notes" },
            { icon: "activity", label: "Progress", color: C.sage, bg: C.isDark ? "#1A2D22" : "#E8F0EB", route: "/(tabs)/progress" },
          ].map((item) => (
            <Pressable
              key={item.label}
              style={({ pressed }) => [{
                width: "47%",
                backgroundColor: item.bg,
                borderRadius: 18,
                padding: 18,
                gap: 12,
              }, pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push(item.route as any);
              }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: item.color + "22", alignItems: "center", justifyContent: "center" }}>
                <Feather name={item.icon as any} size={22} color={item.color} />
              </View>
              <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: item.color }}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Personalised class banner */}
      {student && (
        <View style={{ marginHorizontal: 16, marginTop: 20, backgroundColor: C.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: C.border, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: C.blueLight, alignItems: "center", justifyContent: "center" }}>
            <Feather name="book" size={22} color={C.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.text }}>Personalised for {className}</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, lineHeight: 17, marginTop: 2 }}>
              All doubts, notes, and plans are tailored to the {boardName} {className} syllabus.
            </Text>
          </View>
        </View>
      )}

      {/* Weak area alert */}
      {(urgentSubjects.length > 0 || weakSubjects.length > 0) && (
        <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
          <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14, letterSpacing: -0.3 }}>Needs Attention</Text>
          <View style={{ backgroundColor: C.urgentLight, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.urgent + "30", gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <Feather name="alert-triangle" size={16} color={C.urgent} />
              <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.urgent }}>Focus Areas</Text>
            </View>
            {urgentSubjects.map(s => (
              <View key={s.subject} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.urgent }} />
                <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{s.subject}</Text>
                <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.urgent }}>Urgent</Text>
              </View>
            ))}
            {weakSubjects.map(s => (
              <View key={s.subject} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.warn }} />
                <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{s.subject}</Text>
                <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.warn }}>Needs work</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Stats */}
      <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
        <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14, letterSpacing: -0.3 }}>This Week</Text>
        <View style={{ flexDirection: "row", gap: 12 }}>
          {[
            { val: String(progress?.doubtsAskedThisWeek ?? 0), label: "Doubts asked" },
            { val: `${progress?.planFollowedDays ?? 0}/${progress?.planTotalDays ?? 7}`, label: "Plan followed" },
            { val: student?.board ?? "CBSE", label: "Board" },
          ].map(item => (
            <View key={item.label} style={{ flex: 1, backgroundColor: C.surface, borderRadius: 16, padding: 16, alignItems: "center", gap: 4, borderWidth: 1, borderColor: C.borderLight }}>
              <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text }}>{item.val}</Text>
              <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center" }}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
