import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

const DIFF_COLOR: Record<string, string> = { easy: "#22C55E", moderate: "#F59E0B", hard: "#EF4444" };

export default function ExamInstructionsScreen() {
  const { paperId } = useLocalSearchParams<{ paperId: string }>();
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const [starting, setStarting] = useState(false);

  const { data: paper, isLoading, error } = useQuery({
    queryKey: ["paper", paperId],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/papers/${paperId}`);
      if (!res.ok) throw new Error("Paper not found");
      return res.json();
    },
  });

  const startMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/exam-attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student?.id, paperId: parseInt(paperId) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? data.error ?? "Failed to start");
      return data;
    },
    onSuccess: (attempt) => {
      router.replace({ pathname: "/exam/attempt/[attemptId]" as any, params: { attemptId: attempt.id, paperId } });
    },
    onError: (err: any) => {
      const msg = err?.message ?? "Failed to start exam";
      if (msg.includes("Upgrade") || msg.includes("LOCKED")) {
        router.push("/upgrade");
      } else {
        if (Platform.OS === "web") {
          window.alert(msg);
        } else {
          Alert.alert("Error", msg);
        }
      }
    },
  });

  if (isLoading) return (
    <View style={{ flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={C.tint} />
    </View>
  );

  if (error || !paper) return (
    <View style={{ flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <Feather name="alert-circle" size={40} color={C.error ?? "#EF4444"} />
      <Text style={{ color: C.text, fontSize: 16, fontFamily: "Inter_600SemiBold", marginTop: 12 }}>Paper not found</Text>
      <Pressable onPress={() => router.back()} style={{ marginTop: 20, padding: 12, backgroundColor: C.tint, borderRadius: 12 }}>
        <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold" }}>Go back</Text>
      </Pressable>
    </View>
  );

  const sections = Array.isArray(paper.sections) ? paper.sections : [];
  const totalQ = sections.reduce((acc: number, s: any) => acc + (s.questions?.length ?? 0), 0);
  const diffColor = DIFF_COLOR[paper.difficulty] ?? "#F59E0B";

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ paddingTop: topPad, paddingHorizontal: 20, paddingBottom: 16, backgroundColor: C.surface, borderBottomWidth: 0.5, borderBottomColor: C.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Feather name="arrow-left" size={22} color={C.text} />
          </Pressable>
          <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text, flex: 1 }} numberOfLines={2}>{paper.title}</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: diffColor + "20" }}>
            <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: diffColor, textTransform: "capitalize" }}>{paper.difficulty}</Text>
          </View>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: C.card, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary }}>{paper.board} · Class {paper.class}</Text>
          </View>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: C.card, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary }}>{paper.subject}</Text>
          </View>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: botPad + 100 }} showsVerticalScrollIndicator={false}>
        {/* Stats */}
        <View style={{ flexDirection: "row", gap: 12, marginBottom: 24 }}>
          {[
            { icon: "clock", label: "Duration", value: `${paper.duration} min` },
            { icon: "bar-chart-2", label: "Total Marks", value: `${paper.totalMarks}` },
            { icon: "list", label: "Questions", value: `${totalQ}` },
          ].map((s, i) => (
            <View key={i} style={{ flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 14, alignItems: "center", borderWidth: 1, borderColor: C.border }}>
              <Feather name={s.icon as any} size={20} color={C.tint} />
              <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text, marginTop: 6 }}>{s.value}</Text>
              <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Instructions */}
        <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: C.border, marginBottom: 20 }}>
          <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14 }}>Instructions</Text>
          {[
            "Read each question carefully before answering.",
            "For MCQ questions, select the most appropriate option.",
            "Once you submit, you cannot change your answers.",
            "Your performance will add to your Eden Score.",
            "After submitting, you can view detailed solutions.",
            `Time limit: ${paper.duration} minutes. Manage your time wisely.`,
          ].map((inst, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 10, marginBottom: 10, alignItems: "flex-start" }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.tint + "20", alignItems: "center", justifyContent: "center", marginTop: 1 }}>
                <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: C.tint }}>{i + 1}</Text>
              </View>
              <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, flex: 1, lineHeight: 20 }}>{inst}</Text>
            </View>
          ))}
        </View>

        {/* Sections overview */}
        {sections.length > 0 && (
          <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14 }}>Paper Sections</Text>
            {sections.map((s: any, i: number) => (
              <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8, borderBottomWidth: i < sections.length - 1 ? 0.5 : 0, borderBottomColor: C.border }}>
                <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{s.name ?? `Section ${i + 1}`}</Text>
                <View style={{ flexDirection: "row", gap: 16 }}>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted }}>{s.questions?.length ?? 0} Qs</Text>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted }}>{s.totalMarks ?? "?"} marks</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Start Button */}
      <View style={{ padding: 20, paddingBottom: botPad + 20, backgroundColor: C.surface, borderTopWidth: 0.5, borderTopColor: C.border }}>
        {paper.isLocked && student?.plan !== "paid" ? (
          <Pressable
            onPress={() => router.push("/upgrade")}
            style={{ backgroundColor: "#F59E0B", borderRadius: 16, paddingVertical: 16, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
          >
            <Feather name="lock" size={18} color="#fff" />
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" }}>Upgrade to Access — ₹10/month</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => startMutation.mutate()}
            disabled={startMutation.isPending}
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
            {startMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" }}>Start Exam</Text>
                <Feather name="arrow-right" size={18} color="#fff" />
              </>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}
