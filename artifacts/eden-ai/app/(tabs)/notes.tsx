import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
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
import { SpringButton } from "@/components/SpringButton";
import { GlassCard } from "@/components/GlassCard";
import { Confetti } from "@/components/Confetti";

type SmartNote = {
  id: number;
  subject: string;
  topic: string;
  content: string;
  keyTerms: string[];
  createdAt: string;
};

const ALL_SUBJECTS = ["All", "Maths", "Science", "English", "Hindi", "Social Science"];
const SUBJECTS = ALL_SUBJECTS.slice(1);

const SECTION_HEADERS = [
  "OVERVIEW:",
  "KEY CONCEPTS:",
  "FORMULAS & RULES:",
  "DIAGRAM NOTE:",
  "COMMON MISTAKES:",
  "EXAM TIP:",
  "KEY TERMS:",
];

function subjectColor(subject: string): string {
  const map: Record<string, string> = {
    Maths: "#2D6BE4",
    Science: "#00A86B",
    English: "#F5A623",
    Hindi: "#E84545",
    "Social Science": "#9B59B6",
  };
  return map[subject] ?? "#7A9686";
}

function NoteContent({ content, keyTerms, color, C }: {
  content: string;
  keyTerms: string[];
  color: string;
  C: any;
}) {
  const lines = content.split("\n");

  return (
    <View style={{ gap: 2 }}>
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return null;

        const isKeyTermsHeader = trimmed.startsWith("KEY TERMS:");
        if (isKeyTermsHeader) return null;

        const isDiagram = trimmed.startsWith("DIAGRAM NOTE:");
        const isExamTip = trimmed.startsWith("EXAM TIP:");
        const isHeader = SECTION_HEADERS.some(h => trimmed.startsWith(h));
        const isBullet = trimmed.startsWith("•") || trimmed.startsWith("-");

        if (isDiagram) {
          const text = trimmed.replace("DIAGRAM NOTE:", "").trim();
          return (
            <View key={i} style={{ backgroundColor: "#EFF6FF", borderRadius: 12, padding: 12, marginVertical: 8, borderWidth: 1, borderColor: "#BFDBFE", flexDirection: "row", gap: 10 }}>
              <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: "#DBEAFE", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Feather name="image" size={16} color="#2563EB" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: "#2563EB", marginBottom: 4, letterSpacing: 0.5 }}>DIAGRAM TIP</Text>
                <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: "#1E40AF", lineHeight: 19 }}>{text}</Text>
              </View>
            </View>
          );
        }

        if (isExamTip) {
          const text = trimmed.replace("EXAM TIP:", "").trim();
          return (
            <View key={i} style={{ backgroundColor: "#FFFBEB", borderRadius: 12, padding: 12, marginVertical: 8, borderWidth: 1, borderColor: "#FDE68A", flexDirection: "row", gap: 10 }}>
              <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: "#FEF3C7", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Feather name="star" size={16} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: "#D97706", marginBottom: 4, letterSpacing: 0.5 }}>EXAM TIP</Text>
                <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#92400E", lineHeight: 19 }}>{text}</Text>
              </View>
            </View>
          );
        }

        if (isHeader) {
          const label = trimmed.replace(":", "");
          return (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, marginBottom: 6 }}>
              <View style={{ width: 3, height: 14, borderRadius: 2, backgroundColor: color }} />
              <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: color, textTransform: "uppercase", letterSpacing: 0.8 }}>
                {label}
              </Text>
            </View>
          );
        }

        if (isBullet) {
          return (
            <View key={i} style={{ flexDirection: "row", gap: 10, marginBottom: 6, paddingLeft: 4 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color, marginTop: 8, flexShrink: 0 }} />
              <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 21, flex: 1 }}>
                {trimmed.replace(/^[•\-]\s*/, "")}
              </Text>
            </View>
          );
        }

        return (
          <Text key={i} style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 21, marginBottom: 3 }}>
            {trimmed}
          </Text>
        );
      })}

      {/* Key Terms */}
      {keyTerms.length > 0 && (
        <View style={{ marginTop: 16, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 3, height: 14, borderRadius: 2, backgroundColor: color }} />
            <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: color, textTransform: "uppercase", letterSpacing: 0.8 }}>
              Key Terms
            </Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {keyTerms.map((term, i) => (
              <View key={i} style={{ backgroundColor: color + "18", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: color + "30", flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
                <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: color }}>{term}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

export default function NotesScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = useColors();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [notes, setNotes] = useState<SmartNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [showCreate, setShowCreate] = useState(false);
  const [newSubject, setNewSubject] = useState("Maths");
  const [newTopic, setNewTopic] = useState("");
  const [expandedNote, setExpandedNote] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    fetchNotes();
  }, [student]);

  async function fetchNotes() {
    if (!student) return;
    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/notes`);
      if (res.ok) setNotes(await res.json());
    } catch (e) {
      console.error("Fetch notes error:", e);
    }
    setLoading(false);
  }

  async function generateNote() {
    setError("");
    if (!student) { setError("You need to be logged in."); return; }
    if (!newTopic.trim()) {
      setError("Please enter a topic (e.g. Photosynthesis, Fractions, French Revolution).");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: newSubject, topic: newTopic.trim() }),
      });
      if (res.ok) {
        const note = await res.json();
        setNotes(prev => [note, ...prev]);
        setShowCreate(false);
        setNewTopic("");
        setError("");
        setShowConfetti(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.error || `Server error (${res.status}). Try again.`);
      }
    } catch (e: any) {
      setError("Network error — couldn't reach the server. Please try again.");
    }
    setGenerating(false);
  }

  async function deleteNote(id: number) {
    if (!student) return;
    const confirmed = Platform.OS === "web" ? window.confirm("Delete this note?") : true;
    if (!confirmed) return;
    try {
      await fetch(`${getApiUrl()}api/eden/students/${student.id}/notes/${id}`, { method: "DELETE" });
      setNotes(prev => prev.filter(n => n.id !== id));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
  }

  const filtered = selectedSubject === "All" ? notes : notes.filter(n => n.subject === selectedSubject);

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <Confetti visible={showConfetti} onDone={() => setShowConfetti(false)} />

      {/* Header */}
      <GlassCard borderRadius={0} borderWidth={0} style={{ paddingTop: topPad + 12, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 }}>Smart Notes</Text>
        <SpringButton
          onPress={() => { setShowCreate(!showCreate); setError(""); setNewTopic(""); }}
          style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.tint + "30" }}
        >
          <Feather name={showCreate ? "x" : "plus"} size={18} color={C.tint} />
        </SpringButton>
      </GlassCard>

      {/* Subject filter */}
      <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.surface }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {ALL_SUBJECTS.map(s => (
            <SpringButton
              key={s}
              scaleDown={0.92}
              style={[styles.filterChip, { backgroundColor: selectedSubject === s ? C.tint : C.backgroundSecondary, borderColor: selectedSubject === s ? C.tint : C.border }]}
              onPress={() => setSelectedSubject(s)}
            >
              <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: selectedSubject === s ? "#fff" : C.textSecondary }}>{s}</Text>
            </SpringButton>
          ))}
        </ScrollView>
      </View>

      {/* Generate form */}
      {showCreate && (
        <GlassCard style={{ margin: 16, padding: 16 }} intensity={30}>
          <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14 }}>Generate Smart Note</Text>

          <View style={{ gap: 8, marginBottom: 14 }}>
            <Text style={[styles.label, { color: C.textSecondary }]}>Subject</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {SUBJECTS.map(s => (
                  <SpringButton
                    key={s}
                    scaleDown={0.88}
                    style={[styles.chip, { backgroundColor: newSubject === s ? C.tint : C.backgroundSecondary, borderColor: newSubject === s ? C.tint : C.border }]}
                    onPress={() => setNewSubject(s)}
                  >
                    <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: newSubject === s ? "#fff" : C.textSecondary }}>{s}</Text>
                  </SpringButton>
                ))}
              </View>
            </ScrollView>
          </View>

          <View style={{ gap: 8, marginBottom: 14 }}>
            <Text style={[styles.label, { color: C.textSecondary }]}>Topic</Text>
            <TextInput
              style={[styles.topicInput, { backgroundColor: C.backgroundSecondary, borderColor: newTopic.trim() ? C.tint : error ? C.urgent : C.border, color: C.text }]}
              value={newTopic}
              onChangeText={(t) => { setNewTopic(t); if (error) setError(""); }}
              placeholder="e.g. Photosynthesis, Fractions, French Revolution..."
              placeholderTextColor={C.textMuted}
              returnKeyType="done"
              onSubmitEditing={generateNote}
            />
            <Text style={{ fontSize: 11, color: C.textMuted, fontFamily: "Inter_400Regular" }}>
              Be specific — the more precise, the better the notes.
            </Text>
          </View>

          {error.length > 0 && (
            <View style={[styles.errorBox, { backgroundColor: C.urgentLight, borderColor: C.urgent + "40" }]}>
              <Feather name="alert-circle" size={14} color={C.urgent} />
              <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.urgent, flex: 1 }}>{error}</Text>
            </View>
          )}

          <SpringButton
            style={[styles.genBtn, { backgroundColor: generating || !newTopic.trim() ? C.gray400 : C.tint }]}
            onPress={generateNote}
            disabled={generating}
            scaleDown={0.96}
          >
            {generating ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Generating...</Text>
              </View>
            ) : (
              <>
                <Feather name="zap" size={15} color="#fff" />
                <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Generate Note</Text>
              </>
            )}
          </SpringButton>
        </GlassCard>
      )}

      {loading ? (
        <View style={styles.empty}>
          <ActivityIndicator color={C.tint} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: C.backgroundSecondary }]}>
            <Feather name="book-open" size={32} color={C.textMuted} />
          </View>
          <Text style={{ fontSize: 18, fontFamily: "Inter_600SemiBold", color: C.text }}>No notes yet</Text>
          <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center" }}>
            Tap + above and type any topic to generate AI revision notes instantly
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={n => String(n.id)}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 120 }}
          renderItem={({ item: note }) => {
            const color = subjectColor(note.subject);
            const isExpanded = expandedNote === note.id;
            return (
              <SpringButton
                scaleDown={0.98}
                style={[styles.noteCard, { backgroundColor: C.surface, borderColor: isExpanded ? color + "60" : C.border, borderWidth: isExpanded ? 2 : 1.5 }]}
                onPress={() => setExpandedNote(isExpanded ? null : note.id)}
              >
                {/* Note header */}
                <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color, marginTop: 3 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: C.textMuted, textTransform: "uppercase", letterSpacing: 0.5 }}>{note.subject}</Text>
                      <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text, marginTop: 1 }}>{note.topic}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <Feather name={isExpanded ? "chevron-up" : "chevron-down"} size={18} color={C.textMuted} />
                    <SpringButton scaleDown={0.8} onPress={() => deleteNote(note.id)} hitSlop={12}>
                      <Feather name="trash-2" size={16} color={C.textMuted} />
                    </SpringButton>
                  </View>
                </View>

                {/* Expanded content */}
                {isExpanded && (
                  <>
                    <View style={{ height: 1, backgroundColor: C.borderLight, marginVertical: 14 }} />
                    <NoteContent
                      content={note.content}
                      keyTerms={note.keyTerms}
                      color={color}
                      C={C}
                    />
                  </>
                )}
              </SpringButton>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.3 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
  topicInput: { height: 50, borderRadius: 12, borderWidth: 2, paddingHorizontal: 14, fontSize: 15, fontFamily: "Inter_400Regular" },
  errorBox: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
  genBtn: { borderRadius: 12, height: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  empty: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 12, paddingHorizontal: 40 },
  emptyIcon: { width: 72, height: 72, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  noteCard: { borderRadius: 18, padding: 16 },
});