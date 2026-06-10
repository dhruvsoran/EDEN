import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  RefreshControl,
  Platform,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";
import { ProfileAvatar } from "@/components/ProfileAvatar";

interface CompetitivePaper {
  id: number;
  subject: string;
  board: string;
  examType: string;
  title: string;
  totalMarks: number;
  duration: number;
  difficulty: string;
  isLocked: boolean;
  questionCount: number;
  uploadedAt: string;
  isPredicted: boolean;
  predictedForYear: number | null;
}

const DIFFICULTY_COLOR: Record<string, string> = {
  easy: "#22C55E",
  moderate: "#F59E0B",
  hard: "#EF4444",
};

const JEE_SUBJECTS = ["All", "Physics", "Chemistry", "Mathematics"];
const NEET_SUBJECTS = ["All", "Physics", "Chemistry", "Biology"];

const JEE_INFO = {
  label: "JEE",
  title: "JEE Practice",
  subtitle: "Joint Entrance Examination",
  icon: "⚛️",
  color: "#7C3AED",
  bg: "#F3E8FF",
  description: "Practice with JEE Main & Advanced predicted papers. Covers Physics, Chemistry & Mathematics.",
};

const NEET_INFO = {
  label: "NEET",
  title: "NEET Practice",
  subtitle: "National Eligibility cum Entrance Test",
  icon: "🧬",
  color: "#0891B2",
  bg: "#E0F2FE",
  description: "Practice with NEET predicted papers. Covers Physics, Chemistry & Biology.",
};

export default function CompeteScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [examType, setExamType] = useState<"JEE" | "NEET">("JEE");
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [refreshing, setRefreshing] = useState(false);

  const info = examType === "JEE" ? JEE_INFO : NEET_INFO;
  const subjects = examType === "JEE" ? JEE_SUBJECTS : NEET_SUBJECTS;

  const { data: papers = [], isLoading, refetch } = useQuery<CompetitivePaper[]>({
    queryKey: ["competitive-papers", examType],
    queryFn: async () => {
      const url = `${getApiUrl()}api/eden/papers/competitive?type=${examType}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to load competitive papers");
      return res.json();
    },
  });

  const filtered = papers.filter(p => {
    if (selectedSubject !== "All" && p.subject.toLowerCase() !== selectedSubject.toLowerCase()) return false;
    return true;
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  function handleSwitchExam(type: "JEE" | "NEET") {
    setExamType(type);
    setSelectedSubject("All");
  }

  const accentColor = info.color;

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ paddingTop: topPad, paddingHorizontal: 20, paddingBottom: 12, backgroundColor: C.surface, borderBottomWidth: 0.5, borderBottomColor: C.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <View>
            <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: C.text }}>Competitive</Text>
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted }}>JEE & NEET practice papers</Text>
          </View>
          <ProfileAvatar size={36} onLight />
        </View>

        {/* JEE / NEET switcher */}
        <View style={{ flexDirection: "row", backgroundColor: C.backgroundSecondary, borderRadius: 14, padding: 4 }}>
          {(["JEE", "NEET"] as const).map(type => (
            <Pressable
              key={type}
              onPress={() => handleSwitchExam(type)}
              style={{
                flex: 1,
                paddingVertical: 9,
                borderRadius: 11,
                alignItems: "center",
                backgroundColor: examType === type ? (type === "JEE" ? "#7C3AED" : "#0891B2") : "transparent",
              }}
            >
              <Text style={{
                fontSize: 14,
                fontFamily: "Inter_700Bold",
                color: examType === type ? "#fff" : C.textMuted,
              }}>
                {type === "JEE" ? "⚛️ JEE" : "🧬 NEET"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Subject filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, borderBottomWidth: 0.5, borderBottomColor: C.border }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
      >
        {subjects.map(sub => (
          <Pressable
            key={sub}
            onPress={() => setSelectedSubject(sub)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 6,
              borderRadius: 20,
              backgroundColor: selectedSubject === sub ? accentColor : C.card,
              borderWidth: 1,
              borderColor: selectedSubject === sub ? accentColor : C.border,
            }}
          >
            <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: selectedSubject === sub ? "#fff" : C.textSecondary }}>
              {sub}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {isLoading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={accentColor} />
          <Text style={{ color: C.textMuted, fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 8 }}>Loading papers...</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: botPad + 80, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentColor} />}
          showsVerticalScrollIndicator={false}
        >
          {/* Info card */}
          <View style={{ backgroundColor: info.bg, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: accentColor + "30", marginBottom: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <Text style={{ fontSize: 28 }}>{info.icon}</Text>
              <View>
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: accentColor }}>{info.title}</Text>
                <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: accentColor + "BB" }}>{info.subtitle}</Text>
              </View>
            </View>
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: accentColor, lineHeight: 19 }}>
              {info.description}
            </Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <View style={{ backgroundColor: accentColor + "20", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: accentColor }}>{filtered.length} papers available</Text>
              </View>
              {filtered.some(p => p.isPredicted) && (
                <View style={{ backgroundColor: "#FFF7ED", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: "#FED7AA" }}>
                  <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#EA580C" }}>✦ AI Predicted</Text>
                </View>
              )}
            </View>
          </View>

          {filtered.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 48 }}>
              <Text style={{ fontSize: 48, marginBottom: 16 }}>{info.icon}</Text>
              <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 8 }}>
                No {examType} papers yet
              </Text>
              <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center", lineHeight: 21 }}>
                Admin will upload {examType} predicted papers soon.{"\n"}Check back later!
              </Text>
            </View>
          ) : (
            filtered.map(paper => {
              const diffColor = DIFFICULTY_COLOR[paper.difficulty] ?? "#6B7280";
              return (
                <Pressable
                  key={paper.id}
                  onPress={() => router.push(`/exam/${paper.id}` as any)}
                  style={({ pressed }) => ({
                    backgroundColor: C.surface,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: C.border,
                    padding: 16,
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  {/* Title row */}
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 10 }}>
                    <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: info.bg, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Text style={{ fontSize: 22 }}>
                        {paper.subject === "Physics" ? "⚡" : paper.subject === "Chemistry" ? "🧪" : paper.subject === "Mathematics" ? "📐" : paper.subject === "Biology" ? "🌿" : "📄"}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.text, lineHeight: 20 }} numberOfLines={2}>
                        {paper.title}
                      </Text>
                      <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>
                        {paper.subject}
                      </Text>
                    </View>
                    {paper.isLocked ? (
                      <View style={{ backgroundColor: "#FFFBEB", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: "#FDE68A" }}>
                        <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: "#D97706" }}>🔒 PRO</Text>
                      </View>
                    ) : (
                      <View style={{ backgroundColor: "#F0FDF4", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: "#BBF7D0" }}>
                        <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: "#16A34A" }}>FREE</Text>
                      </View>
                    )}
                  </View>

                  {/* Stats row */}
                  <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.backgroundSecondary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <Feather name="help-circle" size={11} color={C.textMuted} />
                      <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>{paper.questionCount} Qs</Text>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.backgroundSecondary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <Feather name="award" size={11} color={C.textMuted} />
                      <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>{paper.totalMarks}M</Text>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.backgroundSecondary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <Feather name="clock" size={11} color={C.textMuted} />
                      <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>{paper.duration}min</Text>
                    </View>
                    <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: diffColor + "20" }}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: diffColor, textTransform: "capitalize" }}>{paper.difficulty}</Text>
                    </View>
                    {paper.isPredicted && (
                      <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: "#FFF7ED", borderWidth: 1, borderColor: "#FED7AA" }}>
                        <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#EA580C" }}>
                          ✦ {paper.predictedForYear ?? "Predicted"}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Practice CTA */}
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: C.borderLight }}>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>
                      Each attempt is saved privately for you
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: accentColor }}>Practice</Text>
                      <Feather name="arrow-right" size={13} color={accentColor} />
                    </View>
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}
