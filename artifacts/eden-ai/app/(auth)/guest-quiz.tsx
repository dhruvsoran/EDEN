import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { getApiUrl } from "@/lib/query-client";
import Colors from "@/constants/colors";

// ─── Constants ────────────────────────────────────────────────────────────────
const CLASSES = ["10", "11", "12"];
const SUBJECTS: Record<string, string[]> = {
  "10": ["Mathematics", "Science", "Social Science", "English", "Hindi"],
  "11": ["Physics", "Chemistry", "Mathematics", "Biology", "History", "Geography", "Economics", "Political Science", "Computer Science"],
  "12": ["Physics", "Chemistry", "Mathematics", "Biology", "History", "Geography", "Economics", "Political Science", "Computer Science", "Accountancy", "Business Studies"],
};

type Step = "select" | "loading" | "quiz" | "results";

interface Question {
  id: number;
  question: string;
  options: string[];
  topic: string;
  difficulty: string;
}

interface ResultData {
  score: number;
  total: number;
  percentage: number;
  results: Record<number, { correct: boolean; correctAnswer: string; explanation: string; topic: string }>;
  topicBreakdown: Array<{ topic: string; correct: number; total: number; percentage: number }>;
}

function genGuestId() {
  return `guest_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

// ─── Select Screen ────────────────────────────────────────────────────────────
function SelectStep({ onStart }: { onStart: (cls: string, subject: string) => void }) {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const [cls, setCls] = useState("10");
  const [subject, setSubject] = useState(SUBJECTS["10"][0]);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const subjects = SUBJECTS[cls] ?? SUBJECTS["10"];

  function handleClassChange(c: string) {
    setCls(c);
    setSubject(SUBJECTS[c]?.[0] ?? "");
  }

  return (
    <LinearGradient
      colors={[Colors.light.forest, Colors.light.forestMid, "#0A2E1C"]}
      style={{ flex: 1, paddingTop: topPad, paddingBottom: botPad + 16, paddingHorizontal: 24 }}
    >
      <Pressable onPress={() => router.back()} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
        <Feather name="arrow-left" size={22} color="rgba(255,255,255,0.7)" />
      </Pressable>

      <View style={{ marginBottom: 28 }}>
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: "rgba(0,168,107,0.2)", alignItems: "center", justifyContent: "center", marginBottom: 14, borderWidth: 1, borderColor: "rgba(0,168,107,0.3)" }}>
          <Text style={{ fontSize: 26 }}>🧠</Text>
        </View>
        <Text style={{ fontSize: 26, fontFamily: "Inter_700Bold", color: "#fff", letterSpacing: -0.5 }}>Try a Free Quiz</Text>
        <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.55)", marginTop: 6, lineHeight: 20 }}>
          Get 10 AI-generated MCQs and see where you stand — no account needed.
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 20, paddingBottom: 16 }}>
        {/* Class picker */}
        <View>
          <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.5)", letterSpacing: 1, marginBottom: 10, textTransform: "uppercase" }}>Your Class</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {CLASSES.map(c => (
              <Pressable
                key={c}
                onPress={() => handleClassChange(c)}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 14,
                  alignItems: "center",
                  backgroundColor: cls === c ? Colors.light.tint : "rgba(255,255,255,0.08)",
                  borderWidth: 1.5,
                  borderColor: cls === c ? Colors.light.tint : "rgba(255,255,255,0.15)",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff" }}>
                  {c}
                </Text>
                <Text style={{ fontSize: 10, color: cls === c ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.4)", marginTop: 2 }}>Class</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Subject picker */}
        <View>
          <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.5)", letterSpacing: 1, marginBottom: 10, textTransform: "uppercase" }}>Subject</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {subjects.map(sub => (
              <Pressable
                key={sub}
                onPress={() => setSubject(sub)}
                style={({ pressed }) => ({
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 20,
                  backgroundColor: subject === sub ? Colors.light.tint : "rgba(255,255,255,0.08)",
                  borderWidth: 1.5,
                  borderColor: subject === sub ? Colors.light.tint : "rgba(255,255,255,0.15)",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: "#fff" }}>{sub}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* What you'll get */}
        <View style={{ backgroundColor: "rgba(0,168,107,0.12)", borderRadius: 16, padding: 14, borderWidth: 1, borderColor: "rgba(0,168,107,0.2)", gap: 8 }}>
          {[
            "10 MCQs from real board exam patterns",
            "Instant score with topic-wise analysis",
            "Personalised weak area report",
          ].map(item => (
            <View key={item} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.light.tint }} />
              <Text style={{ fontSize: 13, color: "rgba(255,255,255,0.75)", fontFamily: "Inter_400Regular" }}>{item}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <Pressable
        onPress={() => onStart(cls, subject)}
        style={({ pressed }) => ({
          backgroundColor: Colors.light.tint,
          borderRadius: 16,
          height: 56,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 10,
          marginTop: 16,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Start Quiz</Text>
        <Feather name="arrow-right" size={18} color="#fff" />
      </Pressable>

      <Pressable onPress={() => router.replace("/(auth)/login")} style={{ marginTop: 14, alignItems: "center" }}>
        <Text style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", fontFamily: "Inter_400Regular" }}>
          Already have an account? <Text style={{ color: "rgba(255,255,255,0.75)", fontFamily: "Inter_600SemiBold" }}>Sign in</Text>
        </Text>
      </Pressable>
    </LinearGradient>
  );
}

// ─── Loading Screen ───────────────────────────────────────────────────────────
function LoadingStep({ cls, subject }: { cls: string; subject: string }) {
  return (
    <LinearGradient
      colors={[Colors.light.forest, Colors.light.forestMid, "#0A2E1C"]}
      style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 }}
    >
      <View style={{ width: 80, height: 80, borderRadius: 26, backgroundColor: "rgba(0,168,107,0.15)", alignItems: "center", justifyContent: "center", marginBottom: 24, borderWidth: 1, borderColor: "rgba(0,168,107,0.3)" }}>
        <Text style={{ fontSize: 36 }}>🤖</Text>
      </View>
      <ActivityIndicator color={Colors.light.tint} size="large" />
      <Text style={{ fontSize: 20, fontFamily: "Inter_700Bold", color: "#fff", marginTop: 20, textAlign: "center" }}>
        Generating Your Quiz
      </Text>
      <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.5)", marginTop: 8, textAlign: "center", lineHeight: 20 }}>
        Creating 10 personalised {subject} questions{"\n"}for Class {cls}...
      </Text>
    </LinearGradient>
  );
}

// ─── Quiz Screen ──────────────────────────────────────────────────────────────
function QuizStep({
  questions,
  cls,
  subject,
  guestId,
  onComplete,
}: {
  questions: Question[];
  cls: string;
  subject: string;
  guestId: string;
  onComplete: (data: ResultData) => void;
}) {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const startTime = useRef(Date.now());

  const q = questions[current];
  const progress = (current / questions.length) * 100;
  const isLast = current === questions.length - 1;

  function handleSelect(option: string) {
    if (selected !== null) return;
    setSelected(option);
    setAnswers(prev => ({ ...prev, [q.id]: option }));
  }

  async function handleNext() {
    if (!selected) return;
    if (!isLast) {
      setSelected(null);
      setCurrent(c => c + 1);
      return;
    }
    // Submit
    setSubmitting(true);
    try {
      const timeSpent = Math.round((Date.now() - startTime.current) / 1000);
      const res = await fetch(`${getApiUrl()}api/guest/submit-diagnostic`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestId, class: cls, subject, answers, timeSpentSeconds: timeSpent }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Submission failed");
      onComplete(data);
    } catch (e) {
      console.error(e);
      setSubmitting(false);
    }
  }

  const DIFF_COLOR: Record<string, string> = { easy: "#16A34A", medium: "#D97706", hard: "#DC2626" };

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <LinearGradient colors={[Colors.light.forest, Colors.light.forestMid]} style={{ paddingTop: topPad + 8, paddingBottom: 16, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <View>
            <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.55)", fontFamily: "Inter_500Medium" }}>
              Class {cls} · {subject}
            </Text>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" }}>
              Question {current + 1} of {questions.length}
            </Text>
          </View>
          <View style={{ backgroundColor: "rgba(255,255,255,0.12)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 }}>
            <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: DIFF_COLOR[q.difficulty] ?? "#fff" }}>
              {q.difficulty?.toUpperCase() ?? "MEDIUM"}
            </Text>
          </View>
        </View>
        {/* Progress bar */}
        <View style={{ height: 4, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 2, overflow: "hidden" }}>
          <View style={{ height: "100%", backgroundColor: Colors.light.tint, borderRadius: 2, width: `${progress}%` as any }} />
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }} showsVerticalScrollIndicator={false}>
        {/* Topic badge */}
        <View style={{ flexDirection: "row" }}>
          <View style={{ backgroundColor: C.successLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
            <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: C.tint }}>📚 {q.topic}</Text>
          </View>
        </View>

        {/* Question */}
        <View style={{ backgroundColor: C.surface, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: C.border }}>
          <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.text, lineHeight: 24 }}>
            {q.question}
          </Text>
        </View>

        {/* Options */}
        <View style={{ gap: 10 }}>
          {(q.options as string[]).map((option, idx) => {
            const isSelected = selected === option;
            return (
              <Pressable
                key={idx}
                onPress={() => handleSelect(option)}
                disabled={selected !== null}
                style={({ pressed }) => ({
                  backgroundColor: isSelected ? C.tint : C.surface,
                  borderRadius: 14,
                  padding: 16,
                  borderWidth: 2,
                  borderColor: isSelected ? C.tint : C.border,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <View style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  backgroundColor: isSelected ? "rgba(255,255,255,0.2)" : C.backgroundSecondary,
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: isSelected ? "#fff" : C.textMuted }}>
                    {["A", "B", "C", "D"][idx]}
                  </Text>
                </View>
                <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: isSelected ? "#fff" : C.text, lineHeight: 20 }}>
                  {option.replace(/^\([A-D]\)\s*/, "")}
                </Text>
                {isSelected && <Feather name="check-circle" size={18} color="rgba(255,255,255,0.9)" />}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Next button */}
      <View style={{ paddingHorizontal: 20, paddingBottom: botPad + 12, paddingTop: 12, backgroundColor: C.background, borderTopWidth: 1, borderTopColor: C.border }}>
        <Pressable
          onPress={handleNext}
          disabled={!selected || submitting}
          style={({ pressed }) => ({
            backgroundColor: selected ? C.tint : C.border,
            borderRadius: 16,
            height: 54,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: 8,
            opacity: (pressed || submitting) ? 0.8 : 1,
          })}
        >
          {submitting
            ? <ActivityIndicator color="#fff" />
            : <>
              <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: selected ? "#fff" : C.textMuted }}>
                {isLast ? "Submit Quiz" : "Next Question"}
              </Text>
              <Feather name={isLast ? "check" : "arrow-right"} size={18} color={selected ? "#fff" : C.textMuted} />
            </>
          }
        </Pressable>
      </View>
    </View>
  );
}

// ─── Results Screen ───────────────────────────────────────────────────────────
function ResultsStep({
  result,
  cls,
  subject,
  guestId,
}: {
  result: ResultData;
  cls: string;
  subject: string;
  guestId: string;
}) {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { score, total, percentage, topicBreakdown } = result;
  const strong = topicBreakdown.filter(t => t.percentage >= 70);
  const weak = topicBreakdown.filter(t => t.percentage < 50);

  function getGrade() {
    if (percentage >= 80) return { emoji: "🏆", label: "Excellent!", color: "#16A34A" };
    if (percentage >= 60) return { emoji: "👍", label: "Good", color: Colors.light.tint };
    if (percentage >= 40) return { emoji: "📚", label: "Needs Practice", color: "#D97706" };
    return { emoji: "💪", label: "Keep Going!", color: "#DC2626" };
  }

  const grade = getGrade();

  function goSignup() {
    router.replace("/(auth)/signup");
  }
  function goLogin() {
    router.replace("/(auth)/login");
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: botPad + 120 }} showsVerticalScrollIndicator={false}>
        {/* Score header */}
        <LinearGradient colors={[Colors.light.forest, Colors.light.forestMid]} style={{ paddingTop: topPad + 12, paddingBottom: 28, paddingHorizontal: 24, alignItems: "center" }}>
          <Text style={{ fontSize: 40 }}>{grade.emoji}</Text>
          <Text style={{ fontSize: 28, fontFamily: "Inter_700Bold", color: "#fff", marginTop: 8 }}>{grade.label}</Text>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4, marginTop: 12 }}>
            <Text style={{ fontSize: 56, fontFamily: "Inter_700Bold", color: "#fff" }}>{score}</Text>
            <Text style={{ fontSize: 20, color: "rgba(255,255,255,0.5)", fontFamily: "Inter_400Regular" }}>/ {total}</Text>
          </View>
          <Text style={{ fontSize: 15, color: "rgba(255,255,255,0.6)", marginTop: 4 }}>
            Class {cls} {subject} · {percentage}% score
          </Text>

          {/* Score bar */}
          <View style={{ width: "80%", height: 8, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 4, marginTop: 16, overflow: "hidden" }}>
            <View style={{ height: "100%", width: `${percentage}%` as any, backgroundColor: Colors.light.tint, borderRadius: 4 }} />
          </View>
        </LinearGradient>

        <View style={{ padding: 20, gap: 16 }}>
          {/* Topic Breakdown */}
          {topicBreakdown.length > 0 && (
            <View style={{ backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 16 }}>
              <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14 }}>📊 Topic Breakdown</Text>
              {topicBreakdown.map(t => (
                <View key={t.topic} style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 5 }}>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.text, flex: 1 }} numberOfLines={1}>{t.topic}</Text>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: t.percentage >= 70 ? "#16A34A" : t.percentage >= 40 ? "#D97706" : "#DC2626" }}>
                      {t.correct}/{t.total}
                    </Text>
                  </View>
                  <View style={{ height: 6, backgroundColor: C.backgroundSecondary, borderRadius: 3, overflow: "hidden" }}>
                    <View style={{
                      height: "100%",
                      width: `${t.percentage}%` as any,
                      backgroundColor: t.percentage >= 70 ? "#16A34A" : t.percentage >= 40 ? "#D97706" : "#DC2626",
                      borderRadius: 3,
                    }} />
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Strengths */}
          {strong.length > 0 && (
            <View style={{ backgroundColor: "#F0FDF4", borderRadius: 16, borderWidth: 1, borderColor: "#BBF7D0", padding: 14 }}>
              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: "#16A34A", marginBottom: 8 }}>✅ Your Strengths</Text>
              {strong.map(t => (
                <Text key={t.topic} style={{ fontSize: 13, color: "#166534", fontFamily: "Inter_400Regular", marginBottom: 3 }}>
                  • {t.topic} ({t.percentage}%)
                </Text>
              ))}
            </View>
          )}

          {/* Weak areas */}
          {weak.length > 0 && (
            <View style={{ backgroundColor: "#FEF2F2", borderRadius: 16, borderWidth: 1, borderColor: "#FECACA", padding: 14 }}>
              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: "#DC2626", marginBottom: 8 }}>⚠️ Focus Areas</Text>
              {weak.map(t => (
                <Text key={t.topic} style={{ fontSize: 13, color: "#991B1B", fontFamily: "Inter_400Regular", marginBottom: 3 }}>
                  • {t.topic} — needs more practice
                </Text>
              ))}
            </View>
          )}

          {/* Unlock banner */}
          <View style={{ backgroundColor: Colors.light.forest, borderRadius: 18, padding: 18, gap: 10 }}>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" }}>🚀 Unlock Your Full Potential</Text>
            <Text style={{ fontSize: 13, color: "rgba(255,255,255,0.65)", lineHeight: 18 }}>
              Create a free Eden account to get Socratic AI chat, unlimited practice, personalised study plans, and detailed progress tracking.
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
              {["AI doubt solver", "Exam papers", "Study planner", "Progress tracker"].map(f => (
                <View key={f} style={{ backgroundColor: "rgba(0,168,107,0.2)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: "rgba(0,168,107,0.3)" }}>
                  <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.8)", fontFamily: "Inter_500Medium" }}>✓ {f}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* CTA buttons */}
      <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border, padding: 16, paddingBottom: botPad + 12, gap: 10 }}>
        <Pressable
          onPress={goSignup}
          style={({ pressed }) => ({
            backgroundColor: Colors.light.tint,
            borderRadius: 16,
            height: 52,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Create Free Account</Text>
        </Pressable>
        <Pressable
          onPress={goLogin}
          style={({ pressed }) => ({
            height: 44,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted }}>
            Already have an account? <Text style={{ color: C.tint, fontFamily: "Inter_600SemiBold" }}>Sign in</Text>
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

// ─── Main Guest Quiz Screen ───────────────────────────────────────────────────
export default function GuestQuizScreen() {
  const [step, setStep] = useState<Step>("select");
  const [cls, setCls] = useState("");
  const [subject, setSubject] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [result, setResult] = useState<ResultData | null>(null);
  const [error, setError] = useState("");
  const guestId = useRef(genGuestId());

  async function handleStart(selectedCls: string, selectedSubject: string) {
    setCls(selectedCls);
    setSubject(selectedSubject);
    setStep("loading");
    setError("");
    try {
      const res = await fetch(
        `${getApiUrl()}api/guest/diagnostic-questions?class=${encodeURIComponent(selectedCls)}&subject=${encodeURIComponent(selectedSubject)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to generate quiz");
      setQuestions(data);
      setStep("quiz");
    } catch (e: any) {
      setError(e.message ?? "Failed to load quiz. Please try again.");
      setStep("select");
    }
  }

  function handleComplete(data: ResultData) {
    setResult(data);
    setStep("results");
  }

  if (step === "loading") return <LoadingStep cls={cls} subject={subject} />;
  if (step === "quiz" && questions.length > 0) {
    return (
      <QuizStep
        questions={questions}
        cls={cls}
        subject={subject}
        guestId={guestId.current}
        onComplete={handleComplete}
      />
    );
  }
  if (step === "results" && result) {
    return <ResultsStep result={result} cls={cls} subject={subject} guestId={guestId.current} />;
  }

  return <SelectStep onStart={handleStart} />;
}
