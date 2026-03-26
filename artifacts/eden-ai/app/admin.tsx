import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { getApiUrl } from "@/lib/query-client";

const ADMIN_PHONE = "7818093944";

async function adminFetch(path: string, options?: RequestInit) {
  const base = getApiUrl();
  const res = await fetch(`${base}api/admin${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-admin-phone": ADMIN_PHONE,
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

type Tab = "dashboard" | "papers" | "students" | "guests" | "logs";

// ─── Dashboard Tab ───────────────────────────────────────────────────────────
function DashboardTab({ C }: { C: any }) {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetch("/stats").then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={C.tint} />;
  if (!stats) return null;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
        {[
          { label: "Students", value: stats.totalStudents, icon: "👥", bg: C.successLight, fg: C.tint },
          { label: "AI Calls", value: stats.totalAiLogs, icon: "🤖", bg: "#F3E8FF", fg: "#7C3AED" },
          { label: "Notes", value: stats.totalNotes, icon: "📝", bg: "#FFFBEB", fg: "#D97706" },
          { label: "Sessions", value: stats.totalDoubts, icon: "💬", bg: "#EFF6FF", fg: "#2563EB" },
        ].map(s => (
          <View key={s.label} style={{ flex: 1, minWidth: "45%", backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 }}>
            <Text style={{ fontSize: 24, marginBottom: 8 }}>{s.icon}</Text>
            <Text style={{ fontSize: 26, fontFamily: "Inter_700Bold", color: C.text }}>{s.value}</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.textMuted, marginTop: 2 }}>{s.label}</Text>
          </View>
        ))}
      </View>

      <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 }}>
        <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 12 }}>📅 This Week</Text>
        <View style={{ flexDirection: "row", gap: 20 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: C.tint }}>{stats.newStudentsThisWeek}</Text>
            <Text style={{ fontSize: 12, color: C.textMuted }}>New students</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: "#7C3AED" }}>{stats.aiCallsThisWeek}</Text>
            <Text style={{ fontSize: 12, color: C.textMuted }}>AI calls</Text>
          </View>
        </View>
      </View>

      {stats.classDist?.length > 0 && (
        <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 }}>
          <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 12 }}>📚 Students by Class</Text>
          {stats.classDist.map((c: any) => (
            <View key={c.class} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.text }}>Class {c.class}</Text>
                <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: C.tint }}>{c.count}</Text>
              </View>
              <View style={{ height: 6, backgroundColor: C.backgroundSecondary, borderRadius: 3, overflow: "hidden" }}>
                <View style={{ height: "100%", backgroundColor: C.tint, borderRadius: 3, width: `${Math.min(100, (c.count / Math.max(stats.totalStudents, 1)) * 100)}%` as any }} />
              </View>
            </View>
          ))}
        </View>
      )}

      {stats.logTypeDist?.length > 0 && (
        <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 }}>
          <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 12 }}>🤖 AI Feature Usage</Text>
          {stats.logTypeDist.map((t: any) => (
            <View key={t.type} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.borderLight }}>
              <Text style={{ fontSize: 16, width: 28 }}>
                {t.type === "doubt" ? "💬" : t.type === "note" ? "📝" : t.type === "exam" ? "📄" : "📅"}
              </Text>
              <Text style={{ flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, textTransform: "capitalize" }}>{t.type}</Text>
              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: "#7C3AED" }}>{t.count}</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

// ─── Papers Tab ───────────────────────────────────────────────────────────────
const CLASSES = ["10", "11", "12"];
const BOARDS = ["CBSE", "ICSE", "UP Board", "Maharashtra Board", "Other"];
const DIFFICULTIES = ["easy", "moderate", "hard"];

type UploadForm = {
  class: string;
  subject: string;
  board: string;
  title: string;
  totalMarks: string;
  duration: string;
  difficulty: string;
  isLocked: boolean;
};

function PapersTab({ C }: { C: any }) {
  const [papers, setPapers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const [qpFile, setQpFile] = useState<any>(null);
  const [solFile, setSolFile] = useState<any>(null);

  const [form, setForm] = useState<UploadForm>({
    class: "10",
    subject: "",
    board: "CBSE",
    title: "",
    totalMarks: "80",
    duration: "180",
    difficulty: "moderate",
    isLocked: false,
  });

  const loadPapers = useCallback(async () => {
    try {
      const data = await adminFetch("/papers");
      setPapers(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadPapers(); }, []);

  async function pickFile(setter: (f: any) => void) {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        setter(result.assets[0]);
      }
    } catch (e) {
      console.error("File pick error:", e);
    }
  }

  async function handleUpload() {
    if (!form.subject.trim() || !form.title.trim()) {
      setUploadMsg({ text: "Subject and Title are required.", ok: false });
      return;
    }
    setUploading(true);
    setUploadMsg(null);
    try {
      const fd = new FormData();
      fd.append("class", form.class);
      fd.append("subject", form.subject.trim());
      fd.append("board", form.board);
      fd.append("title", form.title.trim());
      fd.append("totalMarks", form.totalMarks);
      fd.append("duration", form.duration);
      fd.append("difficulty", form.difficulty);
      fd.append("isLocked", form.isLocked ? "true" : "false");

      if (qpFile) {
        fd.append("questionPaper", {
          uri: qpFile.uri,
          name: qpFile.name ?? "question.pdf",
          type: "application/pdf",
        } as any);
      }
      if (solFile) {
        fd.append("solutionPdf", {
          uri: solFile.uri,
          name: solFile.name ?? "solution.pdf",
          type: "application/pdf",
        } as any);
      }

      const base = getApiUrl();
      const res = await fetch(`${base}api/admin/papers`, {
        method: "POST",
        headers: { "x-admin-phone": ADMIN_PHONE },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");

      const qNote = data.sectionsExtracted
        ? `✓ ${data.extractionNote}`
        : `⚠ ${data.extractionNote ?? "No questions extracted"}`;
      const sNote = data.solutionsExtracted ? " · ✓ Solutions extracted" : "";
      setUploadMsg({ text: `Uploaded! ${qNote}${sNote}`, ok: data.sectionsExtracted });

      // Reset form
      setForm({ class: "10", subject: "", board: "CBSE", title: "", totalMarks: "80", duration: "180", difficulty: "moderate", isLocked: false });
      setQpFile(null);
      setSolFile(null);
      loadPapers();
    } catch (e: any) {
      setUploadMsg({ text: `Error: ${e.message}`, ok: false });
    } finally {
      setUploading(false);
    }
  }

  async function doDelete(id: number, title: string) {
    const proceed = async () => {
      try {
        await adminFetch(`/papers/${id}`, { method: "DELETE" });
        setPapers(prev => prev.filter(p => p.id !== id));
      } catch (e: any) {
        if (Platform.OS === "web") window.alert(e.message || "Delete failed");
        else Alert.alert("Error", e.message || "Delete failed");
      }
    };
    if (Platform.OS === "web") {
      if (window.confirm(`Delete "${title}"? Students who attempted it will lose access.`)) proceed();
    } else {
      Alert.alert("Delete Paper", `Delete "${title}"? Students who attempted it will lose access.`, [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: proceed },
      ]);
    }
  }

  async function doToggleLock(id: number) {
    try {
      const updated = await adminFetch(`/papers/${id}/toggle-lock`, { method: "PATCH" });
      setPapers(prev => prev.map(p => p.id === id ? { ...p, isLocked: updated.isLocked } : p));
    } catch (e: any) {
      if (Platform.OS === "web") window.alert(e.message);
      else Alert.alert("Error", e.message);
    }
  }

  const DIFF_COLORS: Record<string, { bg: string; fg: string }> = {
    easy: { bg: "#F0FDF4", fg: "#16A34A" },
    moderate: { bg: "#FFFBEB", fg: "#D97706" },
    hard: { bg: "#FEF2F2", fg: "#DC2626" },
  };

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={C.tint} />;

  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadPapers(); }} tintColor={C.tint} />}
    >
      {/* Upload button */}
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <Pressable
          onPress={() => { setShowForm(!showForm); setUploadMsg(null); }}
          style={({ pressed }) => ({
            backgroundColor: showForm ? C.backgroundSecondary : C.tint,
            borderRadius: 14,
            height: 48,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: 8,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Feather name={showForm ? "x" : "upload"} size={16} color={showForm ? C.textMuted : "#fff"} />
          <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: showForm ? C.textMuted : "#fff" }}>
            {showForm ? "Cancel Upload" : "Upload New Paper"}
          </Text>
        </Pressable>
      </View>

      {/* Upload Form */}
      {showForm && (
        <View style={{ marginHorizontal: 16, marginBottom: 12, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 16, gap: 14 }}>
          <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>📄 New Exam Paper</Text>

          {/* Class & Board row */}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s(C).label}>Class</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {CLASSES.map(cls => (
                  <Pressable key={cls} onPress={() => setForm(f => ({ ...f, class: cls }))}
                    style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, backgroundColor: form.class === cls ? C.tint : C.backgroundSecondary, borderWidth: 1, borderColor: form.class === cls ? C.tint : C.border }}>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: form.class === cls ? "#fff" : C.textMuted }}>{cls}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>

          {/* Board */}
          <View style={{ gap: 6 }}>
            <Text style={s(C).label}>Board</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {BOARDS.map(b => (
                <Pressable key={b} onPress={() => setForm(f => ({ ...f, board: b }))}
                  style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: form.board === b ? C.tint : C.backgroundSecondary, borderWidth: 1, borderColor: form.board === b ? C.tint : C.border }}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: form.board === b ? "#fff" : C.textMuted }}>{b}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* Subject */}
          <View style={{ gap: 6 }}>
            <Text style={s(C).label}>Subject *</Text>
            <TextInput style={s(C).input} value={form.subject} onChangeText={v => setForm(f => ({ ...f, subject: v }))}
              placeholder="e.g. Physics, Chemistry, Maths" placeholderTextColor={C.textMuted} />
          </View>

          {/* Title */}
          <View style={{ gap: 6 }}>
            <Text style={s(C).label}>Paper Title *</Text>
            <TextInput style={s(C).input} value={form.title} onChangeText={v => setForm(f => ({ ...f, title: v }))}
              placeholder="e.g. CBSE Class 10 Science 2024 Sample Paper" placeholderTextColor={C.textMuted} />
          </View>

          {/* Marks & Duration row */}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s(C).label}>Total Marks</Text>
              <TextInput style={s(C).input} value={form.totalMarks} onChangeText={v => setForm(f => ({ ...f, totalMarks: v }))}
                keyboardType="numeric" placeholder="80" placeholderTextColor={C.textMuted} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s(C).label}>Duration (min)</Text>
              <TextInput style={s(C).input} value={form.duration} onChangeText={v => setForm(f => ({ ...f, duration: v }))}
                keyboardType="numeric" placeholder="180" placeholderTextColor={C.textMuted} />
            </View>
          </View>

          {/* Difficulty */}
          <View style={{ gap: 6 }}>
            <Text style={s(C).label}>Difficulty</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {DIFFICULTIES.map(d => (
                <Pressable key={d} onPress={() => setForm(f => ({ ...f, difficulty: d }))}
                  style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center",
                    backgroundColor: form.difficulty === d ? (DIFF_COLORS[d]?.fg ?? C.tint) : C.backgroundSecondary,
                    borderWidth: 1, borderColor: form.difficulty === d ? (DIFF_COLORS[d]?.fg ?? C.tint) : C.border }}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold",
                    color: form.difficulty === d ? "#fff" : C.textMuted, textTransform: "capitalize" }}>{d}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Locked toggle */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.backgroundSecondary, borderRadius: 12, padding: 12 }}>
            <View>
              <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text }}>🔒 Lock Paper (Pro only)</Text>
              <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>Only paid students can attempt</Text>
            </View>
            <Switch
              value={form.isLocked}
              onValueChange={v => setForm(f => ({ ...f, isLocked: v }))}
              trackColor={{ false: C.border, true: C.tint }}
              thumbColor="#fff"
            />
          </View>

          {/* File pickers */}
          <View style={{ gap: 8 }}>
            <Text style={s(C).label}>Question Paper PDF</Text>
            <Pressable onPress={() => pickFile(setQpFile)}
              style={({ pressed }) => ({
                flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.backgroundSecondary,
                borderRadius: 12, padding: 12, borderWidth: 1.5, borderColor: qpFile ? C.tint : C.border,
                borderStyle: "dashed", opacity: pressed ? 0.7 : 1,
              })}>
              <Feather name={qpFile ? "check-circle" : "file-text"} size={18} color={qpFile ? C.tint : C.textMuted} />
              <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: qpFile ? C.tint : C.textMuted }} numberOfLines={1}>
                {qpFile ? qpFile.name : "Tap to pick Question Paper PDF"}
              </Text>
              {qpFile && <Pressable onPress={() => setQpFile(null)}><Feather name="x" size={15} color={C.textMuted} /></Pressable>}
            </Pressable>
          </View>

          <View style={{ gap: 8 }}>
            <Text style={s(C).label}>Solution PDF (optional)</Text>
            <Pressable onPress={() => pickFile(setSolFile)}
              style={({ pressed }) => ({
                flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.backgroundSecondary,
                borderRadius: 12, padding: 12, borderWidth: 1.5, borderColor: solFile ? C.tint : C.border,
                borderStyle: "dashed", opacity: pressed ? 0.7 : 1,
              })}>
              <Feather name={solFile ? "check-circle" : "file-text"} size={18} color={solFile ? C.tint : C.textMuted} />
              <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: solFile ? C.tint : C.textMuted }} numberOfLines={1}>
                {solFile ? solFile.name : "Tap to pick Solution PDF (optional)"}
              </Text>
              {solFile && <Pressable onPress={() => setSolFile(null)}><Feather name="x" size={15} color={C.textMuted} /></Pressable>}
            </Pressable>
          </View>

          {/* Upload result message */}
          {uploadMsg && (
            <View style={{ flexDirection: "row", gap: 8, backgroundColor: uploadMsg.ok ? C.successLight : "#FEF2F2", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: uploadMsg.ok ? C.tint + "50" : "#FECACA" }}>
              <Feather name={uploadMsg.ok ? "check-circle" : "alert-circle"} size={15} color={uploadMsg.ok ? C.tint : "#DC2626"} style={{ marginTop: 1 }} />
              <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: uploadMsg.ok ? C.tint : "#DC2626" }}>{uploadMsg.text}</Text>
            </View>
          )}

          {/* Submit button */}
          <Pressable
            onPress={handleUpload}
            disabled={uploading}
            style={({ pressed }) => ({
              backgroundColor: C.tint, borderRadius: 14, height: 50, alignItems: "center", justifyContent: "center",
              flexDirection: "row", gap: 8, opacity: (pressed || uploading) ? 0.7 : 1,
            })}
          >
            {uploading
              ? <ActivityIndicator color="#fff" size="small" />
              : <Feather name="upload-cloud" size={17} color="#fff" />
            }
            <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>
              {uploading ? "Uploading & Extracting..." : "Upload Paper"}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Papers list */}
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textMuted, marginBottom: 4 }}>
          {papers.length} paper{papers.length !== 1 ? "s" : ""} uploaded
        </Text>
        {papers.length === 0
          ? (
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Text style={{ fontSize: 36, marginBottom: 12 }}>📄</Text>
              <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.textMuted }}>No papers yet</Text>
              <Text style={{ fontSize: 13, color: C.textMuted, marginTop: 4 }}>Upload your first exam paper above</Text>
            </View>
          )
          : papers.map(p => {
            const qCount = Array.isArray(p.sections) ? p.sections.reduce((acc: number, sec: any) => acc + (sec.questions?.length ?? 0), 0) : 0;
            const dc = DIFF_COLORS[p.difficulty] ?? { bg: C.backgroundSecondary, fg: C.textMuted };
            return (
              <View key={p.id} style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14 }}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.text }} numberOfLines={2}>{p.title}</Text>
                    <Text style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>
                      Class {p.class} · {p.board} · {p.subject}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                      <View style={{ backgroundColor: dc.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                        <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: dc.fg, textTransform: "capitalize" }}>{p.difficulty}</Text>
                      </View>
                      <View style={{ backgroundColor: C.backgroundSecondary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                        <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: C.textMuted }}>{p.totalMarks}M · {p.duration}min</Text>
                      </View>
                      {qCount > 0 && (
                        <View style={{ backgroundColor: "#EFF6FF", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                          <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: "#2563EB" }}>{qCount} Qs</Text>
                        </View>
                      )}
                      {p.attemptCount > 0 && (
                        <View style={{ backgroundColor: "#F3E8FF", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                          <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "#7C3AED" }}>{p.attemptCount} attempts</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={{ gap: 6, alignItems: "flex-end" }}>
                    <Pressable
                      onPress={() => doDelete(p.id, p.title)}
                      style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center" }}
                    >
                      <Feather name="trash-2" size={14} color="#DC2626" />
                    </Pressable>
                    <Pressable
                      onPress={() => doToggleLock(p.id)}
                      style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: p.isLocked ? "#FFFBEB" : C.backgroundSecondary }}
                    >
                      <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: p.isLocked ? "#D97706" : C.textMuted }}>
                        {p.isLocked ? "🔒 Pro" : "🔓 Free"}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {qCount === 0 && (
                  <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.borderLight, flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Feather name="alert-triangle" size={12} color="#D97706" />
                    <Text style={{ fontSize: 11, color: "#D97706", fontFamily: "Inter_500Medium" }}>
                      No questions extracted — paper may be image-based
                    </Text>
                  </View>
                )}
              </View>
            );
          })
        }
      </View>
    </ScrollView>
  );
}

// ─── Students Tab ─────────────────────────────────────────────────────────────
function StudentsTab({ C }: { C: any }) {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const loadStudents = useCallback(async () => {
    try {
      const data = await adminFetch("/students");
      setStudents(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadStudents(); }, []);

  const filtered = students.filter(s =>
    !search || s.fullName.toLowerCase().includes(search.toLowerCase()) || s.schoolName.toLowerCase().includes(search.toLowerCase())
  );

  function confirmDelete(student: any) {
    const proceed = () => doDelete(student.id);
    if (Platform.OS === "web") {
      if (window.confirm(`Delete ${student.fullName} permanently?`)) proceed();
    } else {
      Alert.alert("Delete Student", `Permanently delete ${student.fullName}?`, [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: proceed },
      ]);
    }
  }

  async function doDelete(id: number) {
    try {
      await adminFetch(`/students/${id}`, { method: "DELETE" });
      setStudents(prev => prev.filter(s => s.id !== id));
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to delete student");
    }
  }

  async function doUpgrade(student: any) {
    const newPlan = student.plan === "paid" ? "free" : "paid";
    const label = newPlan === "paid" ? "Upgrade to Pro" : "Downgrade to Free";
    const doIt = async () => {
      try {
        const base = getApiUrl();
        const res = await fetch(`${base}api/eden/students/${student.id}/upgrade`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-phone": ADMIN_PHONE },
          body: JSON.stringify({ plan: newPlan }),
        });
        if (!res.ok) throw new Error("Failed to update plan");
        setStudents(prev => prev.map(s => s.id === student.id ? { ...s, plan: newPlan } : s));
      } catch (e: any) {
        Alert.alert("Error", e.message || "Failed to update plan");
      }
    };
    if (Platform.OS === "web") {
      if (window.confirm(`${label} for ${student.fullName}?`)) doIt();
    } else {
      Alert.alert("Update Plan", `${label} for ${student.fullName}?`, [
        { text: "Cancel", style: "cancel" },
        { text: label, onPress: doIt },
      ]);
    }
  }

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={C.tint} />;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, height: 44, gap: 10 }}>
          <Feather name="search" size={16} color={C.textMuted} />
          <TextInput style={{ flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", color: C.text }}
            value={search} onChangeText={setSearch} placeholder="Search students..." placeholderTextColor={C.textMuted} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 10 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadStudents(); }} tintColor={C.tint} />}
      >
        {filtered.length === 0
          ? <Text style={{ textAlign: "center", color: C.textMuted, marginTop: 40 }}>No students found</Text>
          : filtered.map(st => (
            <View key={st.id} style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.tint }}>{st.fullName[0]?.toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>{st.fullName}</Text>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 1 }}>
                    Class {st.class} · {st.board} · {st.schoolName}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                    <View style={{ backgroundColor: C.successLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: C.tint }}>⭐ {st.edenScore}</Text>
                    </View>
                    <View style={{ backgroundColor: C.backgroundSecondary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>🤖 {st.aiInteractions} AI</Text>
                    </View>
                    <View style={{ backgroundColor: st.plan === "paid" ? "#F0FDF4" : C.backgroundSecondary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: st.plan === "paid" ? "#10B981" : C.border }}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: st.plan === "paid" ? "#10B981" : C.textMuted }}>
                        {st.plan === "paid" ? "⭐ Pro" : "Free"}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={{ gap: 6, alignItems: "flex-end" }}>
                  <Pressable onPress={() => confirmDelete(st)} style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center" }}>
                    <Feather name="trash-2" size={15} color="#DC2626" />
                  </Pressable>
                  <Pressable onPress={() => doUpgrade(st)} style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: st.plan === "paid" ? C.backgroundSecondary : "#10B981" }}>
                    <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: st.plan === "paid" ? C.textMuted : "#fff" }}>
                      {st.plan === "paid" ? "↓ Free" : "⭐ Pro"}
                    </Text>
                  </Pressable>
                </View>
              </View>
              <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.borderLight }}>
                <Text style={{ fontSize: 12, color: C.textMuted }}>
                  📱 {st.parentWhatsapp} · Joined {new Date(st.createdAt).toLocaleDateString("en-IN")}
                </Text>
              </View>
            </View>
          ))
        }
      </ScrollView>
    </View>
  );
}

// ─── AI Logs Tab ──────────────────────────────────────────────────────────────
function LogsTab({ C }: { C: any }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("all");

  useEffect(() => {
    adminFetch("/ai-logs?limit=100").then(setLogs).catch(console.error).finally(() => setLoading(false));
  }, []);

  const filtered = typeFilter === "all" ? logs : logs.filter(l => l.type === typeFilter);
  const TYPE_ICONS: Record<string, string> = { doubt: "💬", note: "📝", exam: "📄", plan: "📅" };

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={C.tint} />;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
        {["all", "doubt", "note", "exam", "plan"].map(t => (
          <Pressable key={t} onPress={() => setTypeFilter(t)}
            style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: typeFilter === t ? C.tint : C.surface, borderWidth: 1, borderColor: typeFilter === t ? C.tint : C.border }}>
            <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: typeFilter === t ? "#fff" : C.textMuted, textTransform: "capitalize" }}>
              {t === "all" ? "All" : `${TYPE_ICONS[t] ?? ""} ${t}`}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 8 }} showsVerticalScrollIndicator={false}>
        {filtered.length === 0
          ? <Text style={{ textAlign: "center", color: C.textMuted, marginTop: 40 }}>No logs found</Text>
          : filtered.map(log => (
            <View key={log.id} style={{ backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <Text style={{ fontSize: 18 }}>{TYPE_ICONS[log.type] ?? "🤖"}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: C.text }}>{log.studentName ?? "Unknown"}</Text>
                  <Text style={{ fontSize: 11, color: C.textMuted }}>Class {log.studentClass} · {log.studentBoard}</Text>
                </View>
                <Text style={{ fontSize: 10, color: C.textMuted }}>{new Date(log.createdAt).toLocaleDateString("en-IN")}</Text>
              </View>
              {log.subject && <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted, marginBottom: 4 }}>{log.subject}{log.topic ? ` · ${log.topic}` : ""}</Text>}
              {log.prompt && <Text style={{ fontSize: 12, color: C.text, backgroundColor: C.backgroundSecondary, borderRadius: 8, padding: 8, lineHeight: 17 }} numberOfLines={2}>{log.prompt}</Text>}
            </View>
          ))
        }
      </ScrollView>
    </View>
  );
}

// ─── Guests Tab ───────────────────────────────────────────────────────────────
function GuestsTab({ C }: { C: any }) {
  const [data, setData] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminFetch("/guest-sessions?limit=50");
      setSessions(res.sessions ?? []);
      setData(res.stats ?? { total: 0, converted: 0 });
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, []);

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={C.tint} />;

  const convRate = data?.total > 0 ? Math.round((data.converted / data.total) * 100) : 0;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.tint} />}
    >
      {/* Stats */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {[
          { label: "Total Guests", value: data?.total ?? 0, icon: "👤", bg: "#EFF6FF", fg: "#2563EB" },
          { label: "Converted", value: data?.converted ?? 0, icon: "✅", bg: C.successLight, fg: C.tint },
          { label: "Conv. Rate", value: `${convRate}%`, icon: "📈", bg: "#F3E8FF", fg: "#7C3AED" },
        ].map(s => (
          <View key={s.label} style={{ flex: 1, backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 12, alignItems: "center" }}>
            <Text style={{ fontSize: 20, marginBottom: 4 }}>{s.icon}</Text>
            <Text style={{ fontSize: 20, fontFamily: "Inter_700Bold", color: C.text }}>{s.value}</Text>
            <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: C.textMuted, marginTop: 2, textAlign: "center" }}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Sessions list */}
      <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textMuted }}>Recent Guest Sessions</Text>
      {sessions.length === 0
        ? (
          <View style={{ alignItems: "center", paddingVertical: 32 }}>
            <Text style={{ fontSize: 32, marginBottom: 10 }}>👤</Text>
            <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.textMuted }}>No guest sessions yet</Text>
            <Text style={{ fontSize: 13, color: C.textMuted, marginTop: 4 }}>Sessions appear when guests take the diagnostic quiz</Text>
          </View>
        )
        : sessions.map((gs: any) => {
          const pct = gs.score != null && gs.total > 0 ? Math.round((gs.score / (gs.total ?? 10)) * 100) : null;
          return (
            <View key={gs.id} style={{ backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: "#EFF6FF", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 18 }}>👤</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: C.text }}>
                      Class {gs.class} · {gs.subject}
                    </Text>
                    {gs.converted && (
                      <View style={{ backgroundColor: C.successLight, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                        <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: C.tint }}>Signed Up</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>
                    {new Date(gs.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </Text>
                </View>
                {pct != null && (
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: pct >= 70 ? "#16A34A" : pct >= 40 ? "#D97706" : "#DC2626" }}>
                      {gs.score}/{gs.total ?? 10}
                    </Text>
                    <Text style={{ fontSize: 10, color: C.textMuted }}>{pct}%</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })
      }
    </ScrollView>
  );
}

// ─── Main Admin Screen ────────────────────────────────────────────────────────
export default function AdminScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("dashboard");

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: "dashboard", label: "Overview", icon: "bar-chart-2" },
    { key: "papers", label: "Papers", icon: "file-text" },
    { key: "students", label: "Students", icon: "users" },
    { key: "guests", label: "Guests", icon: "user-plus" },
    { key: "logs", label: "Logs", icon: "activity" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ backgroundColor: C.surface, paddingTop: topPad + 4, paddingBottom: 12, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable onPress={() => router.replace("/(auth)/login")} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.backgroundSecondary, alignItems: "center", justifyContent: "center" }}>
          <Feather name="log-out" size={16} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text }}>Admin Panel</Text>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Eden AI · Dhruv Soran</Text>
        </View>
        <View style={{ backgroundColor: C.successLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
          <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: C.tint }}>ADMIN</Text>
        </View>
      </View>

      {/* Tab bar */}
      <View style={{ flexDirection: "row", backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border }}>
        {TABS.map(t => (
          <Pressable
            key={t.key}
            onPress={() => setTab(t.key)}
            style={{ flex: 1, alignItems: "center", paddingVertical: 10, gap: 3, borderBottomWidth: 2, borderBottomColor: tab === t.key ? C.tint : "transparent" }}
          >
            <Feather name={t.icon as any} size={16} color={tab === t.key ? C.tint : C.textMuted} />
            <Text style={{ fontSize: 9, fontFamily: "Inter_600SemiBold", color: tab === t.key ? C.tint : C.textMuted }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        {tab === "dashboard" && <DashboardTab C={C} />}
        {tab === "papers" && <PapersTab C={C} />}
        {tab === "students" && <StudentsTab C={C} />}
        {tab === "guests" && <GuestsTab C={C} />}
        {tab === "logs" && <LogsTab C={C} />}
      </View>
    </View>
  );
}

const s = (C: any) => StyleSheet.create({
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.textSecondary, letterSpacing: 0.3 },
  input: { height: 46, backgroundColor: C.backgroundSecondary, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 14, fontSize: 15, fontFamily: "Inter_400Regular", color: C.text },
});
