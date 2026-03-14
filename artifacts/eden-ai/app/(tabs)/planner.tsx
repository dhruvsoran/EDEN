import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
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

export default function PlannerScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = Colors.light;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [examDate, setExamDate] = useState("");
  const [targetSubject, setTargetSubject] = useState("Maths");
  const [dailyHours, setDailyHours] = useState("2");

  useEffect(() => {
    fetchPlan();
  }, [student]);

  async function fetchPlan() {
    if (!student) return;
    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan`);
      if (res.ok) setPlan(await res.json());
    } catch {}
    setLoading(false);
  }

  async function generatePlan() {
    if (!student || !examDate) {
      Alert.alert("Missing info", "Please set an exam date.");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examDate, targetSubject, dailyHours: parseFloat(dailyHours) || 2 }),
      });
      if (res.ok) {
        const p = await res.json();
        setPlan(p);
        setShowCreate(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch {}
    setGenerating(false);
  }

  async function toggleDay(index: number, completed: boolean) {
    if (!student || !plan) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const updated = { ...plan, days: plan.days.map((d, i) => i === index ? { ...d, completed } : d) };
    setPlan(updated);
    await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan/days/${index}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed }),
    });
  }

  const today = new Date().toISOString().split("T")[0];
  const completedCount = plan?.days.filter(d => d.completed).length ?? 0;
  const totalCount = plan?.days.length ?? 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.offWhite }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={styles.title}>Study Planner</Text>
        <Pressable
          style={styles.createBtn}
          onPress={() => setShowCreate(!showCreate)}
        >
          <Feather name={showCreate ? "x" : "plus"} size={18} color={C.tint} />
        </Pressable>
      </View>

      {/* Create form */}
      {showCreate && (
        <View style={styles.createForm}>
          <Text style={styles.formTitle}>Create New Study Plan</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Exam Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={examDate}
              onChangeText={setExamDate}
              placeholder="2026-04-15"
              placeholderTextColor={C.textMuted}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Main Subject</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {SUBJECTS.map(s => (
                  <Pressable
                    key={s}
                    style={[styles.chip, targetSubject === s && styles.chipActive]}
                    onPress={() => setTargetSubject(s)}
                  >
                    <Text style={[styles.chipText, targetSubject === s && { color: "#fff" }]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Daily Study Hours</Text>
            <View style={styles.hoursRow}>
              {["1", "1.5", "2", "2.5", "3"].map(h => (
                <Pressable
                  key={h}
                  style={[styles.hourChip, dailyHours === h && styles.chipActive]}
                  onPress={() => setDailyHours(h)}
                >
                  <Text style={[styles.chipText, dailyHours === h && { color: "#fff" }]}>{h}h</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            style={[styles.genBtn, generating && { opacity: 0.7 }]}
            onPress={generatePlan}
            disabled={generating}
          >
            {generating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Feather name="zap" size={16} color="#fff" />
                <Text style={styles.genBtnText}>Generate Plan</Text>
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
          <View style={styles.emptyIcon}>
            <Feather name="calendar" size={32} color={C.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>No study plan yet</Text>
          <Text style={styles.emptyDesc}>Create a plan to stay on track for your exams</Text>
        </View>
      ) : (
        <>
          {/* Progress */}
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressTitle}>Plan Progress</Text>
              <Text style={styles.progressCount}>{completedCount}/{totalCount} days</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: totalCount > 0 ? `${(completedCount / totalCount) * 100}%` : "0%" }]} />
            </View>
            {plan.examDate && (
              <Text style={styles.examInfo}>
                <Feather name="target" size={12} color={C.textMuted} /> Exam: {plan.targetSubject} on {plan.examDate}
              </Text>
            )}
          </View>

          {/* Days */}
          <View style={styles.daysSection}>
            {plan.days.map((day, idx) => {
              const isToday = day.date === today;
              const isPast = day.date < today;
              return (
                <Pressable
                  key={idx}
                  style={[
                    styles.dayCard,
                    day.completed && styles.dayCompleted,
                    isToday && styles.dayToday,
                  ]}
                  onPress={() => toggleDay(idx, !day.completed)}
                >
                  <View style={[styles.dayCheck, day.completed && styles.dayCheckDone]}>
                    {day.completed && <Feather name="check" size={14} color="#fff" />}
                  </View>
                  <View style={styles.dayContent}>
                    <View style={styles.dayHeader}>
                      <Text style={[styles.dayDate, day.completed && styles.textStrike]}>
                        {new Date(day.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                      </Text>
                      {isToday && <View style={styles.todayBadge}><Text style={styles.todayBadgeText}>Today</Text></View>}
                    </View>
                    <Text style={[styles.daySubject, day.completed && styles.textDim]}>{day.subject}</Text>
                    <Text style={[styles.dayTopic, day.completed && styles.textDim]}>{day.topic}</Text>
                    <View style={styles.dayDuration}>
                      <Feather name="clock" size={11} color={C.textMuted} />
                      <Text style={styles.dayDurationText}>{day.durationMinutes} min</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const C = Colors.light;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
    letterSpacing: -0.5,
  },
  createBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.successLight,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.tint + "30",
  },
  createForm: {
    margin: 16,
    backgroundColor: C.surface,
    borderRadius: 20,
    padding: 20,
    gap: 18,
    borderWidth: 1,
    borderColor: C.border,
  },
  formTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
  },
  fieldGroup: { gap: 8 },
  label: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.textMid,
    letterSpacing: 0.3,
  },
  input: {
    height: 48,
    backgroundColor: C.backgroundSecondary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textDark,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: C.gray100,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipActive: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textMid,
  },
  hoursRow: {
    flexDirection: "row",
    gap: 8,
  },
  hourChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: C.gray100,
    borderWidth: 1,
    borderColor: C.border,
  },
  genBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  genBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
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
    backgroundColor: C.gray100,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: C.textDark,
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "center",
  },
  progressCard: {
    margin: 16,
    backgroundColor: C.surface,
    borderRadius: 18,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.textDark,
  },
  progressCount: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: C.gray100,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: C.tint,
    borderRadius: 4,
  },
  examInfo: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  daysSection: {
    paddingHorizontal: 16,
    gap: 10,
    paddingBottom: 20,
  },
  dayCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  dayCompleted: {
    opacity: 0.7,
    backgroundColor: C.gray100,
  },
  dayToday: {
    borderColor: C.tint,
    borderWidth: 1.5,
  },
  dayCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  dayCheckDone: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  dayContent: { flex: 1, gap: 2 },
  dayHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  dayDate: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.textMid,
  },
  todayBadge: {
    backgroundColor: C.tint + "20",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  todayBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
  },
  daySubject: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.textDark,
  },
  dayTopic: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textMid,
  },
  dayDuration: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  dayDurationText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  textStrike: { textDecorationLine: "line-through" },
  textDim: { color: C.textMuted },
});
