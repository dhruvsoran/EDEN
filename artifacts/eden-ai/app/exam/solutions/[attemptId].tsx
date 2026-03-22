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

export default function SolutionsScreen() {
  const { attemptId, paperId } = useLocalSearchParams<{ attemptId: string; paperId: string }>();
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data, isLoading, error } = useQuery({
    queryKey: ["solutions", paperId, student?.id],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/papers/${paperId}/solutions?studentId=${student?.id}`);
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Failed to load solutions");
      }
      return res.json();
    },
    enabled: !!student?.id && !!paperId,
  });

  const { data: paper } = useQuery({
    queryKey: ["paper", paperId],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/papers/${paperId}`);
      return res.json();
    },
  });

  if (isLoading) return (
    <View style={{ flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={C.tint} />
    </View>
  );

  if (error) return (
    <View style={{ flex: 1, backgroundColor: C.background, padding: 24, paddingTop: topPad + 60, alignItems: "center" }}>
      <Feather name="lock" size={48} color={C.textMuted} />
      <Text style={{ fontSize: 18, fontFamily: "Inter_600SemiBold", color: C.text, marginTop: 16, textAlign: "center" }}>
        {(error as Error).message}
      </Text>
      <Pressable onPress={() => router.back()} style={{ marginTop: 24, padding: 14, backgroundColor: C.tint, borderRadius: 12 }}>
        <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold" }}>Go back</Text>
      </Pressable>
    </View>
  );

  const solutions: any[] = Array.isArray(data?.solutions) ? data.solutions : [];
  const sections: any[] = Array.isArray(paper?.sections) ? paper.sections : [];
  const solutionMap: Record<string | number, any> = {};
  for (const s of solutions) solutionMap[s.qNo] = s;

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ paddingTop: topPad, paddingHorizontal: 20, paddingBottom: 14, backgroundColor: C.surface, borderBottomWidth: 0.5, borderBottomColor: C.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Feather name="arrow-left" size={22} color={C.text} />
          </Pressable>
          <View>
            <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text }}>Solutions</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{paper?.title}</Text>
          </View>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: botPad + 30 }} showsVerticalScrollIndicator={false}>
        {solutions.length === 0 ? (
          <View style={{ alignItems: "center", paddingTop: 60 }}>
            <Feather name="file-text" size={48} color={C.border} />
            <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.textMuted, marginTop: 16 }}>No solutions uploaded yet</Text>
            <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 6, textAlign: "center" }}>
              Solutions for this paper haven't been added yet. Check back later.
            </Text>
          </View>
        ) : (
          sections.map((section: any, si: number) => (
            <View key={si} style={{ marginBottom: 24 }}>
              <View style={{ backgroundColor: C.tint + "15", borderRadius: 10, padding: 12, marginBottom: 12, borderLeftWidth: 3, borderLeftColor: C.tint }}>
                <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.tint }}>{section.name}</Text>
              </View>
              {(section.questions ?? []).map((q: any, qi: number) => {
                const sol = solutionMap[q.qNo];
                return (
                  <View key={qi} style={{ backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border }}>
                    <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
                      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.tint + "20", alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: C.tint }}>{q.qNo ?? qi + 1}</Text>
                      </View>
                      <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, flex: 1, lineHeight: 20 }}>{q.question}</Text>
                    </View>

                    {sol ? (
                      <View style={{ gap: 10 }}>
                        {sol.correctAnswer && (
                          <View style={{ backgroundColor: "#22C55E15", borderRadius: 8, padding: 10, borderWidth: 1, borderColor: "#22C55E30" }}>
                            <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#22C55E", marginBottom: 2 }}>Correct Answer</Text>
                            <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{sol.correctAnswer}</Text>
                          </View>
                        )}
                        {sol.solution && (
                          <View>
                            <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.textMuted, marginBottom: 4 }}>Solution</Text>
                            <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 22 }}>{sol.solution}</Text>
                          </View>
                        )}
                        {Array.isArray(sol.keyPoints) && sol.keyPoints.length > 0 && (
                          <View>
                            <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.textMuted, marginBottom: 6 }}>Key Points</Text>
                            {sol.keyPoints.map((kp: string, ki: number) => (
                              <View key={ki} style={{ flexDirection: "row", gap: 8, marginBottom: 4 }}>
                                <Text style={{ color: C.tint, fontSize: 14 }}>•</Text>
                                <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, flex: 1 }}>{kp}</Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    ) : (
                      <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted }}>Solution not available for this question.</Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}
