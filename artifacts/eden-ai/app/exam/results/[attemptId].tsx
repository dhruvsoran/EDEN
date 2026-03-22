import React from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

function getGrade(pct: number) {
  if (pct >= 90) return { label: "Excellent!", color: "#22C55E", icon: "award" };
  if (pct >= 75) return { label: "Very Good!", color: "#10B981", icon: "star" };
  if (pct >= 60) return { label: "Good", color: "#3B82F6", icon: "thumbs-up" };
  if (pct >= 40) return { label: "Average", color: "#F59E0B", icon: "trending-up" };
  return { label: "Needs Work", color: "#EF4444", icon: "refresh-cw" };
}

export default function ExamResultsScreen() {
  const { attemptId, paperId } = useLocalSearchParams<{ attemptId: string; paperId: string }>();
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: attempt, isLoading: loadingAttempt } = useQuery({
    queryKey: ["attempt", attemptId],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/exam-attempts?studentId=${student?.id}&paperId=${paperId}`);
      if (!res.ok) throw new Error("Failed to load");
      const attempts = await res.json();
      return attempts.find((a: any) => a.id === parseInt(attemptId));
    },
    enabled: !!student?.id,
  });

  const { data: paper, isLoading: loadingPaper } = useQuery({
    queryKey: ["paper", paperId],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/papers/${paperId}`);
      return res.json();
    },
  });

  if (loadingAttempt || loadingPaper) return (
    <View style={{ flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={C.tint} />
      <Text style={{ color: C.textMuted, fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 8 }}>Loading results...</Text>
    </View>
  );

  if (!attempt || !paper) return null;

  const score = attempt.score ?? 0;
  const total = attempt.totalMarks ?? paper?.totalMarks ?? 100;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const grade = getGrade(pct);
  const timeTaken = attempt.timeTakenSeconds ?? 0;
  const mins = Math.floor(timeTaken / 60);
  const secs = timeTaken % 60;

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ paddingTop: topPad, paddingHorizontal: 20, paddingBottom: 14, backgroundColor: C.surface, borderBottomWidth: 0.5, borderBottomColor: C.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable onPress={() => router.push("/(tabs)/papers")} hitSlop={12}>
            <Feather name="x" size={22} color={C.text} />
          </Pressable>
          <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text }}>Results</Text>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: botPad + 100 }} showsVerticalScrollIndicator={false}>
        {/* Score card */}
        <View style={{ backgroundColor: grade.color + "12", borderRadius: 24, padding: 28, alignItems: "center", marginBottom: 20, borderWidth: 1.5, borderColor: grade.color + "30" }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: grade.color + "20", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
            <Feather name={grade.icon as any} size={36} color={grade.color} />
          </View>
          <Text style={{ fontSize: 44, fontFamily: "Inter_700Bold", color: grade.color }}>{pct}%</Text>
          <Text style={{ fontSize: 20, fontFamily: "Inter_500Medium", color: C.text, marginTop: 4 }}>
            {score} / {total}
          </Text>
          <View style={{ backgroundColor: grade.color + "20", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6, marginTop: 10 }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: grade.color }}>{grade.label}</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
          <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 14, alignItems: "center", borderWidth: 1, borderColor: C.border }}>
            <Feather name="clock" size={20} color={C.tint} />
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, marginTop: 6 }}>
              {mins > 0 ? `${mins}m ${secs}s` : `${secs}s`}
            </Text>
            <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>Time taken</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 14, alignItems: "center", borderWidth: 1, borderColor: C.border }}>
            <Feather name="zap" size={20} color="#F59E0B" />
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, marginTop: 6 }}>+{pct >= 75 ? 10 : pct >= 50 ? 8 : 5}</Text>
            <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>Eden Score</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 14, alignItems: "center", borderWidth: 1, borderColor: C.border }}>
            <Feather name="file-text" size={20} color={C.textSecondary} />
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, marginTop: 6 }} numberOfLines={1}>{paper.subject}</Text>
            <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>Subject</Text>
          </View>
        </View>

        {/* Performance message */}
        <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.border, marginBottom: 20 }}>
          <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 8 }}>Performance Analysis</Text>
          <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 22 }}>
            {pct >= 90
              ? `Outstanding performance! You scored ${pct}% which puts you in the top tier. Keep up this excellent work!`
              : pct >= 75
              ? `Great job! You scored ${pct}%. Focus on the remaining ${100 - pct}% gap by reviewing topics where you made mistakes.`
              : pct >= 60
              ? `Good effort! You scored ${pct}%. Review the solutions carefully to understand where you lost marks.`
              : pct >= 40
              ? `You scored ${pct}%. There's room for improvement. Study the solutions to understand concepts better and try again.`
              : `You scored ${pct}%. Don't be discouraged — this shows you the areas that need more attention. Review the solutions and practice more.`
            }
          </Text>
        </View>

        {/* Action buttons */}
        <View style={{ gap: 12 }}>
          <Pressable
            onPress={() => router.push({ pathname: "/exam/solutions/[attemptId]" as any, params: { attemptId, paperId } })}
            style={({ pressed }) => ({
              backgroundColor: pressed ? C.tint + "cc" : C.tint,
              borderRadius: 16,
              paddingVertical: 16,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 8,
            })}
          >
            <Feather name="book-open" size={18} color="#fff" />
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" }}>View Solutions</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(tabs)/strategy")}
            style={({ pressed }) => ({
              backgroundColor: pressed ? C.card + "cc" : C.card,
              borderRadius: 16,
              paddingVertical: 16,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              gap: 8,
              borderWidth: 1,
              borderColor: C.border,
            })}
          >
            <Feather name="compass" size={18} color={C.tint} />
            <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.tint }}>Create Study Plan</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(tabs)/papers")}
            style={{ paddingVertical: 12, alignItems: "center" }}
          >
            <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.textMuted }}>Back to Papers</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
