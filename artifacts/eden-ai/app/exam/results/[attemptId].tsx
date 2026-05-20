import React, { useState } from "react";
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
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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

function AccuracyBar({ value, color }: { value: number; color: string }) {
  const C = useColors();
  return (
    <View style={{ height: 6, backgroundColor: C.border, borderRadius: 3, overflow: "hidden", flex: 1 }}>
      <View style={{ height: "100%", width: `${value}%`, backgroundColor: color, borderRadius: 3 }} />
    </View>
  );
}

export default function ExamResultsScreen() {
  const { attemptId, paperId } = useLocalSearchParams<{ attemptId: string; paperId: string }>();
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const qc = useQueryClient();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const [addedToPlan, setAddedToPlan] = useState(false);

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

  const { data: analytics, isLoading: loadingAnalytics } = useQuery({
    queryKey: ["analytics", attemptId],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/exam-attempts/${attemptId}/analytics`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!attemptId,
  });

  const addToplanMutation = useMutation({
    mutationFn: async (weakTopics: any[]) => {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student?.id}/study-plan/add-weak-topics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weakTopics, subject: paper?.subject }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Failed to add topics");
      }
      return res.json();
    },
    onSuccess: () => {
      setAddedToPlan(true);
      qc.invalidateQueries({ queryKey: ["study-plan"] });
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

  const sectionEntries = analytics?.sectionBreakdown
    ? Object.entries(analytics.sectionBreakdown as Record<string, any>)
    : [];
  const weakTopics: any[] = analytics?.weakTopics ?? [];
  const strongTopics: any[] = analytics?.strongTopics ?? [];

  function accuracyColor(acc: number) {
    if (acc >= 75) return "#22C55E";
    if (acc >= 50) return "#F59E0B";
    return "#EF4444";
  }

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

        {/* Stats row */}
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

        {/* Section Breakdown */}
        {loadingAnalytics ? (
          <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: C.border, marginBottom: 20, alignItems: "center" }}>
            <ActivityIndicator size="small" color={C.tint} />
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 8 }}>Computing analytics...</Text>
          </View>
        ) : sectionEntries.length > 0 && (
          <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: C.border, marginBottom: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <Feather name="bar-chart-2" size={16} color={C.tint} />
              <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>Section Breakdown</Text>
            </View>
            {sectionEntries.map(([name, sec]: [string, any], i) => (
              <View key={i} style={{ marginBottom: i < sectionEntries.length - 1 ? 14 : 0 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.text, flex: 1 }} numberOfLines={1}>{name}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: accuracyColor(sec.accuracy) }}>{sec.accuracy}%</Text>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted }}>{sec.correct}/{sec.total} Q</Text>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted }}>{sec.scored}/{sec.maxMarks}M</Text>
                  </View>
                </View>
                <AccuracyBar value={sec.accuracy} color={accuracyColor(sec.accuracy)} />
              </View>
            ))}
          </View>
        )}

        {/* Weak Topics */}
        {!loadingAnalytics && weakTopics.length > 0 && (
          <View style={{ backgroundColor: "#EF444410", borderRadius: 16, padding: 18, borderWidth: 1, borderColor: "#EF444430", marginBottom: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Feather name="alert-triangle" size={16} color="#EF4444" />
                <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>Weak Topics</Text>
              </View>
              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{weakTopics.length} found</Text>
            </View>
            {weakTopics.map((t, i) => (
              <View key={i} style={{ marginBottom: i < weakTopics.length - 1 ? 12 : 0 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accuracyColor(t.accuracy) }} />
                    <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.text, flex: 1 }} numberOfLines={1}>{t.topic}</Text>
                  </View>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: accuracyColor(t.accuracy), marginLeft: 8 }}>{t.accuracy}%</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <AccuracyBar value={t.accuracy} color={accuracyColor(t.accuracy)} />
                  <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted }}>{t.correct}/{t.total}</Text>
                </View>
              </View>
            ))}

            <Pressable
              onPress={() => {
                if (addedToPlan || addToplanMutation.isPending) return;
                addToplanMutation.mutate(weakTopics);
              }}
              style={({ pressed }) => ({
                marginTop: 16,
                backgroundColor: addedToPlan ? "#22C55E" : pressed ? "#EF4444cc" : "#EF4444",
                borderRadius: 12,
                paddingVertical: 13,
                alignItems: "center",
                flexDirection: "row",
                justifyContent: "center",
                gap: 8,
                opacity: addToplanMutation.isPending ? 0.7 : 1,
              })}
            >
              {addToplanMutation.isPending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Feather name={addedToPlan ? "check" : "calendar"} size={16} color="#fff" />
              )}
              <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" }}>
                {addedToPlan ? "Added to Study Plan!" : addToplanMutation.isPending ? "Adding..." : "Add Weak Topics to Plan"}
              </Text>
            </Pressable>

            {addToplanMutation.isError && (
              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "#EF4444", marginTop: 8, textAlign: "center" }}>
                {(addToplanMutation.error as Error)?.message}
              </Text>
            )}
          </View>
        )}

        {/* Strong Topics */}
        {!loadingAnalytics && strongTopics.length > 0 && (
          <View style={{ backgroundColor: "#22C55E10", borderRadius: 16, padding: 18, borderWidth: 1, borderColor: "#22C55E30", marginBottom: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <Feather name="check-circle" size={16} color="#22C55E" />
              <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>Strong Topics</Text>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {strongTopics.map((t, i) => (
                <View key={i} style={{ backgroundColor: "#22C55E20", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: "#22C55E" }}>{t.topic}</Text>
                  <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: "#22C55E" }}>{t.accuracy}%</Text>
                </View>
              ))}
            </View>
          </View>
        )}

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
            onPress={() => router.push("/(tabs)/planner")}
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
            <Feather name="calendar" size={18} color={C.tint} />
            <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.tint }}>View Study Plan</Text>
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
