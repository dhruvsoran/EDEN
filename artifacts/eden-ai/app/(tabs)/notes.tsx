import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import Colors from "@/constants/colors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

type SmartNote = {
  id: number;
  subject: string;
  topic: string;
  content: string;
  keyTerms: string[];
  createdAt: string;
};

const SUBJECTS = ["All", "Maths", "Science", "English", "Hindi", "Social Science"];

export default function NotesScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = Colors.light;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [notes, setNotes] = useState<SmartNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [showCreate, setShowCreate] = useState(false);
  const [newSubject, setNewSubject] = useState("Maths");
  const [newTopic, setNewTopic] = useState("");
  const [expandedNote, setExpandedNote] = useState<number | null>(null);

  useEffect(() => {
    fetchNotes();
  }, [student]);

  async function fetchNotes() {
    if (!student) return;
    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}/notes`);
      if (res.ok) setNotes(await res.json());
    } catch {}
    setLoading(false);
  }

  async function generateNote() {
    if (!student || !newTopic.trim()) {
      Alert.alert("Missing info", "Please enter a topic.");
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
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch {}
    setGenerating(false);
  }

  async function deleteNote(id: number) {
    if (!student) return;
    Alert.alert("Delete Note", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive", onPress: async () => {
          await fetch(`${getApiUrl()}api/eden/students/${student.id}/notes/${id}`, { method: "DELETE" });
          setNotes(prev => prev.filter(n => n.id !== id));
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
      }
    ]);
  }

  const filtered = selectedSubject === "All" ? notes : notes.filter(n => n.subject === selectedSubject);

  return (
    <View style={{ flex: 1, backgroundColor: C.offWhite }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={styles.title}>Smart Notes</Text>
        <Pressable
          style={styles.addBtn}
          onPress={() => setShowCreate(!showCreate)}
        >
          <Feather name={showCreate ? "x" : "plus"} size={18} color={C.tint} />
        </Pressable>
      </View>

      {/* Subject filter */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {SUBJECTS.map(s => (
            <Pressable
              key={s}
              style={[styles.filterChip, selectedSubject === s && styles.filterChipActive]}
              onPress={() => setSelectedSubject(s)}
            >
              <Text style={[styles.filterText, selectedSubject === s && { color: "#fff" }]}>{s}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Create form */}
      {showCreate && (
        <View style={styles.createForm}>
          <Text style={styles.formTitle}>Generate Note</Text>
          <View style={styles.fieldRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {SUBJECTS.slice(1).map(s => (
                  <Pressable
                    key={s}
                    style={[styles.chip, newSubject === s && styles.chipActive]}
                    onPress={() => setNewSubject(s)}
                  >
                    <Text style={[styles.chipText, newSubject === s && { color: "#fff" }]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>
          <TextInput
            style={styles.topicInput}
            value={newTopic}
            onChangeText={setNewTopic}
            placeholder="e.g. Photosynthesis, Fractions, The French Revolution..."
            placeholderTextColor={C.textMuted}
          />
          <Pressable
            style={[styles.genBtn, (generating || !newTopic.trim()) && { opacity: 0.6 }]}
            onPress={generateNote}
            disabled={generating || !newTopic.trim()}
          >
            {generating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Feather name="zap" size={15} color="#fff" />
                <Text style={styles.genBtnText}>Generate Note</Text>
              </>
            )}
          </Pressable>
        </View>
      )}

      {/* Notes list */}
      {loading ? (
        <View style={styles.empty}>
          <ActivityIndicator color={C.tint} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Feather name="book-open" size={32} color={C.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>No notes yet</Text>
          <Text style={styles.emptyDesc}>Generate AI-powered revision notes for any topic</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={n => String(n.id)}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 100 }}
          renderItem={({ item: note }) => (
            <Pressable
              style={styles.noteCard}
              onPress={() => setExpandedNote(expandedNote === note.id ? null : note.id)}
            >
              <View style={styles.noteHeader}>
                <View style={styles.noteHeaderLeft}>
                  <View style={[styles.subjectDot, { backgroundColor: subjectColor(note.subject) }]} />
                  <View>
                    <Text style={styles.noteSubject}>{note.subject}</Text>
                    <Text style={styles.noteTopic}>{note.topic}</Text>
                  </View>
                </View>
                <View style={styles.noteActions}>
                  <Feather name={expandedNote === note.id ? "chevron-up" : "chevron-down"} size={18} color={C.textMuted} />
                  <Pressable onPress={() => deleteNote(note.id)} hitSlop={10}>
                    <Feather name="trash-2" size={16} color={C.textMuted} />
                  </Pressable>
                </View>
              </View>

              {expandedNote === note.id && (
                <>
                  <View style={styles.divider} />
                  <Text style={styles.noteContent}>{note.content}</Text>
                  {note.keyTerms.length > 0 && (
                    <View style={styles.keyTermsWrap}>
                      <Text style={styles.keyTermsLabel}>Key Terms</Text>
                      <View style={styles.keyTermsList}>
                        {note.keyTerms.map((term, i) => (
                          <View key={i} style={styles.keyTerm}>
                            <Text style={styles.keyTermText}>{term}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </>
              )}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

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

const C = Colors.light;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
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
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.successLight,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.tint + "30",
  },
  filterBar: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
    backgroundColor: C.surface,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: C.gray100,
    borderWidth: 1,
    borderColor: C.border,
  },
  filterChipActive: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  filterText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textMid,
  },
  createForm: {
    margin: 16,
    backgroundColor: C.surface,
    borderRadius: 18,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: C.border,
  },
  formTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
  },
  fieldRow: {},
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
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
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textMid,
  },
  topicInput: {
    height: 48,
    backgroundColor: C.backgroundSecondary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textDark,
  },
  genBtn: {
    backgroundColor: C.tint,
    borderRadius: 12,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  genBtnText: {
    fontSize: 14,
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
  noteCard: {
    backgroundColor: C.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  noteHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  noteHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  subjectDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 3,
  },
  noteSubject: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: C.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  noteTopic: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.textDark,
    marginTop: 1,
  },
  noteActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  divider: {
    height: 1,
    backgroundColor: C.borderLight,
    marginVertical: 12,
  },
  noteContent: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textMid,
    lineHeight: 22,
  },
  keyTermsWrap: {
    marginTop: 14,
    gap: 8,
  },
  keyTermsLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: C.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  keyTermsList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  keyTerm: {
    backgroundColor: C.successLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.tint + "25",
  },
  keyTermText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.tintDark,
  },
});
