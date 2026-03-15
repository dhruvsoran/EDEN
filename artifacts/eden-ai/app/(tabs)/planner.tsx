import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

type PlanDay = {
  date: string;
  subject: string;
  topic: string;
  durationMinutes: number;
  completed: boolean;
};

type StudyPlan = {
  id: number;
  studentId: number;
  days: PlanDay[];
  examDate?: string;
  targetSubject?: string;
  createdAt: string;
};

const SUBJECTS = ["Maths", "Science", "English", "Hindi", "Social Science"];
const HOURS = ["1", "1.5", "2", "2.5", "3"];

function defaultExamDate() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split("T")[0];
}

export default function PlannerScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = useColors();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [examDate, setExamDate] = useState(defaultExamDate());
  const [targetSubject, setTargetSubject] = useState("Maths");
  const [dailyHours, setDailyHours] = useState("2");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPlan();
  }, [student]);

  async function fetchPlan() {
    if (!student) return;
    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan`);
      if (res.ok) setPlan(await res.json());
    } catch (e) {
      console.error("Fetch plan error:", e);
    }
    setLoading(false);
  }

  async function generatePlan() {
    setError("");
    if (!student) {
      setError("You need to be logged in.");
      return;
    }
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!examDate.trim() || !dateRegex.test(examDate.trim())) {
      setError("Please enter a valid exam date in YYYY-MM-DD format (e.g. 2026-05-15).");
      return;
    }
    setGenerating(true);
    try {
      const body = { examDate: examDate.trim(), targetSubject, dailyHours: parseFloat(dailyHours) || 2 };
      console.log("Generating plan:", body, getApiUrl());
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const p = await res.json();
        setPlan(p);
        setShowCreate(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.error || `Server error (${res.status}).`);
      }
    } catch (e: any) {
      console.error("Generate plan error:", e);
      setError("Network error — couldn't reach the server. Please try again.");
    }
    setGenerating(false);
  }

  async function toggleDay(index: number, completed: boolean) {
    if (!student || !plan) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlan(prev => prev ? { ...prev, days: prev.days.map((d, i) => i === index ? { ...d, completed } : d) } : prev);
    try {
      await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan/days/${index}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      });
    } catch {}
  }

  const today = new Date().toISOString().split("T")[0];
  const completedCount = plan?.days.filter(d => d.completed).length ?? 0;
  const totalCount = plan?.days.length ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ paddingTop: topPad + 12, paddingHorizontal: 20, paddingBottom: 14, backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 }}>Study Planner</Text>
        <Pressable
          onPress={() => { setShowCreate(!showCreate); setError(""); }}
          style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.tint + "30" }}
        >
          <Feather name={showCreate ? "x" : "plus"} size={18} color={C.tint} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {/* Create form */}
        {showCreate && (
          <View style={[styles.card, { margin: 16, backgroundColor: C.surface, borderColor: C.border }]}>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 18 }}>Create Study Plan</Text>

            {/* Exam date */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Exam Date</Text>
              <TextInput
                style={[styles.input, { backgroundColor: C.backgroundSecondary, borderColor: C.border, color: C.text }]}
                value={examDate}
                onChangeText={setExamDate}
                placeholder="YYYY-MM-DD  (e.g. 2026-05-15)"
                placeholderTextColor={C.textMuted}
                keyboardType="numbers-and-punctuation"
              />
              <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: -2 }}>
                Format: YYYY-MM-DD · Set a date at least a few days away
              </Text>
            </View>

            {/* Subject */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Focus Subject</Text>
              <View style={styles.chipRow}>
                {SUBJECTS.map(s => (
                  <Pressable
                    key={s}
                    style={[styles.chip, { backgroundColor: C.backgroundSecondary, borderColor: C.border }, targetSubject === s && { backgroundColor: C.tint, borderColor: C.tint }]}
                    onPress={() => setTargetSubject(s)}
                  >
                    <Text style={[styles.chipText, { color: C.textSecondary }, targetSubject === s && { color: "#fff" }]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Hours */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Daily Study Hours</Text>
              <View style={[styles.chipRow, { flexWrap: "nowrap" }]}>
                {HOURS.map(h => (
                  <Pressable
                    key={h}
                    style={[styles.chip, { backgroundColor: C.backgroundSecondary, borderColor: C.border }, dailyHours === h && { backgroundColor: C.tint, borderColor: C.tint }]}
                    onPress={() => setDailyHours(h)}
                  >
                    <Text style={[styles.chipText, { color: C.textSecondary }, dailyHours === h && { color: "#fff" }]}>{h}h</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Error */}
            {error.length > 0 && (
              <View style={[styles.errorBox, { backgroundColor: C.urgentLight, borderColor: C.urgent + "40" }]}>
                <Feather name="alert-circle" size={14} color={C.urgent} />
                <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.urgent, flex: 1 }}>{error}</Text>
              </View>
            )}

            {/* Button */}
            <Pressable
              style={[styles.genBtn, { backgroundColor: C.tint }, generating && { opacity: 0.7 }]}
              onPress={generatePlan}
              disabled={generating}
            >
              {generating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Feather name="zap" size={16} color="#fff" />
                  <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Generate Plan</Text>
                </>
              )}
            </Pressable>
          </View>
        )}

        {loading ? (
          <View style={styles.empty}>
            <ActivityIndicator color={C.tint} />
          </View>
        ) : !plan ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: C.backgroundSecondary }]}>
              <Feather name="calendar" size={32} color={C.textMuted} />
            </View>
            <Text style={[styles.emptyTitle, { color: C.text }]}>No study plan yet</Text>
            <Text style={[styles.emptyDesc, { color: C.textMuted }]}>Tap + above to create a personalised plan</Text>
          </View>
        ) : (
          <>
            {/* Progress */}
            <View style={[styles.card, { margin: 16, backgroundColor: C.surface, borderColor: C.border }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text }}>Plan Progress</Text>
                <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.tint }}>{completedCount}/{totalCount} days</Text>
              </View>
              <View style={{ height: 8, backgroundColor: C.borderLight, borderRadius: 4, overflow: "hidden" }}>
                <View style={{ height: "100%", backgroundColor: C.tint, borderRadius: 4, width: totalCount > 0 ? `${(completedCount / totalCount) * 100}%` : "0%" }} />
              </View>
              {plan.examDate && (
                <Text style={{ fontSize: 12, color: C.textMuted, fontFamily: "Inter_400Regular", marginTop: 8 }}>
                  🎯 {plan.targetSubject} · Exam on {plan.examDate}
                </Text>
              )}
            </View>

            {/* Days */}
            {plan.days.map((day, idx) => {
              const isToday = day.date === today;
              return (
                <Pressable
                  key={idx}
                  onPress={() => toggleDay(idx, !day.completed)}
                  style={[
                    styles.dayCard,
                    { backgroundColor: C.surface, borderColor: isToday ? C.tint : C.border },
                    day.completed && { opacity: 0.6, backgroundColor: C.backgroundSecondary },
                  ]}
                >
                  <View style={[styles.dayCheck, { borderColor: day.completed ? C.tint : C.border }, day.completed && { backgroundColor: C.tint }]}>
                    {day.completed && <Feather name="check" size={13} color="#fff" />}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.textMuted }}>
                        {new Date(day.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                      </Text>
                      {isToday && (
                        <View style={{ backgroundColor: C.tint + "20", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                          <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: C.tint }}>Today</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text }}>{day.subject}</Text>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary }}>{day.topic}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                      <Feather name="clock" size={11} color={C.textMuted} />
                      <Text style={{ fontSize: 11, color: C.textMuted, fontFamily: "Inter_400Regular" }}>{day.durationMinutes} min</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
  },
  fieldGroup: { gap: 8, marginBottom: 16 },
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.3 },
  input: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  chipText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  genBtn: {
    borderRadius: 14,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyDesc: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  dayCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1.5,
  },
  dayCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
});
