import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { fetch as expoFetch } from "expo/fetch";
import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Markdown from "react-native-markdown-display";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";
import { SpringButton } from "@/components/SpringButton";
import { GlassCard } from "@/components/GlassCard";
import { Confetti } from "@/components/Confetti";
import { EmojiLoader } from "@/components/EmojiLoader";
import { ProfileAvatar } from "@/components/ProfileAvatar";

type PlanDay = {
  date: string;
  subject: string;
  topic: string;
  tip?: string;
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

interface StrategyMessage {
  role: "user" | "assistant";
  content: string;
  ts: number;
}

const SUBJECTS = ["Mathematics", "Physics", "Chemistry", "Biology", "English", "Accountancy", "Economics", "History", "Geography"];
const HOURS = ["1", "1.5", "2", "2.5", "3"];

const STRATEGY_STARTERS = [
  "Help me improve my study plan",
  "I'm struggling with a subject, help me",
  "Make a revision schedule for my exam",
  "What should I focus on this week?",
];

function defaultExamDate() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split("T")[0];
}

function AnimatedDots({ C }: { C: any }) {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animate = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay(600 - delay),
        ])
      );
    const a1 = animate(dot1, 0);
    const a2 = animate(dot2, 200);
    const a3 = animate(dot3, 400);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, []);

  return (
    <View style={{ flexDirection: "row", gap: 5, paddingVertical: 6 }}>
      {[dot1, dot2, dot3].map((dot, i) => (
        <Animated.View
          key={i}
          style={{
            width: 7, height: 7, borderRadius: 3.5,
            backgroundColor: C.tint,
            opacity: dot,
            transform: [{ translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
          }}
        />
      ))}
    </View>
  );
}

export default function PlannerScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = useColors();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [examDate, setExamDate] = useState(defaultExamDate());
  const [targetSubject, setTargetSubject] = useState("Mathematics");
  const [dailyHours, setDailyHours] = useState("2");
  const [error, setError] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);

  // Strategy chat state
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState<StrategyMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [applying, setApplying] = useState(false);
  const [modalHeaderHeight, setModalHeaderHeight] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const chatInputRef = useRef<TextInput>(null);
  const onModalHeaderLayout = useCallback((e: LayoutChangeEvent) => {
    setModalHeaderHeight(e.nativeEvent.layout.height);
  }, []);

  useEffect(() => { fetchPlan(); }, [student?.id]);

  async function fetchPlan() {
    if (!student) return;
    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan`);
      if (res.ok) setPlan(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  async function generatePlan() {
    setError("");
    if (!student) { setError("You need to be logged in."); return; }
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!examDate.trim() || !dateRegex.test(examDate.trim())) {
      setError("Please enter a valid exam date like 2026-05-15");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examDate: examDate.trim(), targetSubject, dailyHours: parseFloat(dailyHours) || 2 }),
      });
      if (res.ok) {
        setPlan(await res.json());
        setShowCreate(false);
        setShowConfetti(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.error || `Server error (${res.status}).`);
      }
    } catch { setError("Network error. Please try again."); }
    setGenerating(false);
  }

  async function deletePlan() {
    if (!student || !plan) return;
    const confirmed = Platform.OS === "web"
      ? window.confirm("Delete this study plan?")
      : true;
    if (!confirmed) return;
    setDeleting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan`, { method: "DELETE" });
      setPlan(null);
    } catch {}
    setDeleting(false);
  }

  async function toggleDay(index: number, completed: boolean) {
    if (!student || !plan) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlan(prev => prev ? { ...prev, days: prev.days.map((d, i) => i === index ? { ...d, completed } : d) } : prev);
    if (completed) {
      setShowConfetti(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    try {
      await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan/days/${index}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      });
    } catch {}
  }

  async function applyStrategy() {
    if (!student || messages.length === 0 || applying || isStreaming) return;
    setApplying(true);
    const history = messages.map(m => ({ role: m.role, content: m.content }));
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/study-plan/apply-strategy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationHistory: history }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");

      const { added = [], clashes = [], overloaded = [], message: msg } = data;

      let resultText = "";
      if (msg && added.length === 0) {
        resultText = `ℹ️ ${msg}`;
      } else {
        if (added.length > 0) {
          resultText += `✅ **${added.length} task${added.length > 1 ? "s" : ""} added to your plan:**\n${added.map((t: any) => `• ${t.subject} – ${t.topic} (${t.date}, ${t.durationMinutes} min)`).join("\n")}\n\n`;
        }
        if (clashes.length > 0) {
          resultText += `⚠️ **${clashes.length} skipped (already in plan):**\n${clashes.map((c: string) => `• ${c}`).join("\n")}\n\n`;
        }
        if (overloaded.length > 0) {
          resultText += `🚨 **${overloaded.length} skipped (daily time limit exceeded):**\n${overloaded.map((o: string) => `• ${o}`).join("\n")}\n\nConsider spreading these tasks across more days or increasing your daily study hours.`;
        }
        if (!resultText) resultText = "ℹ️ No specific tasks were found in this conversation yet. Keep chatting to get a day-by-day plan!";
      }

      setMessages(prev => [...prev, { role: "assistant", content: resultText.trim(), ts: Date.now() }]);
      scrollRef.current?.scrollToEnd({ animated: true });

      if (added.length > 0 && data.plan) {
        setPlan(data.plan);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setShowConfetti(true);
      }
    } catch (e: any) {
      setMessages(prev => [...prev, { role: "assistant", content: `❌ Could not apply the plan: ${e?.message ?? "Unknown error"}. Please try again.`, ts: Date.now() }]);
    } finally {
      setApplying(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  const sendStrategyMessage = useCallback(async (text: string) => {
    if (!text.trim() || isStreaming || !student?.id) return;
    const userMsg = text.trim();
    setChatInput("");

    const newHistory = [...messages, { role: "user" as const, content: userMsg, ts: Date.now() }];
    setMessages(newHistory);
    setIsStreaming(true);

    const assistantMsg: StrategyMessage = { role: "assistant", content: "", ts: Date.now() };
    setMessages(prev => [...prev, assistantMsg]);

    try {
      const history = newHistory.slice(-12).map(m => ({ role: m.role, content: m.content }));
      const response = await expoFetch(`${getApiUrl()}api/eden/students/${student.id}/strategy-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ messages: history.slice(0, -1), userMessage: userMsg }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No stream");

      let fullText = "";
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.done || data.error) continue;
            if (data.text) {
              fullText += data.text;
              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { ...updated[updated.length - 1], content: fullText };
                return updated;
              });
              scrollRef.current?.scrollToEnd({ animated: true });
            }
          } catch {}
        }
      }
    } catch {
      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1] = { ...updated[updated.length - 1], content: "Sorry, something went wrong. Please try again." };
        return updated;
      });
    } finally {
      setIsStreaming(false);
    }
  }, [messages, isStreaming, student?.id]);

  const today = new Date().toISOString().split("T")[0];
  const completedCount = plan?.days.filter(d => d.completed).length ?? 0;
  const totalCount = plan?.days.length ?? 0;

  const mdStyles = {
    body: { color: C.text, fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 22 },
    strong: { fontFamily: "Inter_700Bold", color: C.text },
    heading2: { fontFamily: "Inter_700Bold", color: C.text, fontSize: 16, marginTop: 8, marginBottom: 4 },
    heading3: { fontFamily: "Inter_600SemiBold", color: C.text, fontSize: 14, marginTop: 6, marginBottom: 2 },
    code_block: { backgroundColor: C.backgroundSecondary, padding: 8, borderRadius: 8, fontFamily: "Inter_400Regular", fontSize: 13, color: C.textSecondary },
    code_inline: { backgroundColor: C.backgroundSecondary, paddingHorizontal: 4, borderRadius: 4, fontFamily: "Inter_400Regular", color: C.tint },
    blockquote: { backgroundColor: C.successLight, borderLeftWidth: 3, borderLeftColor: C.tint, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
    paragraph: { marginTop: 0, marginBottom: 4, color: C.text },
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <Confetti visible={showConfetti} onDone={() => setShowConfetti(false)} />

      {/* Header */}
      <GlassCard borderRadius={0} borderWidth={0} style={{ paddingTop: topPad + 12, paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View>
          <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 }}>Study Planner</Text>
          {plan && <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 }}>{completedCount}/{totalCount} days complete</Text>}
        </View>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          {plan && (
            <SpringButton
              onPress={deletePlan}
              disabled={deleting}
              style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: C.urgentLight, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.urgent + "30" }}
            >
              <Feather name="trash-2" size={17} color={C.urgent} />
            </SpringButton>
          )}
          <SpringButton
            onPress={() => { setShowCreate(!showCreate); setError(""); }}
            style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.tint + "30" }}
          >
            <Feather name={showCreate ? "x" : "plus"} size={18} color={C.tint} />
          </SpringButton>
          <ProfileAvatar size={36} onLight />
        </View>
      </GlassCard>

      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {/* Create form */}
        {showCreate && (
          <GlassCard style={{ margin: 16, padding: 20 }} intensity={35}>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 18 }}>Create Study Plan</Text>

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

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Focus Subject</Text>
              <View style={styles.chipRow}>
                {SUBJECTS.map(s => (
                  <SpringButton key={s} scaleDown={0.9}
                    style={[styles.chip, { backgroundColor: targetSubject === s ? C.tint : C.backgroundSecondary, borderColor: targetSubject === s ? C.tint : C.border }]}
                    onPress={() => setTargetSubject(s)}>
                    <Text style={[styles.chipText, { color: targetSubject === s ? "#fff" : C.textSecondary }]}>{s}</Text>
                  </SpringButton>
                ))}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: C.textSecondary }]}>Daily Study Hours</Text>
              <View style={[styles.chipRow, { flexWrap: "nowrap" }]}>
                {HOURS.map(h => (
                  <SpringButton key={h} scaleDown={0.88}
                    style={[styles.chip, { backgroundColor: dailyHours === h ? C.tint : C.backgroundSecondary, borderColor: dailyHours === h ? C.tint : C.border, flex: 1, alignItems: "center" }]}
                    onPress={() => setDailyHours(h)}>
                    <Text style={[styles.chipText, { color: dailyHours === h ? "#fff" : C.textSecondary }]}>{h}h</Text>
                  </SpringButton>
                ))}
              </View>
            </View>

            {error.length > 0 && (
              <View style={[styles.errorBox, { backgroundColor: C.urgentLight, borderColor: C.urgent + "40" }]}>
                <Feather name="alert-circle" size={14} color={C.urgent} />
                <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.urgent, flex: 1 }}>{error}</Text>
              </View>
            )}

            <SpringButton
              style={[styles.genBtn, { backgroundColor: C.tint, opacity: generating ? 0.7 : 1 }]}
              onPress={generatePlan}
              disabled={generating}
              scaleDown={0.96}
            >
              {generating
                ? <EmojiLoader message="Building your plan..." emojis={["📅", "📚", "🧠", "✏️", "🎯"]} size={28} />
                : <><Feather name="zap" size={16} color="#fff" /><Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Generate Plan</Text></>
              }
            </SpringButton>
          </GlassCard>
        )}

        {loading ? (
          <View style={{ flex: 1, height: 300 }}>
            <EmojiLoader message="Loading your plan..." emojis={["📅", "📚", "🗓️", "✏️", "🎯"]} />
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
            {/* Progress card */}
            <GlassCard style={{ margin: 16, padding: 20 }} intensity={25}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text }}>Plan Progress</Text>
                <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.tint }}>{completedCount}/{totalCount}</Text>
              </View>
              <View style={{ height: 8, backgroundColor: C.borderLight, borderRadius: 4, overflow: "hidden" }}>
                <View style={{ height: "100%", backgroundColor: C.tint, borderRadius: 4, width: totalCount > 0 ? `${(completedCount / totalCount) * 100}%` : "0%" }} />
              </View>
              {plan.examDate && (
                <Text style={{ fontSize: 12, color: C.textMuted, fontFamily: "Inter_400Regular", marginTop: 8 }}>
                  🎯 {plan.targetSubject} · Exam on {plan.examDate}
                </Text>
              )}
            </GlassCard>

            {plan.days.map((day, idx) => {
              const isToday = day.date === today;
              return (
                <SpringButton
                  key={idx}
                  onPress={() => toggleDay(idx, !day.completed)}
                  scaleDown={0.97}
                  style={[
                    styles.dayCard,
                    { backgroundColor: C.surface, borderColor: isToday ? C.tint : C.border },
                    day.completed && { opacity: 0.55, backgroundColor: C.backgroundSecondary },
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
                      {day.completed && (
                        <View style={{ backgroundColor: C.successLight, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                          <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: C.tint }}>Done ✓</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text }}>{day.subject}</Text>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary }}>{day.topic}</Text>
                    {day.tip && <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.tint, marginTop: 2 }}>💡 {day.tip}</Text>}
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                      <Feather name="clock" size={11} color={C.textMuted} />
                      <Text style={{ fontSize: 11, color: C.textMuted, fontFamily: "Inter_400Regular" }}>{day.durationMinutes} min</Text>
                    </View>
                  </View>
                </SpringButton>
              );
            })}
          </>
        )}
      </ScrollView>

      {/* AI Assistant FAB */}
      <SpringButton
        onPress={() => setShowChat(true)}
        scaleDown={0.92}
        style={{
          position: "absolute",
          bottom: botPad + 72,
          right: 20,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: C.tint,
          paddingHorizontal: 18,
          paddingVertical: 13,
          borderRadius: 28,
          shadowColor: C.tint,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.35,
          shadowRadius: 12,
          elevation: 8,
        }}
      >
        <Feather name="compass" size={18} color="#fff" />
        <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Ask AI</Text>
      </SpringButton>

      {/* Strategy Chat Modal */}
      <Modal
        visible={showChat}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowChat(false)}
      >
        <View style={{ flex: 1, backgroundColor: C.background }}>
          {/* Modal Header */}
          <View
            onLayout={onModalHeaderLayout}
            style={{
              paddingTop: Platform.OS === "ios" ? 20 : 32,
              paddingHorizontal: 20,
              paddingBottom: 14,
              backgroundColor: C.surface,
              borderBottomWidth: 0.5,
              borderBottomColor: C.border,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.tint + "20", alignItems: "center", justifyContent: "center", marginRight: 10 }}>
              <Feather name="compass" size={18} color={C.tint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text }}>AI Study Assistant</Text>
              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Adjust your plan, ask for strategies</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {messages.length > 0 && (
                <>
                  <Pressable
                    onPress={applyStrategy}
                    disabled={applying || isStreaming}
                    hitSlop={8}
                    style={({ pressed }) => ({
                      opacity: applying || isStreaming ? 0.5 : pressed ? 0.8 : 1,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: C.tint,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                    })}
                  >
                    {applying
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Feather name="check-circle" size={14} color="#fff" />
                    }
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#fff" }}>
                      {applying ? "Applying..." : "Apply to Plan"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      if (Platform.OS === "web") {
                        if (!window.confirm("Clear this conversation?")) return;
                        setMessages([]);
                        setChatInput("");
                      } else {
                        Alert.alert("Clear Chat", "Clear this conversation?", [
                          { text: "Cancel", style: "cancel" },
                          { text: "Clear", style: "destructive", onPress: () => { setMessages([]); setChatInput(""); } },
                        ]);
                      }
                    }}
                    hitSlop={8}
                    style={({ pressed }) => ({
                      opacity: pressed ? 0.6 : 1,
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: C.backgroundSecondary,
                      borderWidth: 1,
                      borderColor: C.border,
                      alignItems: "center",
                      justifyContent: "center",
                    })}
                  >
                    <Feather name="rotate-ccw" size={14} color={C.textMuted} />
                  </Pressable>
                </>
              )}
              <Pressable
                onPress={() => setShowChat(false)}
                hitSlop={8}
                style={({ pressed }) => ({
                  opacity: pressed ? 0.6 : 1,
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: C.backgroundSecondary,
                  alignItems: "center",
                  justifyContent: "center",
                })}
              >
                <Feather name="x" size={18} color={C.text} />
              </Pressable>
            </View>
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={modalHeaderHeight}
          >
            <ScrollView
              ref={scrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 16, paddingBottom: 24, flexGrow: 1 }}
              onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="on-drag"
            >
              {messages.length === 0 && (
                <View style={{ flex: 1, paddingTop: 16 }}>
                  <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center", marginBottom: 20, paddingHorizontal: 20 }}>
                    I can help you adjust your study plan, create revision strategies, and give personalised advice.
                  </Text>
                  <View style={{ gap: 10 }}>
                    {STRATEGY_STARTERS.map((s, i) => (
                      <Pressable
                        key={i}
                        onPress={() => sendStrategyMessage(s)}
                        style={({ pressed }) => ({
                          backgroundColor: pressed ? C.tint + "15" : C.surface,
                          borderRadius: 14,
                          padding: 14,
                          borderWidth: 1,
                          borderColor: pressed ? C.tint + "40" : C.border,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                        })}
                      >
                        <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: C.tint + "15", alignItems: "center", justifyContent: "center" }}>
                          <Feather name="chevron-right" size={14} color={C.tint} />
                        </View>
                        <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, flex: 1 }}>{s}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              {messages.map((msg, i) => (
                <View key={i} style={{ marginBottom: 14, alignItems: msg.role === "user" ? "flex-end" : "flex-start" }}>
                  {msg.role === "user" ? (
                    <View style={{ backgroundColor: C.tint, borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "80%" }}>
                      <Text style={{ color: "#fff", fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 }}>{msg.content}</Text>
                    </View>
                  ) : (
                    <View style={{ backgroundColor: C.surface, borderRadius: 18, borderBottomLeftRadius: 4, paddingHorizontal: 16, paddingVertical: 12, maxWidth: "92%", borderWidth: 0.5, borderColor: C.border }}>
                      {msg.content ? (
                        <Markdown style={mdStyles as any}>{msg.content}</Markdown>
                      ) : (
                        <AnimatedDots C={C} />
                      )}
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>

            <View style={{
              flexDirection: "row",
              alignItems: "flex-end",
              gap: 10,
              paddingHorizontal: 16,
              paddingTop: 10,
              paddingBottom: Math.max(botPad, 20),
              backgroundColor: C.surface,
              borderTopWidth: 0.5,
              borderTopColor: C.border,
            }}>
              <TextInput
                ref={chatInputRef}
                style={{
                  flex: 1,
                  backgroundColor: C.backgroundSecondary,
                  borderRadius: 22,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  fontSize: 14,
                  fontFamily: "Inter_400Regular",
                  color: C.text,
                  borderWidth: 1,
                  borderColor: C.border,
                  maxHeight: 120,
                  minHeight: 44,
                }}
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="Ask about your study plan..."
                placeholderTextColor={C.textMuted}
                multiline
                onSubmitEditing={() => sendStrategyMessage(chatInput)}
              />
              <Pressable
                onPress={() => sendStrategyMessage(chatInput)}
                disabled={!chatInput.trim() || isStreaming}
                style={({ pressed }) => ({
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: chatInput.trim() && !isStreaming ? C.tint : C.border,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                {isStreaming ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Feather name="send" size={18} color={chatInput.trim() ? "#fff" : C.textMuted} />
                )}
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldGroup: { gap: 8, marginBottom: 16 },
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.3 },
  input: { height: 50, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 14, fontSize: 15, fontFamily: "Inter_400Regular" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1.5 },
  chipText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  errorBox: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 14 },
  genBtn: { borderRadius: 14, height: 50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  empty: { alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 12, paddingHorizontal: 40 },
  emptyIcon: { width: 72, height: 72, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyDesc: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  dayCard: { flexDirection: "row", alignItems: "flex-start", borderRadius: 16, padding: 14, marginHorizontal: 16, marginBottom: 10, gap: 12, borderWidth: 1.5 },
  dayCheck: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: "center", justifyContent: "center", marginTop: 2 },
});
