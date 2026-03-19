import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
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

const SUBJECTS = ["Maths", "Science", "English", "Hindi", "Social Science"];
const YEARS_OPTIONS = [
  { label: "3 years", value: 3 },
  { label: "5 years", value: 5 },
  { label: "8 years", value: 8 },
  { label: "10 years", value: 10 },
];
const CLASSES = ["6", "7", "8", "9"];

type TopicFreq = { topic: string; frequency: number; avgMarks: number; trend: string };
type ChapterWeight = { chapter: string; weightagePercent: number; mustStudy: boolean };
type QTypeBreakdown = { type: string; percentage: number };
type PredictedQ = {
  question: string;
  marks: number;
  topic: string;
  chapter: string;
  likelihood: "very_likely" | "likely" | "possible";
  frequency: string;
  hint: string;
};
type ExamStrategy = {
  mustDoTopics: string[];
  skipIfShortOnTime: string[];
  lastMinuteTips: string[];
  expectedDifficulty: string;
};
type PredictorResult = {
  analysis: {
    totalQuestionsAnalyzed: number;
    examYearsAnalyzed: string;
    topFrequentTopics: TopicFreq[];
    chapterWeightage: ChapterWeight[];
    questionTypeBreakdown: QTypeBreakdown[];
  };
  predictedQuestions: PredictedQ[];
  examStrategy: ExamStrategy;
  class: string;
  subject: string;
  yearsBack: number;
};

const LIKELIHOOD_CONFIG = {
  very_likely: { label: "Very Likely", color: "#E84545", icon: "alert-triangle" },
  likely: { label: "Likely", color: "#F5A623", icon: "trending-up" },
  possible: { label: "Possible", color: "#00A86B", icon: "check-circle" },
};

function LikelihoodBadge({ likelihood, C }: { likelihood: string; C: any }) {
  const cfg = LIKELIHOOD_CONFIG[likelihood as keyof typeof LIKELIHOOD_CONFIG] ?? LIKELIHOOD_CONFIG.possible;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: cfg.color + "18", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: cfg.color + "40" }}>
      <Feather name={cfg.icon as any} size={10} color={cfg.color} />
      <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: cfg.color }}>{cfg.label}</Text>
    </View>
  );
}

export default function ExamPredictorScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = useColors();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [selectedSubject, setSelectedSubject] = useState("Maths");
  const [selectedClass, setSelectedClass] = useState(student?.class ?? "8");
  const [selectedYears, setSelectedYears] = useState(8);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictorResult | null>(null);
  const [error, setError] = useState("");
  const [expandedQ, setExpandedQ] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"questions" | "analysis" | "strategy">("questions");

  async function runPredictor() {
    if (!student) return;
    setError("");
    setResult(null);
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
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.error ?? "Failed to generate prediction. Try again.");
      }
    } catch (e) {
      setError("Network error — check your connection.");
    }
    setLoading(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ paddingTop: topPad + 4, paddingHorizontal: 20, paddingBottom: 14, backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Pressable
          onPress={() => router.back()}
          style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.backgroundSecondary, alignItems: "center", justifyContent: "center" }}
        >
          <Feather name="arrow-left" size={18} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.3 }}>Exam Predictor</Text>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>AI-powered CBSE PYQ analysis</Text>
        </View>
        <View style={{ backgroundColor: C.urgentLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: C.urgent + "30" }}>
          <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: C.urgent }}>BETA</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        {/* Setup card */}
        {!result && (
          <View style={[styles.card, { margin: 16, backgroundColor: C.surface, borderColor: C.border }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.urgentLight, alignItems: "center", justifyContent: "center" }}>
                <Feather name="target" size={22} color={C.urgent} />
              </View>
              <View>
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text }}>Predict Your Exam</Text>
                <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>AI analyses CBSE PYQs to find likely questions</Text>
              </View>
            </View>

            {/* Class */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Class</Text>
              <View style={styles.chipRow}>
                {CLASSES.map(c => (
                  <Pressable
                    key={c}
                    style={[styles.chip, { backgroundColor: selectedClass === c ? C.tint : C.backgroundSecondary, borderColor: selectedClass === c ? C.tint : C.border }]}
                    onPress={() => setSelectedClass(c)}
                  >
                    <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: selectedClass === c ? "#fff" : C.textSecondary }}>Class {c}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Subject */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Subject</Text>
              <View style={styles.chipRow}>
                {SUBJECTS.map(s => (
                  <Pressable
                    key={s}
                    style={[styles.chip, { backgroundColor: selectedSubject === s ? C.tint : C.backgroundSecondary, borderColor: selectedSubject === s ? C.tint : C.border }]}
                    onPress={() => setSelectedSubject(s)}
                  >
                    <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: selectedSubject === s ? "#fff" : C.textSecondary }}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Years */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Analyse Previous</Text>
              <View style={styles.chipRow}>
                {YEARS_OPTIONS.map(opt => (
                  <Pressable
                    key={opt.value}
                    style={[styles.chip, { backgroundColor: selectedYears === opt.value ? C.urgent : C.backgroundSecondary, borderColor: selectedYears === opt.value ? C.urgent : C.border }]}
                    onPress={() => setSelectedYears(opt.value)}
                  >
                    <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: selectedYears === opt.value ? "#fff" : C.textSecondary }}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Disclaimer */}
            <View style={{ flexDirection: "row", gap: 8, backgroundColor: C.blueLight, padding: 12, borderRadius: 12, marginBottom: 16 }}>
              <Feather name="info" size={14} color={C.blue} style={{ marginTop: 1 }} />
              <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: C.blue, lineHeight: 17 }}>
                Predictions are based on AI analysis of CBSE PYQ patterns. Actual exam questions may vary. Use this for revision guidance only.
              </Text>
            </View>

            {/* Error */}
            {error.length > 0 && (
              <View style={{ flexDirection: "row", gap: 8, backgroundColor: C.urgentLight, padding: 12, borderRadius: 12, marginBottom: 14, borderWidth: 1, borderColor: C.urgent + "30" }}>
                <Feather name="alert-circle" size={14} color={C.urgent} style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: C.urgent }}>{error}</Text>
              </View>
            )}

            {/* Generate button */}
            <Pressable
              style={[styles.genBtn, { backgroundColor: loading ? C.gray400 : C.urgent }]}
              onPress={runPredictor}
              disabled={loading}
            >
              {loading ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Analysing {selectedYears} years of PYQs...</Text>
                </View>
              ) : (
                <>
                  <Feather name="target" size={18} color="#fff" />
                  <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Predict Exam Questions</Text>
                </>
              )}
            </Pressable>
          </View>
        )}

        {/* Results */}
        {result && (
          <>
            {/* Result header */}
            <View style={{ margin: 16, backgroundColor: C.urgent, borderRadius: 20, padding: 20 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
                <View>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.7)", marginBottom: 4 }}>
                    Class {result.class} · {result.subject}
                  </Text>
                  <Text style={{ fontSize: 20, fontFamily: "Inter_700Bold", color: "#fff" }}>
                    {result.predictedQuestions.length} Questions Predicted
                  </Text>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.8)", marginTop: 4 }}>
                    Based on {result.analysis.examYearsAnalyzed} CBSE papers
                  </Text>
                </View>
                <View style={{ backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 12, padding: 10, alignItems: "center" }}>
                  <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff" }}>{result.analysis.totalQuestionsAnalyzed}</Text>
                  <Text style={{ fontSize: 10, color: "rgba(255,255,255,0.8)", fontFamily: "Inter_400Regular" }}>Qs analysed</Text>
                </View>
              </View>

              {/* Tabs */}
              <View style={{ flexDirection: "row", backgroundColor: "rgba(0,0,0,0.2)", borderRadius: 12, padding: 3, gap: 3 }}>
                {(["questions", "analysis", "strategy"] as const).map(tab => (
                  <Pressable
                    key={tab}
                    style={{ flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: activeTab === tab ? "rgba(255,255,255,0.25)" : "transparent", alignItems: "center" }}
                    onPress={() => setActiveTab(tab)}
                  >
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#fff", textTransform: "capitalize" }}>
                      {tab === "questions" ? "Predictions" : tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Reset button */}
            <Pressable
              style={{ marginHorizontal: 16, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: C.backgroundSecondary, borderRadius: 12, borderWidth: 1, borderColor: C.border, alignSelf: "flex-start" }}
              onPress={() => { setResult(null); setError(""); }}
            >
              <Feather name="refresh-cw" size={14} color={C.textMuted} />
              <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.textMuted }}>New prediction</Text>
            </Pressable>

            {/* Predicted Questions Tab */}
            {activeTab === "questions" && (
              <View style={{ paddingHorizontal: 16, gap: 12 }}>
                {result.predictedQuestions.map((q, idx) => {
                  const isExpanded = expandedQ === idx;
                  const cfg = LIKELIHOOD_CONFIG[q.likelihood] ?? LIKELIHOOD_CONFIG.possible;
                  return (
                    <Pressable
                      key={idx}
                      style={[styles.card, { backgroundColor: C.surface, borderColor: isExpanded ? cfg.color + "60" : C.border, borderWidth: isExpanded ? 2 : 1 }]}
                      onPress={() => setExpandedQ(isExpanded ? null : idx)}
                    >
                      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 8 }}>
                        <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: cfg.color + "18", alignItems: "center", justifyContent: "center", marginTop: 2 }}>
                          <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: cfg.color }}>Q{idx + 1}</Text>
                        </View>
                        <View style={{ flex: 1, gap: 6 }}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <LikelihoodBadge likelihood={q.likelihood} C={C} />
                            <View style={{ backgroundColor: C.backgroundSecondary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                              <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: C.textMuted }}>{q.marks} mark{q.marks > 1 ? "s" : ""}</Text>
                            </View>
                            <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: C.textMuted }}>{q.frequency}</Text>
                          </View>
                          <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, lineHeight: 20 }}>{q.question}</Text>
                        </View>
                        <Feather name={isExpanded ? "chevron-up" : "chevron-down"} size={16} color={C.textMuted} style={{ marginTop: 4 }} />
                      </View>

                      {isExpanded && (
                        <>
                          <View style={{ height: 1, backgroundColor: C.borderLight, marginBottom: 12 }} />
                          <View style={{ gap: 8 }}>
                            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                              <Feather name="book" size={13} color={C.textMuted} />
                              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{q.chapter}</Text>
                              <Text style={{ color: C.borderLight }}>·</Text>
                              <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary }}>{q.topic}</Text>
                            </View>
                            <View style={{ flexDirection: "row", gap: 8, backgroundColor: C.warnLight, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: C.warn + "30" }}>
                              <Feather name="zap" size={13} color={C.warn} style={{ marginTop: 1 }} />
                              <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: C.warn, lineHeight: 17 }}>{q.hint}</Text>
                            </View>
                          </View>
                        </>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* Analysis Tab */}
            {activeTab === "analysis" && (
              <View style={{ paddingHorizontal: 16, gap: 16 }}>
                {/* Top topics */}
                <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <Text style={[styles.sectionTitle, { color: C.text }]}>Most Frequent Topics</Text>
                  {result.analysis.topFrequentTopics.map((t, i) => (
                    <View key={i} style={{ paddingVertical: 10, borderBottomWidth: i < result.analysis.topFrequentTopics.length - 1 ? 1 : 0, borderBottomColor: C.borderLight, gap: 6 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, flex: 1 }}>{t.topic}</Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          {t.trend === "increasing" && <Feather name="trending-up" size={13} color={C.urgent} />}
                          {t.trend === "stable" && <Feather name="minus" size={13} color={C.warn} />}
                          {t.trend === "decreasing" && <Feather name="trending-down" size={13} color={C.textMuted} />}
                          <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: C.tint }}>{t.frequency}×</Text>
                        </View>
                      </View>
                      <View style={{ height: 5, backgroundColor: C.gray100, borderRadius: 3, overflow: "hidden" }}>
                        <View style={{ height: "100%", backgroundColor: C.urgent, borderRadius: 3, width: `${Math.min(100, t.frequency * 10)}%` as any }} />
                      </View>
                      <Text style={{ fontSize: 11, color: C.textMuted, fontFamily: "Inter_400Regular" }}>Avg {t.avgMarks} marks per appearance</Text>
                    </View>
                  ))}
                </View>

                {/* Chapter weightage */}
                <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <Text style={[styles.sectionTitle, { color: C.text }]}>Chapter Weightage</Text>
                  {result.analysis.chapterWeightage.map((ch, i) => (
                    <View key={i} style={{ paddingVertical: 10, borderBottomWidth: i < result.analysis.chapterWeightage.length - 1 ? 1 : 0, borderBottomColor: C.borderLight, gap: 6 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        {ch.mustStudy && <Feather name="star" size={12} color={C.urgent} />}
                        <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{ch.chapter}</Text>
                        <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: ch.mustStudy ? C.urgent : C.textMuted }}>{ch.weightagePercent}%</Text>
                      </View>
                      <View style={{ height: 5, backgroundColor: C.gray100, borderRadius: 3, overflow: "hidden" }}>
                        <View style={{ height: "100%", backgroundColor: ch.mustStudy ? C.urgent : C.textMuted, borderRadius: 3, opacity: 0.7, width: `${ch.weightagePercent}%` as any }} />
                      </View>
                    </View>
                  ))}
                </View>

                {/* Question types */}
                <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <Text style={[styles.sectionTitle, { color: C.text }]}>Question Type Breakdown</Text>
                  <View style={{ gap: 10 }}>
                    {result.analysis.questionTypeBreakdown.map((qt, i) => (
                      <View key={i} style={{ gap: 4 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                          <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.text }}>{qt.type}</Text>
                          <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: C.tint }}>{qt.percentage}%</Text>
                        </View>
                        <View style={{ height: 6, backgroundColor: C.gray100, borderRadius: 3, overflow: "hidden" }}>
                          <View style={{ height: "100%", backgroundColor: C.tint, borderRadius: 3, width: `${qt.percentage}%` as any }} />
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            )}

            {/* Strategy Tab */}
            {activeTab === "strategy" && (
              <View style={{ paddingHorizontal: 16, gap: 16 }}>
                {/* Must do */}
                <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
                    <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: C.urgentLight, alignItems: "center", justifyContent: "center" }}>
                      <Feather name="star" size={16} color={C.urgent} />
                    </View>
                    <Text style={[styles.sectionTitle, { color: C.text, marginBottom: 0 }]}>Must-Study Topics</Text>
                  </View>
                  {result.examStrategy.mustDoTopics.map((t, i) => (
                    <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: i < result.examStrategy.mustDoTopics.length - 1 ? 1 : 0, borderBottomColor: C.borderLight }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.urgent }} />
                      <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, flex: 1 }}>{t}</Text>
                    </View>
                  ))}
                </View>

                {/* Skip if short */}
                <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
                    <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: C.warnLight, alignItems: "center", justifyContent: "center" }}>
                      <Feather name="clock" size={16} color={C.warn} />
                    </View>
                    <Text style={[styles.sectionTitle, { color: C.text, marginBottom: 0 }]}>Low Priority (if short on time)</Text>
                  </View>
                  {result.examStrategy.skipIfShortOnTime.map((t, i) => (
                    <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: i < result.examStrategy.skipIfShortOnTime.length - 1 ? 1 : 0, borderBottomColor: C.borderLight }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.warn }} />
                      <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, flex: 1 }}>{t}</Text>
                    </View>
                  ))}
                </View>

                {/* Last minute tips */}
                <View style={{ backgroundColor: C.successLight, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: C.tint + "30", gap: 12 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Feather name="feather" size={18} color={C.tint} />
                    <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.tintDark }}>Eden's Last-Minute Tips</Text>
                  </View>
                  {result.examStrategy.lastMinuteTips.map((tip, i) => (
                    <View key={i} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                      <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.tint }}>{i + 1}.</Text>
                      <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", color: C.tintDark, lineHeight: 20 }}>{tip}</Text>
                    </View>
                  ))}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                    <Feather name="bar-chart-2" size={13} color={C.textMuted} />
                    <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.textMuted, textTransform: "capitalize" }}>
                      Expected difficulty: {result.examStrategy.expectedDifficulty}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </>
        )}

        {/* Loading state */}
        {loading && (
          <View style={{ padding: 40, alignItems: "center", gap: 16 }}>
            <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: C.urgentLight, alignItems: "center", justifyContent: "center" }}>
              <ActivityIndicator color={C.urgent} size="large" />
            </View>
            <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.text }}>Analysing {selectedYears} years of CBSE PYQs...</Text>
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center" }}>
              Finding patterns in Class {selectedClass} {selectedSubject} question papers. This takes a few seconds.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
  },
  fieldGroup: { gap: 10, marginBottom: 18 },
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.3 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  genBtn: {
    borderRadius: 14,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.2,
    marginBottom: 12,
  },
});
