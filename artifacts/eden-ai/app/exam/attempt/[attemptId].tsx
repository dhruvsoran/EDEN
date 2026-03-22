import React, { useState, useEffect, useRef, useCallback } from "react";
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

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function ExamAttemptScreen() {
  const { attemptId, paperId } = useLocalSearchParams<{ attemptId: string; paperId: string }>();
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentSection, setCurrentSection] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const startTimeRef = useRef(Date.now());

  const { data: paper, isLoading } = useQuery({
    queryKey: ["paper", paperId],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/papers/${paperId}`);
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
  });

  // Initialize timer when paper loads
  useEffect(() => {
    if (paper?.duration && timeLeft === null) {
      setTimeLeft(paper.duration * 60);
    }
  }, [paper]);

  // Countdown timer
  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft !== null && timeLeft > 0]);

  const handleSubmit = useCallback(async (isAutoSubmit = false) => {
    if (submitting) return;
    if (!isAutoSubmit) {
      const confirmed = Platform.OS === "web"
        ? window.confirm("Submit exam? You cannot change answers after submitting.")
        : await new Promise(r => Alert.alert("Submit Exam", "Are you sure?", [{ text: "Cancel", onPress: () => r(false) }, { text: "Submit", style: "destructive", onPress: () => r(true) }]));
      if (!confirmed) return;
    }

    setSubmitting(true);
    try {
      const timeTaken = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const res = await fetch(`${getApiUrl()}api/eden/exam-attempts/${attemptId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, timeTakenSeconds: timeTaken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to submit");
      router.replace({ pathname: "/exam/results/[attemptId]" as any, params: { attemptId, paperId } });
    } catch (err: any) {
      setSubmitting(false);
      if (Platform.OS === "web") window.alert(err.message);
      else Alert.alert("Error", err.message);
    }
  }, [answers, attemptId, submitting]);

  if (isLoading) return (
    <View style={{ flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={C.tint} />
    </View>
  );

  if (!paper) return null;

  const sections: any[] = Array.isArray(paper.sections) ? paper.sections : [];
  const section = sections[currentSection];
  const questions: any[] = section?.questions ?? [];
  const answeredInSection = questions.filter(q => answers[q.qNo] !== undefined).length;
  const totalAnswered = Object.keys(answers).length;
  const totalQ = sections.reduce((acc: number, s: any) => acc + (s.questions?.length ?? 0), 0);

  const timerColor = timeLeft !== null && timeLeft < 300 ? "#EF4444" : C.tint;

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ paddingTop: topPad, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: C.surface, borderBottomWidth: 0.5, borderBottomColor: C.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, flex: 1 }} numberOfLines={1}>{paper.title}</Text>
          {timeLeft !== null && (
            <View style={{ backgroundColor: timerColor + "15", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Feather name="clock" size={14} color={timerColor} />
              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: timerColor }}>{formatTime(timeLeft)}</Text>
            </View>
          )}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{totalAnswered}/{totalQ} answered</Text>
          {/* Progress bar */}
          <View style={{ flex: 1, height: 4, backgroundColor: C.border, borderRadius: 2, marginHorizontal: 12 }}>
            <View style={{ width: `${totalQ > 0 ? (totalAnswered / totalQ) * 100 : 0}%`, height: 4, backgroundColor: C.tint, borderRadius: 2 }} />
          </View>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{paper.totalMarks} marks</Text>
        </View>
      </View>

      {/* Section tabs */}
      {sections.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, borderBottomWidth: 0.5, borderBottomColor: C.border }} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
          {sections.map((s: any, i: number) => {
            const qs = s.questions ?? [];
            const ans = qs.filter((q: any) => answers[q.qNo] !== undefined).length;
            return (
              <Pressable
                key={i}
                onPress={() => setCurrentSection(i)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 6,
                  borderRadius: 20,
                  backgroundColor: i === currentSection ? C.tint : C.card,
                  borderWidth: 1,
                  borderColor: i === currentSection ? C.tint : C.border,
                }}
              >
                <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: i === currentSection ? "#fff" : C.textSecondary }}>
                  {s.name ?? `Section ${i + 1}`} ({ans}/{qs.length})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Questions */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: botPad + 90, gap: 20 }} showsVerticalScrollIndicator={false}>
        {section && (
          <View style={{ backgroundColor: C.tint + "10", borderRadius: 10, padding: 12, borderLeftWidth: 3, borderLeftColor: C.tint }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.tint }}>{section.name}</Text>
            {section.description && <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>{section.description}</Text>}
          </View>
        )}

        {questions.map((q: any, qi: number) => (
          <View key={qi} style={{ backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: answers[q.qNo] ? C.tint + "60" : C.border }}>
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: answers[q.qNo] ? C.tint : C.border, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: answers[q.qNo] ? "#fff" : C.textSecondary }}>{q.qNo ?? qi + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, lineHeight: 20 }}>{q.question}</Text>
                {q.marks && <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 4 }}>[{q.marks} mark{q.marks !== 1 ? "s" : ""}]</Text>}
              </View>
            </View>

            {q.type === "mcq" && q.options && (
              <View style={{ gap: 8 }}>
                {(q.options as string[]).map((opt: string, oi: number) => {
                  const optLabel = opt.match(/^\([a-dA-D]\)/)?.[0] ?? `(${String.fromCharCode(97 + oi)})`;
                  const isSelected = answers[q.qNo] === optLabel || answers[q.qNo] === opt;
                  return (
                    <Pressable
                      key={oi}
                      onPress={() => setAnswers(prev => ({ ...prev, [q.qNo]: optLabel }))}
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        padding: 12,
                        borderRadius: 10,
                        borderWidth: 1.5,
                        borderColor: isSelected ? C.tint : C.border,
                        backgroundColor: isSelected ? C.tint + "12" : pressed ? C.border + "30" : "transparent",
                      })}
                    >
                      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: isSelected ? C.tint : C.border, backgroundColor: isSelected ? C.tint : "transparent", alignItems: "center", justifyContent: "center" }}>
                        {isSelected && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" }} />}
                      </View>
                      <Text style={{ fontSize: 14, fontFamily: isSelected ? "Inter_500Medium" : "Inter_400Regular", color: isSelected ? C.tint : C.text, flex: 1 }}>{opt}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {(q.type === "short" || q.type === "long" || q.type === "fillblank") && (
              <View style={{ backgroundColor: C.background, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: C.border }}>
                <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted }}>
                  {q.type === "fillblank" ? "Fill in the blank" : q.type === "short" ? "Short answer question" : "Long answer question"} — mark attempt in exam hall
                </Text>
                <Pressable
                  onPress={() => setAnswers(prev => {
                    const updated = { ...prev };
                    if (updated[q.qNo]) delete updated[q.qNo];
                    else updated[q.qNo] = "attempted";
                    return updated;
                  })}
                  style={{ marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: answers[q.qNo] ? C.tint : C.border, backgroundColor: answers[q.qNo] ? C.tint : "transparent", alignItems: "center", justifyContent: "center" }}>
                    {answers[q.qNo] && <Feather name="check" size={12} color="#fff" />}
                  </View>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.textSecondary }}>Mark as attempted</Text>
                </Pressable>
              </View>
            )}
          </View>
        ))}
      </ScrollView>

      {/* Footer */}
      <View style={{ flexDirection: "row", gap: 10, padding: 16, paddingBottom: botPad + 16, backgroundColor: C.surface, borderTopWidth: 0.5, borderTopColor: C.border }}>
        {currentSection > 0 && (
          <Pressable onPress={() => setCurrentSection(s => s - 1)} style={{ flex: 1, borderRadius: 14, paddingVertical: 14, alignItems: "center", borderWidth: 1.5, borderColor: C.border }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.textSecondary }}>← Previous</Text>
          </Pressable>
        )}
        {currentSection < sections.length - 1 ? (
          <Pressable onPress={() => setCurrentSection(s => s + 1)} style={{ flex: 2, backgroundColor: C.tint, borderRadius: 14, paddingVertical: 14, alignItems: "center" }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Next Section →</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => handleSubmit(false)}
            disabled={submitting}
            style={{ flex: 2, backgroundColor: "#10B981", borderRadius: 14, paddingVertical: 14, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 8 }}
          >
            {submitting ? <ActivityIndicator color="#fff" /> : (
              <>
                <Feather name="check-circle" size={18} color="#fff" />
                <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: "#fff" }}>Submit Exam</Text>
              </>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}
