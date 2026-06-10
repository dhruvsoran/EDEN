import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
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

type Tab = "dashboard" | "papers" | "students" | "blogs" | "guests" | "logs";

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
const CLASS_SUBJECTS: Record<string, string[]> = {
  "10": ["Physics", "Chemistry", "Maths", "Biology", "English", "Social Science", "Hindi"],
  "11": ["Physics", "Chemistry", "Maths", "Biology", "English", "Economics", "Accountancy", "Business Studies", "History", "Geography", "Political Science"],
  "12": ["Physics", "Chemistry", "Maths", "Biology", "English", "Economics", "Accountancy", "Business Studies", "History", "Geography", "Political Science"],
};
const BOARDS = ["CBSE", "ICSE", "UP Board", "Maharashtra Board", "Other"];
const DIFFICULTIES = ["easy", "moderate", "hard"];
const DIFF_COLORS: Record<string, { bg: string; fg: string }> = {
  easy: { bg: "#F0FDF4", fg: "#16A34A" },
  moderate: { bg: "#FFFBEB", fg: "#D97706" },
  hard: { bg: "#FEF2F2", fg: "#DC2626" },
};

type UploadForm = {
  class: string; subject: string; board: string; title: string;
  totalMarks: string; duration: string; difficulty: string; isLocked: boolean;
  examType: string;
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
  const [genStatus, setGenStatus] = useState<{ done: number; failed: number; pending: number } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genProgress, setGenProgress] = useState<{ current: number; total: number; message: string } | null>(null);
  const [previewPaper, setPreviewPaper] = useState<any>(null);
  const [regenId, setRegenId] = useState<number | null>(null);
  const [showGenForm, setShowGenForm] = useState(false);
  const [genForm, setGenForm] = useState({ class: "10", subject: "Physics", isLocked: false });
  const [genSelectedPapers, setGenSelectedPapers] = useState<number[]>([1]);
  const [genMsg, setGenMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [generatingBatch, setGeneratingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number; label: string } | null>(null);
  const [genSolId, setGenSolId] = useState<number | null>(null);

  const [form, setForm] = useState<UploadForm>({
    class: "10", subject: "", board: "CBSE", title: "",
    totalMarks: "80", duration: "180", difficulty: "moderate", isLocked: false,
    examType: "",
  });

  const loadPapers = useCallback(async () => {
    try {
      const [data, status] = await Promise.all([
        adminFetch("/papers"),
        adminFetch("/papers/generation-status").catch(() => null),
      ]);
      setPapers(data);
      if (status) setGenStatus(status);
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadPapers(); }, []);

  async function pickFile(setter: (f: any) => void) {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
      if (!result.canceled && result.assets?.[0]) setter(result.assets[0]);
    } catch (e) { console.error("File pick error:", e); }
  }

  async function handleUpload() {
    if (!form.subject.trim() || !form.title.trim()) {
      setUploadMsg({ text: "Subject and Title are required.", ok: false }); return;
    }
    setUploading(true); setUploadMsg(null);
    try {
      const fd = new FormData();
      fd.append("class", form.class); fd.append("subject", form.subject.trim());
      fd.append("board", form.board); fd.append("title", form.title.trim());
      fd.append("totalMarks", form.totalMarks); fd.append("duration", form.duration);
      fd.append("difficulty", form.difficulty); fd.append("isLocked", form.isLocked ? "true" : "false");
      if (form.examType) fd.append("examType", form.examType);
      if (qpFile) fd.append("questionPaper", { uri: qpFile.uri, name: qpFile.name ?? "question.pdf", type: "application/pdf" } as any);
      if (solFile) fd.append("solutionPdf", { uri: solFile.uri, name: solFile.name ?? "solution.pdf", type: "application/pdf" } as any);

      const base = getApiUrl();
      const res = await fetch(`${base}api/admin/papers`, { method: "POST", headers: { "x-admin-phone": ADMIN_PHONE }, body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");

      const qNote = data.sectionsExtracted ? `✓ ${data.extractionNote}` : `⚠ ${data.extractionNote ?? "No questions extracted"}`;
      const sNote = data.solutionsExtracted ? " · ✓ Solutions extracted" : "";
      setUploadMsg({ text: `Uploaded! ${qNote}${sNote}`, ok: data.sectionsExtracted });
      setForm({ class: "10", subject: "", board: "CBSE", title: "", totalMarks: "80", duration: "180", difficulty: "moderate", isLocked: false, examType: "" });
      setQpFile(null); setSolFile(null);
      loadPapers();
    } catch (e: any) { setUploadMsg({ text: `Error: ${e.message}`, ok: false }); }
    finally { setUploading(false); }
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
    if (Platform.OS === "web") { if (window.confirm(`Delete "${title}"?`)) proceed(); }
    else Alert.alert("Delete Paper", `Delete "${title}"?`, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: proceed }]);
  }

  async function doToggleLock(id: number) {
    try {
      const updated = await adminFetch(`/papers/${id}/toggle-lock`, { method: "PATCH" });
      setPapers(prev => prev.map(p => p.id === id ? { ...p, isLocked: updated.isLocked } : p));
    } catch (e: any) {
      if (Platform.OS === "web") window.alert(e.message); else Alert.alert("Error", e.message);
    }
  }

  async function doTogglePublish(id: number) {
    try {
      const updated = await adminFetch(`/papers/${id}/publish`, { method: "PATCH" });
      setPapers(prev => prev.map(p => p.id === id ? { ...p, isPublished: updated.isPublished } : p));
    } catch (e: any) {
      if (Platform.OS === "web") window.alert(e.message); else Alert.alert("Error", e.message);
    }
  }

  async function doRegenerate(p: any) {
    if (!p.paperNumber) { Alert.alert("Cannot regenerate", "This paper was manually uploaded, not AI-generated."); return; }
    setRegenId(p.id);
    try {
      await adminFetch("/papers/generate-single", { method: "POST", body: JSON.stringify({ class: p.class, subject: p.subject, paperNumber: p.paperNumber }) });
      loadPapers();
    } catch (e: any) {
      if (Platform.OS === "web") window.alert(`Regeneration failed: ${e.message}`); else Alert.alert("Error", e.message);
    } finally { setRegenId(null); }
  }

  async function handleGenerateBatch() {
    if (genSelectedPapers.length === 0) {
      setGenMsg({ text: "Select at least one paper number.", ok: false }); return;
    }
    setGeneratingBatch(true);
    setGenMsg(null);
    setBatchProgress(null);
    const sorted = [...genSelectedPapers].sort((a, b) => a - b);
    let done = 0; let failed = 0;

    try {
      const base = getApiUrl();
      const res = await fetch(`${base}api/admin/papers/generate-all`, {
        method: "POST",
        headers: { "x-admin-phone": ADMIN_PHONE, "Content-Type": "application/json" },
        body: JSON.stringify({ class: genForm.class, subject: genForm.subject, papers: sorted }),
      });

      if (!res.body) throw new Error("No stream");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let papersDone = 0;

      while (true) {
        const { done: streamDone, value } = await reader.read();
        if (streamDone) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const evt = JSON.parse(line.slice(6));
            if (evt.type === "generating") {
              setBatchProgress({ current: papersDone + 1, total: sorted.length, label: evt.message ?? `Generating Paper ${evt.current}...` });
            } else if (evt.type === "done_paper") {
              papersDone++;
              done++;
              setBatchProgress({ current: papersDone, total: sorted.length, label: `✓ ${evt.title}` });
            } else if (evt.type === "failed_paper") {
              papersDone++;
              failed++;
              setBatchProgress({ current: papersDone, total: sorted.length, label: `✗ ${evt.message}` });
            } else if (evt.done) {
              loadPapers();
            }
          } catch {}
        }
      }
    } catch (e: any) {
      setGenMsg({ text: `Connection error: ${e.message}`, ok: false });
    }

    setBatchProgress(null);
    const totalAttempted = done + failed;
    setGenMsg({
      text: done > 0
        ? `✓ Generated ${done} of ${totalAttempted} paper${totalAttempted > 1 ? "s" : ""}${failed > 0 ? ` (${failed} failed)` : ""}`
        : `All ${failed} paper${failed > 1 ? "s" : ""} failed — check logs`,
      ok: done > 0
    });
    loadPapers();
    setGeneratingBatch(false);
  }

  async function doGenerateSolutions(p: any) {
    const hasSections = Array.isArray(p.sections) && p.sections.length > 0;
    if (!hasSections) {
      if (Platform.OS === "web") window.alert("This paper has no questions. Generate or upload questions first.");
      else Alert.alert("No questions", "This paper has no questions to generate solutions for.");
      return;
    }
    setGenSolId(p.id);
    try {
      await adminFetch(`/papers/${p.id}/generate-solutions`, { method: "POST" });
      setGenMsg({ text: `✓ Solutions generated for: ${p.title}`, ok: true });
      loadPapers();
    } catch (e: any) {
      if (Platform.OS === "web") window.alert(`Solutions failed: ${e.message}`);
      else Alert.alert("Error", `Failed: ${e.message}`);
    } finally {
      setGenSolId(null);
    }
  }

  async function startGenerateAll() {
    const confirm = Platform.OS === "web"
      ? window.confirm("Generate 150 AI papers using Gemini? This will take ~10 minutes. Already-done papers will be skipped.")
      : await new Promise<boolean>(resolve => Alert.alert("Generate All Papers", "Generate 150 AI papers using Gemini? This will take ~10 minutes.", [{ text: "Cancel", onPress: () => resolve(false), style: "cancel" }, { text: "Start", onPress: () => resolve(true) }]));
    if (!confirm) return;

    setGenerating(true);
    setGenProgress({ current: 0, total: 150, message: "Starting..." });
    try {
      const base = getApiUrl();
      const res = await fetch(`${base}api/admin/papers/generate-all`, {
        method: "POST",
        headers: { "x-admin-phone": ADMIN_PHONE, "Content-Type": "application/json" },
      });
      if (!res.body) throw new Error("No stream");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const evt = JSON.parse(line.slice(6));
              setGenProgress({ current: evt.current, total: evt.total, message: evt.message });
              if (evt.done) { loadPapers(); setGenerating(false); }
            } catch {}
          }
        }
      }
    } catch (e: any) {
      if (Platform.OS === "web") window.alert(`Generation failed: ${e.message}`); else Alert.alert("Error", e.message);
    } finally { setGenerating(false); }
  }

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={C.tint} />;

  return (
    <>
      {/* Preview Modal */}
      <Modal
        visible={!!previewPaper}
        transparent
        animationType="slide"
        onRequestClose={() => setPreviewPaper(null)}
      >
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" }}>
          <Pressable style={{ flex: 1 }} onPress={() => setPreviewPaper(null)} />
          <View style={{ backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "80%", padding: 20, paddingBottom: 32 }}>
            {/* Handle bar */}
            <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: "center", marginBottom: 16 }} />
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, flex: 1, marginRight: 12 }} numberOfLines={2}>
                {previewPaper?.title}
              </Text>
              <Pressable
                onPress={() => setPreviewPaper(null)}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.backgroundSecondary, alignItems: "center", justifyContent: "center" }}
              >
                <Feather name="x" size={16} color={C.textMuted} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {Array.isArray(previewPaper?.sections) && previewPaper.sections.length === 0 && (
                <View style={{ alignItems: "center", paddingVertical: 32 }}>
                  <Feather name="file-text" size={36} color={C.border} />
                  <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.textMuted, marginTop: 12 }}>No questions extracted yet</Text>
                  <Text style={{ fontSize: 12, color: C.textMuted, marginTop: 4 }}>Use the Solutions button to generate them</Text>
                </View>
              )}
              {Array.isArray(previewPaper?.sections) && previewPaper.sections.map((sec: any, si: number) => (
                <View key={si} style={{ marginBottom: 16 }}>
                  <View style={{ backgroundColor: C.tint + "20", borderRadius: 8, padding: 10, marginBottom: 10 }}>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: C.tint }}>
                      {sec.name} — {sec.totalMarks} marks · {sec.questions?.length ?? 0} questions
                    </Text>
                  </View>
                  {(sec.questions ?? []).slice(0, 5).map((q: any, qi: number) => (
                    <View key={qi} style={{ marginBottom: 10, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: C.border }}>
                      <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.text, lineHeight: 18 }}>
                        Q{q.qNo}. ({q.marks}m) {q.question?.slice(0, 120)}{(q.question?.length ?? 0) > 120 ? "…" : ""}
                      </Text>
                      {Array.isArray(q.options) && q.options.map((opt: string, oi: number) => (
                        <Text key={oi} style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 3, paddingLeft: 8 }}>
                          {opt}
                        </Text>
                      ))}
                    </View>
                  ))}
                  {(sec.questions ?? []).length > 5 && (
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, fontStyle: "italic", paddingLeft: 10 }}>
                      +{sec.questions.length - 5} more questions in this section
                    </Text>
                  )}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadPapers(); }} tintColor={C.tint} />}
      >
        {/* Action buttons */}
        <View style={{ padding: 16, paddingBottom: 8, gap: 10 }}>
          {/* Primary: Generate AI Paper */}
          <Pressable
            onPress={() => { setShowGenForm(!showGenForm); setShowForm(false); setGenMsg(null); }}
            style={({ pressed }) => ({
              backgroundColor: showGenForm ? C.backgroundSecondary : "#7C3AED",
              borderRadius: 14, height: 48, alignItems: "center", justifyContent: "center",
              flexDirection: "row", gap: 8, opacity: pressed ? 0.8 : 1,
            })}
          >
            <Feather name={showGenForm ? "x" : "zap"} size={16} color={showGenForm ? C.textMuted : "#fff"} />
            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: showGenForm ? C.textMuted : "#fff" }}>
              {showGenForm ? "Cancel Generate" : "Generate AI Paper"}
            </Text>
          </Pressable>

          {/* Secondary: Upload PDF Paper */}
          <Pressable
            onPress={() => { setShowForm(!showForm); setShowGenForm(false); setUploadMsg(null); }}
            style={({ pressed }) => ({
              backgroundColor: showForm ? C.backgroundSecondary : C.tint,
              borderRadius: 14, height: 44, alignItems: "center", justifyContent: "center",
              flexDirection: "row", gap: 8, opacity: pressed ? 0.8 : 1,
            })}
          >
            <Feather name={showForm ? "x" : "upload"} size={15} color={showForm ? C.textMuted : "#fff"} />
            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: showForm ? C.textMuted : "#fff" }}>
              {showForm ? "Cancel Upload" : "Upload PDF Paper"}
            </Text>
          </Pressable>

          {/* Generation status summary */}
          {genStatus && (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1, backgroundColor: "#F0FDF4", borderRadius: 10, padding: 10, alignItems: "center" }}>
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#16A34A" }}>{genStatus.done}</Text>
                <Text style={{ fontSize: 10, color: "#16A34A" }}>✅ Done</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: "#FEF2F2", borderRadius: 10, padding: 10, alignItems: "center" }}>
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#DC2626" }}>{genStatus.failed}</Text>
                <Text style={{ fontSize: 10, color: "#DC2626" }}>❌ Failed</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: "#FFFBEB", borderRadius: 10, padding: 10, alignItems: "center" }}>
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#D97706" }}>{150 - genStatus.done - genStatus.failed}</Text>
                <Text style={{ fontSize: 10, color: "#D97706" }}>⏳ Pending</Text>
              </View>
            </View>
          )}
        </View>

        {/* ─── Generate AI Paper Form ─────────────────────────────────────── */}
        {showGenForm && (
          <View style={{ marginHorizontal: 16, marginBottom: 12, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: "#7C3AED40", padding: 16, gap: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Feather name="zap" size={16} color="#7C3AED" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>Generate AI Papers</Text>
                <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 1 }}>Select class, subject, and one or more paper numbers</Text>
              </View>
            </View>

            {/* Class */}
            <View style={{ gap: 8 }}>
              <Text style={s(C).label}>Class</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {CLASSES.map(cls => (
                  <Pressable key={cls} onPress={() => {
                    const subs = CLASS_SUBJECTS[cls] ?? [];
                    setGenForm(f => ({ ...f, class: cls, subject: subs[0] ?? "" }));
                  }}
                    style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center",
                      backgroundColor: genForm.class === cls ? "#7C3AED" : C.backgroundSecondary,
                      borderWidth: 1.5, borderColor: genForm.class === cls ? "#7C3AED" : C.border }}>
                    <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: genForm.class === cls ? "#fff" : C.textMuted }}>
                      Class {cls}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Subject */}
            <View style={{ gap: 8 }}>
              <Text style={s(C).label}>Subject</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {(CLASS_SUBJECTS[genForm.class] ?? []).map(sub => (
                  <Pressable key={sub} onPress={() => setGenForm(f => ({ ...f, subject: sub }))}
                    style={{
                      paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
                      backgroundColor: genForm.subject === sub ? "#7C3AED" : C.backgroundSecondary,
                      borderWidth: 1, borderColor: genForm.subject === sub ? "#7C3AED" : C.border,
                    }}>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: genForm.subject === sub ? "#fff" : C.textMuted }}>
                      {sub}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Paper Numbers — multi-select */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={s(C).label}>
                  Paper Numbers <Text style={{ fontFamily: "Inter_400Regular", color: C.textMuted }}>(tap to select/deselect)</Text>
                </Text>
                <Text style={{ fontSize: 10, color: C.textMuted }}>1–5 Free · 6–10 Pro</Text>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {[1,2,3,4,5,6,7,8,9,10].map(n => {
                  const isPro = n > 5;
                  const isSelected = genSelectedPapers.includes(n);
                  return (
                    <Pressable
                      key={n}
                      onPress={() => setGenSelectedPapers(prev =>
                        prev.includes(n) ? prev.filter(x => x !== n) : [...prev, n]
                      )}
                      style={{
                        width: 50, height: 54, borderRadius: 12, alignItems: "center", justifyContent: "center",
                        backgroundColor: isSelected ? "#7C3AED" : isPro ? "#FFF8EC" : C.backgroundSecondary,
                        borderWidth: isSelected ? 2 : 1.5,
                        borderColor: isSelected ? "#7C3AED" : isPro ? "#F59E0B50" : C.border,
                      }}
                    >
                      {isSelected && (
                        <Feather name="check" size={9} color="#fff" style={{ position: "absolute", top: 5, right: 5 }} />
                      )}
                      <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: isSelected ? "#fff" : isPro ? "#D97706" : C.text }}>
                        {n}
                      </Text>
                      {isPro && !isSelected && <Text style={{ fontSize: 7, color: "#D97706", marginTop: 2 }}>PRO</Text>}
                      {isSelected && <Text style={{ fontSize: 7, color: "#fff", marginTop: 2, opacity: 0.8 }}>✓</Text>}
                    </Pressable>
                  );
                })}
              </View>
              {/* Quick select buttons */}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable onPress={() => setGenSelectedPapers([1,2,3,4,5])} style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: "#F0FDF4", borderRadius: 8, borderWidth: 1, borderColor: "#22C55E30" }}>
                  <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#16A34A" }}>Select Free (1–5)</Text>
                </Pressable>
                <Pressable onPress={() => setGenSelectedPapers([6,7,8,9,10])} style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: "#FFF8EC", borderRadius: 8, borderWidth: 1, borderColor: "#F59E0B40" }}>
                  <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#D97706" }}>Select Pro (6–10)</Text>
                </Pressable>
                <Pressable onPress={() => setGenSelectedPapers([])} style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: C.backgroundSecondary, borderRadius: 8 }}>
                  <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>Clear</Text>
                </Pressable>
              </View>
            </View>

            {/* Lock toggle */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.backgroundSecondary, borderRadius: 12, padding: 12 }}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text }}>🔒 Override Lock Setting</Text>
                <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>Default: Papers 1–5 are free, 6–10 are Pro</Text>
              </View>
              <Switch
                value={genForm.isLocked}
                onValueChange={v => setGenForm(f => ({ ...f, isLocked: v }))}
                trackColor={{ false: C.border, true: "#7C3AED" }}
                thumbColor="#fff"
              />
            </View>

            {/* Batch progress */}
            {batchProgress && (
              <View style={{ backgroundColor: "#F3E8FF", borderRadius: 12, padding: 12, gap: 6, borderWidth: 1, borderColor: "#7C3AED30" }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#7C3AED" }}>
                    Paper {batchProgress.current} of {batchProgress.total}
                  </Text>
                  <Text style={{ fontSize: 12, color: "#7C3AED80" }}>
                    {Math.round((batchProgress.current / batchProgress.total) * 100)}%
                  </Text>
                </View>
                <View style={{ height: 6, backgroundColor: "#7C3AED20", borderRadius: 3, overflow: "hidden" }}>
                  <View style={{ height: "100%", backgroundColor: "#7C3AED", borderRadius: 3, width: `${(batchProgress.current / batchProgress.total) * 100}%` as any }} />
                </View>
                <Text style={{ fontSize: 11, color: "#7C3AED", fontFamily: "Inter_500Medium" }} numberOfLines={1}>{batchProgress.label}</Text>
              </View>
            )}

            {/* Result message */}
            {genMsg && (
              <View style={{ flexDirection: "row", gap: 8, backgroundColor: genMsg.ok ? "#F0FDF4" : "#FEF2F2", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: genMsg.ok ? "#16A34A40" : "#FECACA" }}>
                <Feather name={genMsg.ok ? "check-circle" : "alert-circle"} size={15} color={genMsg.ok ? "#16A34A" : "#DC2626"} style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: genMsg.ok ? "#16A34A" : "#DC2626" }}>{genMsg.text}</Text>
              </View>
            )}

            {/* Generate button */}
            <Pressable
              onPress={handleGenerateBatch}
              disabled={generatingBatch || genSelectedPapers.length === 0}
              style={({ pressed }) => ({
                backgroundColor: genSelectedPapers.length === 0 ? C.backgroundSecondary : "#7C3AED",
                borderRadius: 14, height: 52, alignItems: "center",
                justifyContent: "center", flexDirection: "row", gap: 10,
                opacity: (pressed || generatingBatch) ? 0.7 : 1,
              })}
            >
              {generatingBatch
                ? <ActivityIndicator color="#fff" size="small" />
                : <Feather name="zap" size={18} color={genSelectedPapers.length === 0 ? C.textMuted : "#fff"} />
              }
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: genSelectedPapers.length === 0 ? C.textMuted : "#fff" }}>
                {generatingBatch
                  ? "Generating..."
                  : genSelectedPapers.length === 0
                    ? "Select papers above"
                    : `Generate ${genSelectedPapers.length} Paper${genSelectedPapers.length > 1 ? "s" : ""} — Class ${genForm.class} ${genForm.subject}`}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Upload Form */}
        {showForm && (
          <View style={{ marginHorizontal: 16, marginBottom: 12, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 16, gap: 14 }}>
            <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>📄 New Exam Paper</Text>
            <View style={{ gap: 6 }}>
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
            <View style={{ gap: 6 }}>
              <Text style={s(C).label}>Subject *</Text>
              <TextInput style={s(C).input} value={form.subject} onChangeText={v => setForm(f => ({ ...f, subject: v }))} placeholder="e.g. Physics, Chemistry, Maths" placeholderTextColor={C.textMuted} />
            </View>
            <View style={{ gap: 6 }}>
              <Text style={s(C).label}>Paper Title *</Text>
              <TextInput style={s(C).input} value={form.title} onChangeText={v => setForm(f => ({ ...f, title: v }))} placeholder="e.g. CBSE Class 10 Science 2024 Sample Paper" placeholderTextColor={C.textMuted} />
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={s(C).label}>Total Marks</Text>
                <TextInput style={s(C).input} value={form.totalMarks} onChangeText={v => setForm(f => ({ ...f, totalMarks: v }))} keyboardType="numeric" placeholder="80" placeholderTextColor={C.textMuted} />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={s(C).label}>Duration (min)</Text>
                <TextInput style={s(C).input} value={form.duration} onChangeText={v => setForm(f => ({ ...f, duration: v }))} keyboardType="numeric" placeholder="180" placeholderTextColor={C.textMuted} />
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={s(C).label}>Difficulty</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {DIFFICULTIES.map(d => (
                  <Pressable key={d} onPress={() => setForm(f => ({ ...f, difficulty: d }))}
                    style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center", backgroundColor: form.difficulty === d ? (DIFF_COLORS[d]?.fg ?? C.tint) : C.backgroundSecondary, borderWidth: 1, borderColor: form.difficulty === d ? (DIFF_COLORS[d]?.fg ?? C.tint) : C.border }}>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: form.difficulty === d ? "#fff" : C.textMuted, textTransform: "capitalize" }}>{d}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={s(C).label}>Exam Type (optional)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {["", "JEE", "NEET", "CBSE", "ICSE"].map(et => (
                  <Pressable key={et} onPress={() => setForm(f => ({ ...f, examType: et }))}
                    style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, backgroundColor: form.examType === et ? C.tint : C.backgroundSecondary, borderWidth: 1, borderColor: form.examType === et ? C.tint : C.border }}>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: form.examType === et ? "#fff" : C.textMuted }}>{et === "" ? "Board (default)" : et}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.backgroundSecondary, borderRadius: 12, padding: 12 }}>
              <View>
                <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text }}>🔒 Lock Paper (Pro only)</Text>
                <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>Only paid students can attempt</Text>
              </View>
              <Switch value={form.isLocked} onValueChange={v => setForm(f => ({ ...f, isLocked: v }))} trackColor={{ false: C.border, true: C.tint }} thumbColor="#fff" />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s(C).label}>Question Paper PDF</Text>
              <Pressable onPress={() => pickFile(setQpFile)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.backgroundSecondary, borderRadius: 12, padding: 12, borderWidth: 1.5, borderColor: qpFile ? C.tint : C.border, borderStyle: "dashed", opacity: pressed ? 0.7 : 1 })}>
                <Feather name={qpFile ? "check-circle" : "file-text"} size={18} color={qpFile ? C.tint : C.textMuted} />
                <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: qpFile ? C.tint : C.textMuted }} numberOfLines={1}>{qpFile ? qpFile.name : "Tap to pick Question Paper PDF"}</Text>
                {qpFile && <Pressable onPress={() => setQpFile(null)}><Feather name="x" size={15} color={C.textMuted} /></Pressable>}
              </Pressable>
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s(C).label}>Solution PDF (optional)</Text>
              <Pressable onPress={() => pickFile(setSolFile)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.backgroundSecondary, borderRadius: 12, padding: 12, borderWidth: 1.5, borderColor: solFile ? C.tint : C.border, borderStyle: "dashed", opacity: pressed ? 0.7 : 1 })}>
                <Feather name={solFile ? "check-circle" : "file-text"} size={18} color={solFile ? C.tint : C.textMuted} />
                <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: solFile ? C.tint : C.textMuted }} numberOfLines={1}>{solFile ? solFile.name : "Tap to pick Solution PDF (optional)"}</Text>
                {solFile && <Pressable onPress={() => setSolFile(null)}><Feather name="x" size={15} color={C.textMuted} /></Pressable>}
              </Pressable>
            </View>
            {uploadMsg && (
              <View style={{ flexDirection: "row", gap: 8, backgroundColor: uploadMsg.ok ? C.successLight : "#FEF2F2", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: uploadMsg.ok ? C.tint + "50" : "#FECACA" }}>
                <Feather name={uploadMsg.ok ? "check-circle" : "alert-circle"} size={15} color={uploadMsg.ok ? C.tint : "#DC2626"} style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: uploadMsg.ok ? C.tint : "#DC2626" }}>{uploadMsg.text}</Text>
              </View>
            )}
            <Pressable onPress={handleUpload} disabled={uploading} style={({ pressed }) => ({ backgroundColor: C.tint, borderRadius: 14, height: 50, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: (pressed || uploading) ? 0.7 : 1 })}>
              {uploading ? <ActivityIndicator color="#fff" size="small" /> : <Feather name="upload-cloud" size={17} color="#fff" />}
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>{uploading ? "Uploading & Extracting..." : "Upload Paper"}</Text>
            </Pressable>
          </View>
        )}

        {/* Papers list */}
        <View style={{ paddingHorizontal: 16, gap: 10 }}>
          <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textMuted, marginBottom: 4 }}>
            {papers.length} paper{papers.length !== 1 ? "s" : ""} total
          </Text>
          {papers.length === 0
            ? (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <Text style={{ fontSize: 36, marginBottom: 12 }}>📄</Text>
                <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.textMuted }}>No papers yet</Text>
                <Text style={{ fontSize: 13, color: C.textMuted, marginTop: 4 }}>Upload a PDF or generate AI papers above</Text>
              </View>
            )
            : papers.map(p => {
              const qCount = Array.isArray(p.sections) ? p.sections.reduce((acc: number, sec: any) => acc + (sec.questions?.length ?? 0), 0) : 0;
              const dc = DIFF_COLORS[p.difficulty] ?? { bg: C.backgroundSecondary, fg: C.textMuted };
              const genStatusBadge = p.generationStatus === "done" ? { label: "✅ Done", bg: "#F0FDF4", fg: "#16A34A" }
                : p.generationStatus === "failed" ? { label: "❌ Failed", bg: "#FEF2F2", fg: "#DC2626" }
                : p.generatedBy ? { label: "⏳ Pending", bg: "#FFFBEB", fg: "#D97706" } : null;
              const isRegening = regenId === p.id;

              return (
                <View key={p.id} style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14 }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.text }} numberOfLines={2}>{p.title}</Text>
                      <Text style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>Class {p.class} · {p.board} · {p.subject}</Text>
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
                        {genStatusBadge && (
                          <View style={{ backgroundColor: genStatusBadge.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                            <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: genStatusBadge.fg }}>{genStatusBadge.label}</Text>
                          </View>
                        )}
                      </View>
                    </View>

                    {/* Actions column */}
                    <View style={{ gap: 5, alignItems: "flex-end" }}>
                      <Pressable onPress={() => doDelete(p.id, p.title)} style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center" }}>
                        <Feather name="trash-2" size={13} color="#DC2626" />
                      </Pressable>
                      <Pressable onPress={() => doToggleLock(p.id)} style={{ paddingHorizontal: 7, paddingVertical: 4, borderRadius: 7, backgroundColor: p.isLocked ? "#FFFBEB" : C.backgroundSecondary }}>
                        <Text style={{ fontSize: 9, fontFamily: "Inter_700Bold", color: p.isLocked ? "#D97706" : C.textMuted }}>{p.isLocked ? "🔒 Pro" : "🔓 Free"}</Text>
                      </Pressable>
                      <Pressable onPress={() => doTogglePublish(p.id)} style={{ paddingHorizontal: 7, paddingVertical: 4, borderRadius: 7, backgroundColor: p.isPublished ? "#F0FDF4" : C.backgroundSecondary, borderWidth: 1, borderColor: p.isPublished ? "#16A34A40" : C.border }}>
                        <Text style={{ fontSize: 9, fontFamily: "Inter_700Bold", color: p.isPublished ? "#16A34A" : C.textMuted }}>{p.isPublished ? "👁 Live" : "Hidden"}</Text>
                      </Pressable>
                    </View>
                  </View>

                  {/* Bottom row: Preview + Solutions + Regen */}
                  <View style={{ flexDirection: "row", gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.borderLight }}>
                    <Pressable onPress={() => setPreviewPaper(p)} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: C.backgroundSecondary, borderRadius: 8, paddingVertical: 7 }}>
                      <Feather name="eye" size={12} color={C.textMuted} />
                      <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>Preview</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => doGenerateSolutions(p)}
                      disabled={genSolId === p.id}
                      style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: "#EFF6FF", borderRadius: 8, paddingVertical: 7, opacity: genSolId === p.id ? 0.6 : 1 }}
                    >
                      {genSolId === p.id ? <ActivityIndicator size="small" color="#2563EB" /> : <Feather name="book-open" size={12} color="#2563EB" />}
                      <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: "#2563EB" }}>
                        {genSolId === p.id ? "..." : "Solutions"}
                      </Text>
                    </Pressable>
                    {p.generatedBy && (
                      <Pressable onPress={() => doRegenerate(p)} disabled={isRegening} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: "#F3E8FF", borderRadius: 8, paddingVertical: 7, opacity: isRegening ? 0.6 : 1 }}>
                        {isRegening ? <ActivityIndicator size="small" color="#7C3AED" /> : <Feather name="refresh-cw" size={12} color="#7C3AED" />}
                        <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: "#7C3AED" }}>{isRegening ? "..." : "Regen"}</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })
          }
        </View>
      </ScrollView>
    </>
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

// ─── Blogs Tab ────────────────────────────────────────────────────────────────
const BLOG_EMPTY = { title: "", content: "", excerpt: "", author: "Eden Team", tags: "" };

function BlogsTab({ C }: { C: any }) {
  const [blogs, setBlogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(BLOG_EMPTY);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await adminFetch("/blogs");
      setBlogs(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, []);

  async function handleCreate() {
    if (!form.title.trim() || !form.content.trim()) {
      setSaveMsg({ text: "Title and Content are required.", ok: false }); return;
    }
    setSaving(true); setSaveMsg(null);
    try {
      await adminFetch("/blogs", { method: "POST", body: JSON.stringify(form) });
      setForm(BLOG_EMPTY);
      setShowForm(false);
      load();
    } catch (e: any) {
      setSaveMsg({ text: e.message ?? "Failed to publish", ok: false });
    } finally { setSaving(false); }
  }

  async function togglePublish(id: number, current: boolean) {
    try {
      await adminFetch(`/blogs/${id}`, { method: "PATCH", body: JSON.stringify({ isPublished: !current }) });
      setBlogs(prev => prev.map(b => b.id === id ? { ...b, isPublished: !current } : b));
    } catch (e: any) {
      if (Platform.OS === "web") window.alert(e.message); else Alert.alert("Error", e.message);
    }
  }

  async function doDelete(id: number, title: string) {
    const proceed = async () => {
      try {
        await adminFetch(`/blogs/${id}`, { method: "DELETE" });
        setBlogs(prev => prev.filter(b => b.id !== id));
      } catch (e: any) {
        if (Platform.OS === "web") window.alert(e.message); else Alert.alert("Error", e.message);
      }
    };
    if (Platform.OS === "web") { if (window.confirm(`Delete "${title}"?`)) proceed(); }
    else Alert.alert("Delete Blog", `Delete "${title}"?`, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: proceed }]);
  }

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color={C.tint} />;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.tint} />}
    >
      {/* Create button */}
      <Pressable
        onPress={() => { setShowForm(!showForm); setSaveMsg(null); }}
        style={({ pressed }) => ({
          backgroundColor: showForm ? C.backgroundSecondary : C.tint,
          borderRadius: 14, height: 48, alignItems: "center", justifyContent: "center",
          flexDirection: "row", gap: 8, opacity: pressed ? 0.8 : 1,
        })}
      >
        <Feather name={showForm ? "x" : "edit-3"} size={16} color={showForm ? C.textMuted : "#fff"} />
        <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: showForm ? C.textMuted : "#fff" }}>
          {showForm ? "Cancel" : "Write New Blog"}
        </Text>
      </Pressable>

      {/* Create form */}
      {showForm && (
        <View style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>New Blog Post</Text>

          <View style={{ gap: 6 }}>
            <Text style={s(C).label}>Title *</Text>
            <TextInput
              style={s(C).input}
              value={form.title}
              onChangeText={v => setForm(f => ({ ...f, title: v }))}
              placeholder="e.g. Top 5 Tips to Score 90+ in Physics"
              placeholderTextColor={C.textMuted}
            />
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s(C).label}>Author</Text>
              <TextInput
                style={s(C).input}
                value={form.author}
                onChangeText={v => setForm(f => ({ ...f, author: v }))}
                placeholder="Eden Team"
                placeholderTextColor={C.textMuted}
              />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s(C).label}>Tags (comma-separated)</Text>
              <TextInput
                style={s(C).input}
                value={form.tags}
                onChangeText={v => setForm(f => ({ ...f, tags: v }))}
                placeholder="Physics, JEE"
                placeholderTextColor={C.textMuted}
              />
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={s(C).label}>Short Excerpt</Text>
            <TextInput
              style={s(C).input}
              value={form.excerpt}
              onChangeText={v => setForm(f => ({ ...f, excerpt: v }))}
              placeholder="One-line summary shown in the blog list"
              placeholderTextColor={C.textMuted}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={s(C).label}>Content * (Markdown supported)</Text>
            <TextInput
              style={[s(C).input, { height: 180, paddingTop: 12, textAlignVertical: "top" }]}
              value={form.content}
              onChangeText={v => setForm(f => ({ ...f, content: v }))}
              placeholder={"## Introduction\n\nWrite your blog post here.\n\n- Tip 1\n- Tip 2\n\n## Section 2\n\nMore content..."}
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={8}
            />
          </View>

          {saveMsg && (
            <View style={{ flexDirection: "row", gap: 8, backgroundColor: saveMsg.ok ? C.successLight : "#FEF2F2", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: saveMsg.ok ? C.tint + "50" : "#FECACA" }}>
              <Feather name={saveMsg.ok ? "check-circle" : "alert-circle"} size={15} color={saveMsg.ok ? C.tint : "#DC2626"} style={{ marginTop: 1 }} />
              <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: saveMsg.ok ? C.tint : "#DC2626" }}>{saveMsg.text}</Text>
            </View>
          )}

          <Pressable
            onPress={handleCreate}
            disabled={saving}
            style={({ pressed }) => ({ backgroundColor: C.tint, borderRadius: 14, height: 50, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: (pressed || saving) ? 0.7 : 1 })}
          >
            {saving ? <ActivityIndicator color="#fff" size="small" /> : <Feather name="send" size={16} color="#fff" />}
            <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>{saving ? "Publishing..." : "Publish Blog"}</Text>
          </Pressable>
        </View>
      )}

      {/* Blog list */}
      {blogs.length === 0 ? (
        <View style={{ alignItems: "center", paddingVertical: 40 }}>
          <Text style={{ fontSize: 36, marginBottom: 12 }}>📝</Text>
          <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.textMuted }}>No blogs yet</Text>
          <Text style={{ fontSize: 13, color: C.textMuted, marginTop: 4 }}>Tap "Write New Blog" to get started</Text>
        </View>
      ) : blogs.map(blog => (
        <View key={blog.id} style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.text }} numberOfLines={2}>{blog.title}</Text>
              {blog.excerpt ? <Text style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }} numberOfLines={1}>{blog.excerpt}</Text> : null}
              <View style={{ flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                <View style={{ backgroundColor: blog.isPublished ? C.successLight : C.backgroundSecondary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                  <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: blog.isPublished ? C.tint : C.textMuted }}>
                    {blog.isPublished ? "✓ Published" : "Hidden"}
                  </Text>
                </View>
                {blog.tags ? (
                  <View style={{ backgroundColor: "#F3E8FF", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                    <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "#7C3AED" }} numberOfLines={1}>{blog.tags}</Text>
                  </View>
                ) : null}
                <Text style={{ fontSize: 10, color: C.textMuted, alignSelf: "center" }}>
                  ✍️ {blog.author}
                </Text>
              </View>
            </View>
            <Pressable onPress={() => doDelete(blog.id, blog.title)} style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center" }}>
              <Feather name="trash-2" size={13} color="#DC2626" />
            </Pressable>
          </View>

          <View style={{ flexDirection: "row", gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.borderLight }}>
            <Pressable
              onPress={() => togglePublish(blog.id, blog.isPublished)}
              style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 10, paddingVertical: 8, backgroundColor: blog.isPublished ? "#FFFBEB" : C.successLight }}
            >
              <Feather name={blog.isPublished ? "eye-off" : "eye"} size={13} color={blog.isPublished ? "#D97706" : C.tint} />
              <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: blog.isPublished ? "#D97706" : C.tint }}>
                {blog.isPublished ? "Hide" : "Publish"}
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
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
    { key: "blogs", label: "Blogs", icon: "edit-3" },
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
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Eden AI · Dhruv</Text>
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
        {tab === "blogs" && <BlogsTab C={C} />}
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
