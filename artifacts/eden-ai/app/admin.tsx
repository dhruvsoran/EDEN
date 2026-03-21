import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState, useCallback } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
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

type Tab = "dashboard" | "students" | "logs";

// ------ Dashboard Tab ------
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
      {/* Stats grid */}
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

      {/* This week */}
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

      {/* Class distribution */}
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

      {/* AI feature usage */}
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

// ------ Students Tab ------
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
    if (Platform.OS === "web") {
      if (window.confirm(`Delete ${student.fullName} permanently? This cannot be undone.`)) {
        doDelete(student.id);
      }
    } else {
      Alert.alert("Delete Student", `Permanently delete ${student.fullName}? All their data will be removed and cannot be recovered.`, [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => doDelete(student.id) },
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
    const msg = `${label} for ${student.fullName}?`;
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
      if (window.confirm(msg)) doIt();
    } else {
      Alert.alert("Update Plan", msg, [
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
          <TextInput
            style={{ flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", color: C.text }}
            value={search}
            onChangeText={setSearch}
            placeholder="Search students..."
            placeholderTextColor={C.textMuted}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 10 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadStudents(); }} tintColor={C.tint} />}
      >
        {filtered.length === 0
          ? <Text style={{ textAlign: "center", color: C.textMuted, marginTop: 40 }}>No students found</Text>
          : filtered.map(s => (
            <View key={s.id} style={{ backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.tint }}>{s.fullName[0]?.toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text }}>{s.fullName}</Text>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 1 }}>
                    Class {s.class} · {s.board} · {s.schoolName}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                    <View style={{ backgroundColor: C.successLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: C.tint }}>⭐ {s.edenScore}</Text>
                    </View>
                    <View style={{ backgroundColor: C.backgroundSecondary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>🤖 {s.aiInteractions} AI calls</Text>
                    </View>
                    {(s.class === "10" || s.class === "12") && (
                      <View style={{ backgroundColor: "#FFFBEB", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                        <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: "#D97706" }}>🎯 Board Year</Text>
                      </View>
                    )}
                    <View style={{ backgroundColor: s.plan === "paid" ? "#F0FDF4" : C.backgroundSecondary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: s.plan === "paid" ? "#10B981" : C.border }}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: s.plan === "paid" ? "#10B981" : C.textMuted }}>
                        {s.plan === "paid" ? "⭐ Pro" : "Free"}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={{ gap: 6, alignItems: "flex-end" }}>
                  <Pressable
                    onPress={() => confirmDelete(s)}
                    style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: C.urgentLight, alignItems: "center", justifyContent: "center" }}
                  >
                    <Feather name="trash-2" size={15} color={C.urgent} />
                  </Pressable>
                  <Pressable
                    onPress={() => doUpgrade(s)}
                    style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: s.plan === "paid" ? C.backgroundSecondary : "#10B981" }}
                  >
                    <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: s.plan === "paid" ? C.textMuted : "#fff" }}>
                      {s.plan === "paid" ? "↓ Free" : "⭐ Pro"}
                    </Text>
                  </Pressable>
                </View>
              </View>
              <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.borderLight }}>
                <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>
                  📱 {s.parentWhatsapp} · Joined {new Date(s.createdAt).toLocaleDateString("en-IN")}
                </Text>
              </View>
            </View>
          ))
        }
      </ScrollView>
    </View>
  );
}

// ------ AI Logs Tab ------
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
      {/* Filter chips */}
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

// ------ Main Admin Screen ------
export default function AdminScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("dashboard");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: "dashboard", label: "Dashboard", icon: "bar-chart-2" },
    { key: "students", label: "Students", icon: "users" },
    { key: "logs", label: "AI Logs", icon: "activity" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{ backgroundColor: C.surface, paddingTop: topPad + 4, paddingBottom: 12, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable onPress={() => router.replace("/(auth)/login")} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.backgroundSecondary, alignItems: "center", justifyContent: "center" }}>
          <Feather name="arrow-left" size={18} color={C.text} />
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
            style={{ flex: 1, alignItems: "center", paddingVertical: 10, gap: 4, borderBottomWidth: 2, borderBottomColor: tab === t.key ? C.tint : "transparent" }}
          >
            <Feather name={t.icon as any} size={17} color={tab === t.key ? C.tint : C.textMuted} />
            <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: tab === t.key ? C.tint : C.textMuted }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        {tab === "dashboard" && <DashboardTab C={C} />}
        {tab === "students" && <StudentsTab C={C} />}
        {tab === "logs" && <LogsTab C={C} />}
      </View>
    </View>
  );
}
