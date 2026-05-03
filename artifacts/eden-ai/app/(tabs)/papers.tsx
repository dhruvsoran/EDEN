import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  RefreshControl,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SpringButton } from "@/components/SpringButton";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

interface Paper {
  id: number;
  class: string;
  subject: string;
  board: string;
  title: string;
  description?: string;
  totalMarks: number;
  duration: number;
  difficulty: string;
  isLocked: boolean;
  questionCount: number;
  uploadedAt: string;
  isPredicted?: boolean;
  examType?: string;
  predictedForYear?: number;
}

const SUBJECTS = ["All", "Mathematics", "Physics", "Chemistry", "Biology", "English", "History", "Geography", "Economics", "Accountancy", "Business Studies", "Computer Science"];
const EXAM_FILTERS = ["All", "Board", "JEE", "NEET"];

const DIFFICULTY_COLOR: Record<string, string> = {
  easy: "#22C55E",
  moderate: "#F59E0B",
  hard: "#EF4444",
};

export default function PapersScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [selectedExamFilter, setSelectedExamFilter] = useState("All");
  const [refreshing, setRefreshing] = useState(false);

  const { data: papers = [], isLoading, refetch } = useQuery<Paper[]>({
    queryKey: ["papers", student?.class],
    queryFn: async () => {
      const url = `${getApiUrl()}api/eden/papers${student?.class ? `?class=${student.class}` : ""}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to load papers");
      return res.json();
    },
    enabled: !!student,
  });

  const filtered = papers.filter(p => {
    if (selectedSubject !== "All" && p.subject.toLowerCase() !== selectedSubject.toLowerCase()) return false;
    if (searchQuery && !p.title.toLowerCase().includes(searchQuery.toLowerCase()) && !p.subject.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (selectedExamFilter === "Board") {
      if (!p.examType?.startsWith("CBSE") && !p.isPredicted) return p.board === "CBSE" || p.board === "ICSE" || p.board === "State Board";
      if (p.isPredicted) return p.examType?.startsWith("CBSE");
    }
    if (selectedExamFilter === "JEE") {
      if (!p.isPredicted) return false;
      return p.examType?.startsWith("JEE");
    }
    if (selectedExamFilter === "NEET") {
      if (!p.isPredicted) return false;
      return p.examType === "NEET";
    }
    return true;
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ paddingTop: topPad, paddingHorizontal: 20, paddingBottom: 12, backgroundColor: C.surface, borderBottomWidth: 0.5, borderBottomColor: C.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <View>
            <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: C.text }}>Exam Papers</Text>
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted }}>
              Class {student?.class} · {student?.board}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ backgroundColor: C.tint + "15", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.tint }}>{papers.length} papers</Text>
            </View>
            <ProfileAvatar size={36} onLight />
          </View>
        </View>

        {/* Search bar */}
        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: C.border }}>
          <Feather name="search" size={16} color={C.textMuted} />
          <TextInput
            style={{ flex: 1, paddingVertical: 9, paddingHorizontal: 8, fontSize: 14, fontFamily: "Inter_400Regular", color: C.text }}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search papers..."
            placeholderTextColor={C.textMuted}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")}>
              <Feather name="x" size={16} color={C.textMuted} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Exam type filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, borderBottomWidth: 0.5, borderBottomColor: C.border }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}
      >
        {EXAM_FILTERS.map(f => (
          <Pressable
            key={f}
            onPress={() => setSelectedExamFilter(f)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 6,
              borderRadius: 20,
              backgroundColor: selectedExamFilter === f ? "#7C3AED" : C.card,
              borderWidth: 1,
              borderColor: selectedExamFilter === f ? "#7C3AED" : C.border,
            }}
          >
            <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: selectedExamFilter === f ? "#fff" : C.textSecondary }}>
              {f === "All" ? "All Exams" : f}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Subject filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, borderBottomWidth: 0.5, borderBottomColor: C.border }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
      >
        {SUBJECTS.map(sub => (
          <Pressable
            key={sub}
            onPress={() => setSelectedSubject(sub)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 6,
              borderRadius: 20,
              backgroundColor: selectedSubject === sub ? C.tint : C.card,
              borderWidth: 1,
              borderColor: selectedSubject === sub ? C.tint : C.border,
            }}
          >
            <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: selectedSubject === sub ? "#fff" : C.textSecondary }}>
              {sub}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Papers list */}
      {isLoading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={C.tint} />
          <Text style={{ color: C.textMuted, fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 8 }}>Loading papers...</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: botPad + 80, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.tint} />}
          showsVerticalScrollIndicator={false}
        >
          {filtered.length === 0 ? (
            <View style={{ alignItems: "center", paddingTop: 60 }}>
              <Feather name="file-text" size={48} color={C.border} />
              <Text style={{ fontSize: 18, fontFamily: "Inter_600SemiBold", color: C.textMuted, marginTop: 16 }}>No papers found</Text>
              <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 6, textAlign: "center" }}>
                {papers.length === 0 ? "Papers uploaded by your admin will appear here." : "Try a different subject or search term."}
              </Text>
            </View>
          ) : (
            filtered.map(paper => (
              <PaperCard key={paper.id} paper={paper} C={C} studentPlan={student?.plan ?? "free"} />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

function PaperCard({ paper, C, studentPlan }: { paper: Paper; C: any; studentPlan: string }) {
  const isAccessible = !paper.isLocked || studentPlan === "paid";
  const diffColor = DIFFICULTY_COLOR[paper.difficulty] ?? "#F59E0B";

  return (
    <SpringButton
      scaleDown={0.97}
      onPress={() => router.push({ pathname: "/exam/[paperId]" as any, params: { paperId: paper.id } })}
      style={{
        backgroundColor: C.card,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: paper.isPredicted ? "#EAB30830" : paper.isLocked && !isAccessible ? "#F59E0B30" : C.border,
      }}
    >
      {/* Predicted badge */}
      {paper.isPredicted && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#EAB30820", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, borderWidth: 1, borderColor: "#EAB30840" }}>
            <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: "#B45309" }}>✦ Predicted</Text>
            {paper.examType && (
              <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "#B45309" }}>· {paper.examType}</Text>
            )}
            {paper.predictedForYear && (
              <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "#B45309" }}>{paper.predictedForYear}</Text>
            )}
          </View>
        </View>
      )}

      {/* Top row */}
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10 }}>
        <View style={{ flex: 1, marginRight: 12 }}>
          <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text, lineHeight: 20 }}>{paper.title}</Text>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 3 }}>
            {paper.subject} · {paper.board}
          </Text>
        </View>
        {paper.isLocked && !isAccessible ? (
          <View style={{ backgroundColor: "#F59E0B20", borderRadius: 8, padding: 8 }}>
            <Feather name="lock" size={18} color="#F59E0B" />
          </View>
        ) : (
          <View style={{ backgroundColor: paper.isPredicted ? "#EAB30815" : C.tint + "15", borderRadius: 8, padding: 8 }}>
            <Feather name={paper.isPredicted ? "star" : "file-text"} size={18} color={paper.isPredicted ? "#B45309" : C.tint} />
          </View>
        )}
      </View>

      {/* Stats row */}
      <View style={{ flexDirection: "row", gap: 16, marginBottom: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Feather name="clock" size={13} color={C.textMuted} />
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{paper.duration} min</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Feather name="bar-chart-2" size={13} color={C.textMuted} />
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{paper.totalMarks} marks</Text>
        </View>
        {paper.questionCount > 0 && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Feather name="list" size={13} color={C.textMuted} />
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{paper.questionCount} Qs</Text>
          </View>
        )}
      </View>

      {/* Bottom row */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: diffColor + "20" }}>
            <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: diffColor, textTransform: "capitalize" }}>
              {paper.difficulty}
            </Text>
          </View>
          {paper.isLocked && !isAccessible && (
            <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: "#F59E0B20" }}>
              <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#F59E0B" }}>Pro only</Text>
            </View>
          )}
        </View>

        <View style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          backgroundColor: isAccessible ? C.tint : "#F59E0B",
          paddingHorizontal: 14,
          paddingVertical: 7,
          borderRadius: 20,
        }}>
          <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#fff" }}>
            {isAccessible ? "Start" : "Upgrade"}
          </Text>
          <Feather name={isAccessible ? "arrow-right" : "lock"} size={13} color="#fff" />
        </View>
      </View>
    </SpringButton>
  );
}
