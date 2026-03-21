import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";
import { SpringButton } from "@/components/SpringButton";
import { EmojiLoader } from "@/components/EmojiLoader";
import type { ExamPaper } from "@/lib/generatePdf";

const FREE_LIMIT = 5;

const SUBJECTS = ["Maths", "Science", "English", "Hindi", "Social Science", "Physics", "Chemistry", "Biology", "History", "Geography", "Political Science", "Accountancy", "Economics", "Business Studies"];
const CLASSES = ["6", "7", "8", "9", "10", "11", "12"];
const YEARS_OPTIONS = [
  { label: "5 yrs", value: 5 },
  { label: "8 yrs", value: 8 },
  { label: "10 yrs", value: 10 },
  { label: "15 yrs", value: 15 },
];

type PredictorResult = {
  examPaper: ExamPaper;
  pyqAnalysis: {
    totalPapersAnalyzed: number;
    yearsRange: string;
    topFrequentTopics: Array<{ topic: string; timesAsked: number; avgMarks: number; trend: string }>;
    chapterWeightage: Array<{ chapter: string; weightagePercent: number; mustStudy: boolean }>;
    examStrategy: { mustDoTopics: string[]; lastMinuteTips: string[]; expectedDifficulty: string };
  };
  generatedAt: string;
};

type Solution = { qNo: number; solution: string; keyPoints: string[]; marksBreakdown: string };

const TYPE_COLORS: Record<string, string> = {
  mcq: "#2563EB",
  short: "#059669",
  long: "#7C3AED",
  truefalse: "#D97706",
  fillblank: "#DB2777",
  assertion: "#DC2626",
};
const TYPE_LABELS: Record<string, string> = {
  mcq: "MCQ", short: "Short", long: "Long Answer", truefalse: "T/F", fillblank: "Fill", assertion: "A/R",
};

function QuestionCard({ q, idx, section, solutions, C }: any) {
  const [expanded, setExpanded] = useState(false);
  const color = TYPE_COLORS[q.type] ?? "#059669";
  const label = TYPE_LABELS[q.type] ?? q.type;
  const sol = solutions?.find((s: Solution) => s.qNo === q.qNo);

  return (
    <SpringButton
      scaleDown={0.98}
      onPress={() => setExpanded(!expanded)}
      style={{ backgroundColor: C.surface, borderRadius: 14, marginBottom: 10, borderWidth: 1.5, borderColor: expanded ? color + "60" : C.border, overflow: "hidden" }}
    >
      {/* Q header */}
      <View style={{ flexDirection: "row", alignItems: "flex-start", padding: 14, gap: 10 }}>
        <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: color + "18", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color }}>{q.qNo}</Text>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <View style={{ backgroundColor: color + "15", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: color + "30" }}>
              <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color }}>{label}</Text>
            </View>
            <View style={{ backgroundColor: C.backgroundSecondary, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 }}>
              <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: C.textMuted }}>{q.marks}m</Text>
            </View>
            {q.likelihood === "very_likely" && (
              <View style={{ backgroundColor: C.successLight, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: C.tint + "40" }}>
                <Text style={{ fontSize: 9, fontFamily: "Inter_700Bold", color: C.tint }}>⭐ HIGH</Text>
              </View>
            )}
          </View>
          <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, lineHeight: 20 }}>{q.question}</Text>
        </View>
        <Feather name={expanded ? "chevron-up" : "chevron-down"} size={16} color={C.textMuted} style={{ marginTop: 6 }} />
      </View>

      {expanded && (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
          <View style={{ height: 1, backgroundColor: C.borderLight }} />

          {/* MCQ options */}
          {q.options && q.options.length > 0 && (
            <View style={{ gap: 6 }}>
              {q.options.map((opt: string, oi: number) => {
                const isCorrect = solutions && opt.includes(q.correctAnswer?.replace(/^\([a-d]\)\s*/, "") ?? "___");
                return (
                  <View key={oi} style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.backgroundSecondary, borderRadius: 8, padding: 10, borderWidth: 1, borderColor: solutions && opt === q.correctAnswer ? "#10B981" : C.border }}>
                    {solutions && opt === q.correctAnswer && <Feather name="check-circle" size={14} color="#10B981" />}
                    <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.text, flex: 1 }}>{opt}</Text>
                  </View>
                );
              })}
            </View>
          )}

          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            <Feather name="book" size={12} color={C.textMuted} />
            <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted }}>{q.chapter} · {q.topic}</Text>
          </View>

          {/* Solution */}
          {sol && (
            <View style={{ backgroundColor: "#F0FDF4", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#A7F3D0" }}>
              <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: "#059669", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>📖 Step-by-Step Solution</Text>
              <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: "#065F46", lineHeight: 20 }}>{sol.solution}</Text>
              {sol.marksBreakdown && (
                <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: "#047857", marginTop: 8 }}>📊 {sol.marksBreakdown}</Text>
              )}
            </View>
          )}
        </View>
      )}
    </SpringButton>
  );
}

export default function ExamPredictorScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = useColors();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [selectedSubject, setSelectedSubject] = useState(student?.class && parseInt(student.class) >= 11 ? "Physics" : "Maths");
  const [selectedClass, setSelectedClass] = useState(student?.class ?? "10");
  const [selectedYears, setSelectedYears] = useState(8);
  const [loading, setLoading] = useState(false);
  const [loadingSolutions, setLoadingSolutions] = useState(false);
  const [result, setResult] = useState<PredictorResult | null>(null);
  const [solutions, setSolutions] = useState<Solution[] | null>(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"paper" | "analysis" | "strategy">("paper");
  const [examUsage, setExamUsage] = useState<Record<string, number>>({});
  const [limitReached, setLimitReached] = useState(false);

  const isPro = student?.plan === "paid";
  const isBoardClass = selectedClass === "10" || selectedClass === "12";
  const subjectUsed = examUsage[selectedSubject] ?? 0;
  const subjectLimitReached = !isPro && subjectUsed >= FREE_LIMIT;

  useEffect(() => {
    if (!student) return;
    fetch(`${getApiUrl()}api/eden/students/${student.id}/usage`)
      .then(r => r.json())
      .then(data => {
        if (data.usage?.examPapersPerSubject) setExamUsage(data.usage.examPapersPerSubject);
      })
      .catch(() => {});
  }, [student?.id]);

  async function runPredictor() {
    if (!student) return;
    if (subjectLimitReached) { setLimitReached(true); return; }
    setError("");
    setResult(null);
    setSolutions(null);
    setLimitReached(false);
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/exam-predictor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: selectedSubject, yearsBack: selectedYears, targetClass: selectedClass }),
      });
      if (res.ok) {
        const data = await res.json();
        setResult(data);
        // Update local usage count
        setExamUsage(prev => ({ ...prev, [selectedSubject]: (prev[selectedSubject] ?? 0) + 1 }));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setActiveTab("paper");
      } else {
        const err = await res.json().catch(() => ({}));
        if (err.error === "FREE_LIMIT_REACHED") {
          setLimitReached(true);
          setExamUsage(prev => ({ ...prev, [selectedSubject]: FREE_LIMIT }));
        } else {
          setError(err.error ?? "Failed to generate prediction. Try again.");
        }
      }
    } catch {
      setError("Network error — check your connection.");
    }
    setLoading(false);
  }

  async function generateSolutions() {
    if (!student || !result?.examPaper) return;
    setLoadingSolutions(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/exam-solutions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examPaper: result.examPaper }),
      });
      if (res.ok) {
        const data = await res.json();
        setSolutions(data.solutions ?? []);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setError("Could not generate solutions. Please try again.");
      }
    } catch {
      setError("Network error generating solutions.");
    }
    setLoadingSolutions(false);
  }

  // ✅ FIXED: added ?. after examPaper
  const allQuestions = result?.examPaper?.sections?.flatMap(s => s.questions) ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <LinearGradient
        colors={["#064E3B", "#065F46", "#059669"]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ paddingTop: topPad + 6, paddingHorizontal: 20, paddingBottom: 18, flexDirection: "row", alignItems: "center", gap: 14 }}
      >
        <SpringButton
          onPress={() => router.back()}
          style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" }}
        >
          <Feather name="arrow-left" size={18} color="#fff" />
        </SpringButton>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff", letterSpacing: -0.3 }}>Exam Predictor</Text>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)" }}>
            {isBoardClass ? "🎯 Board exam analysis · Class 10 & 12 PYQs" : "AI-powered PYQ analysis"}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/upgrade")}
          style={{ backgroundColor: isPro ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.15)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 5 }}
        >
          {isPro
            ? <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: "#fff" }}>⭐ Pro</Text>
            : <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: "#fff" }}>Free</Text>
          }
        </Pressable>
      </LinearGradient>

      {loading ? (
        <View style={{ flex: 1 }}>
          <EmojiLoader message={`Analysing ${selectedYears} years of Class ${selectedClass} ${selectedSubject} PYQs...`} emojis={["📄", "🔍", "📊", "🧠", "📝", "🎯"]} size={72} />
        </View>
      ) : limitReached ? (
        /* PAYWALL — shown when limit reached */
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60, alignItems: "center" }} showsVerticalScrollIndicator={false}>
          <View style={{ width: 80, height: 80, borderRadius: 24, backgroundColor: "#FEF3C7", alignItems: "center", justifyContent: "center", marginTop: 20, marginBottom: 16 }}>
            <Text style={{ fontSize: 40 }}>🔒</Text>
          </View>
          <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: C.text, textAlign: "center", marginBottom: 8 }}>
            {selectedSubject} Limit Reached
          </Text>
          <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, textAlign: "center", lineHeight: 22, marginBottom: 24 }}>
            You've used all {FREE_LIMIT} free {selectedSubject} papers. Upgrade to Eden Pro for unlimited predicted papers across every subject.
          </Text>

          {/* Usage pills for all subjects */}
          <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16, width: "100%", marginBottom: 20 }}>
            <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 12 }}>Your usage</Text>
            {Object.entries(examUsage).filter(([, v]) => v > 0).map(([sub, count]) => (
              <View key={sub} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.text }}>{sub}</Text>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: count >= FREE_LIMIT ? C.urgent : C.tint }}>{count}/{FREE_LIMIT}</Text>
                </View>
                <View style={{ height: 5, backgroundColor: C.backgroundSecondary, borderRadius: 3, overflow: "hidden" }}>
                  <View style={{ height: "100%", borderRadius: 3, width: `${Math.min(100, (count / FREE_LIMIT) * 100)}%` as any, backgroundColor: count >= FREE_LIMIT ? "#EF4444" : C.tint }} />
                </View>
              </View>
            ))}
          </View>

          <SpringButton
            style={{ backgroundColor: "#10B981", borderRadius: 16, paddingVertical: 16, paddingHorizontal: 32, flexDirection: "row", alignItems: "center", gap: 10, width: "100%" }}
            onPress={() => router.push("/upgrade")}
            scaleDown={0.97}
          >
            <Feather name="zap" size={20} color="#fff" />
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff", flex: 1, textAlign: "center" }}>Upgrade to Eden Pro</Text>
          </SpringButton>

          <SpringButton
            style={{ marginTop: 12, paddingVertical: 12 }}
            onPress={() => { setLimitReached(false); setSelectedSubject(Object.keys(examUsage).find(s => (examUsage[s] ?? 0) < FREE_LIMIT) ?? selectedSubject); }}
            scaleDown={0.97}
          >
            <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.textSecondary }}>Try a different subject →</Text>
          </SpringButton>
        </ScrollView>
      ) : !result ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
          {/* Setup card */}
          <View style={{ backgroundColor: C.surface, borderRadius: 20, borderWidth: 1.5, borderColor: C.border, padding: 20, gap: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center" }}>
                <Feather name="target" size={24} color={C.tint} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text }}>Generate Full Exam Paper</Text>
                <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Board-pattern paper with solutions</Text>
              </View>
            </View>

            {isBoardClass && (
              <View style={{ backgroundColor: C.successLight, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.tint + "40", flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                <Text style={{ fontSize: 18 }}>🎯</Text>
                <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.forest, flex: 1, lineHeight: 18 }}>
                  Class {selectedClass} Board exam mode! AI analyses real CBSE board papers with {selectedYears}-year PYQ pattern and NEP 2020 competency-based questions.
                </Text>
              </View>
            )}

            <View style={{ gap: 8 }}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Class</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {CLASSES.map(c => (
                  <SpringButton key={c} scaleDown={0.9}
                    style={[styles.chip, { backgroundColor: selectedClass === c ? C.tint : C.backgroundSecondary, borderColor: selectedClass === c ? C.tint : C.border }]}
                    onPress={() => {
                      setSelectedClass(c);
                      if (parseInt(c) >= 11 && !["Physics", "Chemistry", "Biology", "Maths", "Economics", "Accountancy", "English"].includes(selectedSubject)) {
                        setSelectedSubject("Maths");
                      }
                    }}>
                    <Text style={[styles.chipText, { color: selectedClass === c ? "#fff" : C.textSecondary }]}>
                      {c}{(c === "10" || c === "12") ? " 🎯" : ""}
                    </Text>
                  </SpringButton>
                ))}
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Subject</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {SUBJECTS.filter(s => {
                    const cls = parseInt(selectedClass);
                    if (cls <= 10) return ["Maths", "Science", "English", "Hindi", "Social Science"].includes(s);
                    return true;
                  }).map(s => (
                    <SpringButton key={s} scaleDown={0.9}
                      style={[styles.chip, { backgroundColor: selectedSubject === s ? C.tint : C.backgroundSecondary, borderColor: selectedSubject === s ? C.tint : C.border }]}
                      onPress={() => setSelectedSubject(s)}>
                      <Text style={[styles.chipText, { color: selectedSubject === s ? "#fff" : C.textSecondary }]}>{s}</Text>
                    </SpringButton>
                  ))}
                </View>
              </ScrollView>
            </View>

            {/* Usage bar for free users */}
            {!isPro && (
              <View style={{ backgroundColor: subjectLimitReached ? "#FEF2F2" : C.backgroundSecondary, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: subjectLimitReached ? "#EF4444" : C.border }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: subjectLimitReached ? "#DC2626" : C.text }}>
                    {selectedSubject} papers used
                  </Text>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: subjectLimitReached ? "#DC2626" : C.tint }}>
                    {subjectUsed}/{FREE_LIMIT}
                  </Text>
                </View>
                <View style={{ height: 6, backgroundColor: "rgba(0,0,0,0.06)", borderRadius: 3, overflow: "hidden" }}>
                  <View style={{ height: "100%", borderRadius: 3, width: `${Math.min(100, (subjectUsed / FREE_LIMIT) * 100)}%` as any, backgroundColor: subjectLimitReached ? "#EF4444" : C.tint }} />
                </View>
                {subjectLimitReached && (
                  <Pressable onPress={() => router.push("/upgrade")} style={{ marginTop: 8 }}>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#DC2626" }}>
                      🔒 Limit reached — Upgrade to Pro for unlimited papers →
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            <View style={{ gap: 8 }}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Analyse Previous</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {YEARS_OPTIONS.map(opt => (
                  <SpringButton key={opt.value} scaleDown={0.9}
                    style={[styles.chip, { flex: 1, alignItems: "center", backgroundColor: selectedYears === opt.value ? C.tint : C.backgroundSecondary, borderColor: selectedYears === opt.value ? C.tint : C.border }]}
                    onPress={() => setSelectedYears(opt.value)}>
                    <Text style={[styles.chipText, { color: selectedYears === opt.value ? "#fff" : C.textSecondary }]}>{opt.label}</Text>
                  </SpringButton>
                ))}
              </View>
            </View>

            <View style={{ backgroundColor: C.blueLight, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: C.blue + "30" }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.blue, lineHeight: 17 }}>
                ℹ️ AI generates a complete board-pattern paper with MCQs, Short Answer, Long Answer, and Case-Study questions. Tap any question to reveal the step-by-step solution right inside the app.
              </Text>
            </View>

            {error.length > 0 && (
              <View style={{ flexDirection: "row", gap: 8, backgroundColor: C.urgentLight, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.urgent + "30" }}>
                <Feather name="alert-circle" size={14} color={C.urgent} />
                <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: C.urgent }}>{error}</Text>
              </View>
            )}

            {subjectLimitReached ? (
              <SpringButton
                style={{ backgroundColor: "#10B981", borderRadius: 14, height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}
                onPress={() => router.push("/upgrade")}
                scaleDown={0.97}
              >
                <Feather name="zap" size={18} color="#fff" />
                <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" }}>
                  Upgrade to Eden Pro — Unlimited Papers
                </Text>
              </SpringButton>
            ) : (
              <SpringButton
                style={{ backgroundColor: C.tint, borderRadius: 14, height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}
                onPress={runPredictor}
                scaleDown={0.97}
              >
                <Feather name="target" size={18} color="#fff" />
                <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" }}>
                  Generate Class {selectedClass} {selectedSubject} Paper
                </Text>
              </SpringButton>
            )}
          </View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          {/* Result header */}
          <View style={{ backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border, padding: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <View style={{ backgroundColor: C.successLight, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: C.tint }}>
                      Class {result.examPaper?.class} · {result.examPaper?.board}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text }}>{result.examPaper?.subject} Paper</Text>
                <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>
                  {result.examPaper?.totalMarks} marks · {result.examPaper?.duration} · {allQuestions.length} questions
                </Text>
              </View>
              <SpringButton onPress={() => { setResult(null); setError(""); setSolutions(null); }} scaleDown={0.88} style={{ backgroundColor: C.backgroundSecondary, borderRadius: 10, padding: 8, borderWidth: 1, borderColor: C.border }}>
                <Feather name="refresh-cw" size={15} color={C.textMuted} />
              </SpringButton>
            </View>

            {/* Action button — load solutions inline */}
            <View style={{ marginBottom: 14 }}>
              <SpringButton
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: solutions ? C.successLight : C.tint, borderRadius: 12, paddingVertical: 13, borderWidth: solutions ? 1.5 : 0, borderColor: C.tint }}
                onPress={solutions ? undefined : generateSolutions}
                disabled={loadingSolutions || !!solutions}
                scaleDown={0.97}
              >
                {loadingSolutions
                  ? <ActivityIndicator size="small" color={solutions ? C.tint : "#fff"} />
                  : <Feather name={solutions ? "check-circle" : "book-open"} size={16} color={solutions ? C.tint : "#fff"} />
                }
                <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: solutions ? C.tint : "#fff" }}>
                  {loadingSolutions ? "Generating Solutions..." : solutions ? "Solutions Loaded — Tap any question" : "Get Step-by-Step Solutions"}
                </Text>
              </SpringButton>
            </View>

            {/* Tabs */}
            <View style={{ flexDirection: "row", backgroundColor: C.backgroundSecondary, borderRadius: 12, padding: 4, gap: 4 }}>
              {(["paper", "analysis", "strategy"] as const).map(tab => (
                <SpringButton key={tab} scaleDown={0.95}
                  style={{ flex: 1, paddingVertical: 9, borderRadius: 9, backgroundColor: activeTab === tab ? C.surface : "transparent", alignItems: "center", borderWidth: activeTab === tab ? 1 : 0, borderColor: C.border }}
                  onPress={() => setActiveTab(tab)}>
                  <Text style={{ fontSize: 12, fontFamily: activeTab === tab ? "Inter_700Bold" : "Inter_500Medium", color: activeTab === tab ? C.text : C.textMuted }}>
                    {tab === "paper" ? "📄 Paper" : tab === "analysis" ? "📊 Analysis" : "🎯 Strategy"}
                  </Text>
                </SpringButton>
              ))}
            </View>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
            {/* Paper tab */}
            {activeTab === "paper" && (
              <>
                {solutions && (
                  <View style={{ backgroundColor: "#F0FDF4", borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: "#A7F3D0", flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Text style={{ fontSize: 20 }}>✅</Text>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#065F46", flex: 1 }}>
                      Solutions loaded! Tap any question to see step-by-step board-style answer.
                    </Text>
                  </View>
                )}

                {/* Instructions */}
                <View style={{ backgroundColor: "#FFFBEB", borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: "#FDE68A" }}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: "#92400E", marginBottom: 8 }}>📋 General Instructions</Text>
                  {result.examPaper?.generalInstructions?.map((inst, i) => (
                    <Text key={i} style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "#78350F", lineHeight: 18 }}>
                      {i + 1}. {inst}
                    </Text>
                  ))}
                </View>

                {/* Sections */}
                {result.examPaper?.sections?.map((section, si) => (
                  <View key={si} style={{ marginBottom: 24 }}>
                    <LinearGradient
                      colors={["#064E3B", "#065F46"]}
                      style={{ borderRadius: 12, padding: 14, marginBottom: 12 }}
                    >
                      <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" }}>{section.name}</Text>
                      <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.8)", marginTop: 2 }}>
                        {section.description} · {section.totalMarks} Marks · {section.questions?.length ?? 0} Questions
                      </Text>
                    </LinearGradient>
                    {section.questions?.map((q, qi) => (
                      <QuestionCard key={qi} q={q} idx={qi} section={section} solutions={solutions} C={C} />
                    ))}
                  </View>
                ))}
              </>
            )}

            {/* Analysis tab */}
            {activeTab === "analysis" && result.pyqAnalysis && (
              <View style={{ gap: 16 }}>
                <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 }}>
                  <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14 }}>📈 Most Frequent Topics</Text>
                  {result.pyqAnalysis.topFrequentTopics?.map((t, i) => (
                    <View key={i} style={{ paddingVertical: 10, borderBottomWidth: i < (result.pyqAnalysis.topFrequentTopics.length - 1) ? 1 : 0, borderBottomColor: C.borderLight, gap: 6 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                        <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, flex: 1 }}>{t.topic}</Text>
                        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                          {t.trend === "increasing" && <Feather name="trending-up" size={13} color={C.tint} />}
                          <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: C.tint }}>{t.timesAsked}×</Text>
                        </View>
                      </View>
                      <View style={{ height: 5, backgroundColor: C.gray100, borderRadius: 3, overflow: "hidden" }}>
                        <View style={{ height: "100%", backgroundColor: C.tint, borderRadius: 3, width: `${Math.min(100, t.timesAsked * 7)}%` as any }} />
                      </View>
                      <Text style={{ fontSize: 11, color: C.textMuted }}>Avg {t.avgMarks} marks · {t.trend}</Text>
                    </View>
                  ))}
                </View>

                <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 }}>
                  <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14 }}>📚 Chapter Weightage</Text>
                  {result.pyqAnalysis.chapterWeightage?.map((ch, i) => (
                    <View key={i} style={{ paddingVertical: 10, borderBottomWidth: i < (result.pyqAnalysis.chapterWeightage.length - 1) ? 1 : 0, borderBottomColor: C.borderLight, gap: 6 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        {ch.mustStudy && <Feather name="star" size={13} color={C.tint} />}
                        <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{ch.chapter}</Text>
                        <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: ch.mustStudy ? C.tint : C.textMuted }}>{ch.weightagePercent}%</Text>
                      </View>
                      <View style={{ height: 6, backgroundColor: C.gray100, borderRadius: 3, overflow: "hidden" }}>
                        <View style={{ height: "100%", backgroundColor: ch.mustStudy ? C.tint : C.textMuted, borderRadius: 3, opacity: 0.7, width: `${ch.weightagePercent}%` as any }} />
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Strategy tab */}
            {activeTab === "strategy" && result.pyqAnalysis?.examStrategy && (
              <View style={{ gap: 16 }}>
                <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
                    <Text style={{ fontSize: 20 }}>⭐</Text>
                    <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>Must-Study Topics</Text>
                  </View>
                  {result.pyqAnalysis.examStrategy.mustDoTopics?.map((t, i) => (
                    <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, borderBottomWidth: i < result.pyqAnalysis.examStrategy.mustDoTopics.length - 1 ? 1 : 0, borderBottomColor: C.borderLight }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.tint }} />
                      <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, flex: 1 }}>{t}</Text>
                    </View>
                  ))}
                </View>

                <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
                    <Text style={{ fontSize: 20 }}>💡</Text>
                    <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>Last Minute Tips</Text>
                  </View>
                  {result.pyqAnalysis.examStrategy.lastMinuteTips?.map((t, i) => (
                    <View key={i} style={{ flexDirection: "row", gap: 10, paddingVertical: 8, borderBottomWidth: i < result.pyqAnalysis.examStrategy.lastMinuteTips.length - 1 ? 1 : 0, borderBottomColor: C.borderLight }}>
                      <Text style={{ fontSize: 14, color: C.tint }}>→</Text>
                      <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, flex: 1, lineHeight: 20 }}>{t}</Text>
                    </View>
                  ))}
                </View>

                <View style={{ backgroundColor: C.isDark ? "#1C1000" : "#FFFBEB", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#FDE68A" }}>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#92400E" }}>
                    📊 Expected Difficulty: <Text style={{ textTransform: "capitalize" }}>{result.pyqAnalysis.examStrategy.expectedDifficulty}</Text>
                  </Text>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.3 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1.5 },
  chipText: { fontSize: 12, fontFamily: "Inter_500Medium" },
});