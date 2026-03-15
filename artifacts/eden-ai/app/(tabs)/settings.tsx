import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useTheme } from "@/context/ThemeContext";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

const CLASSES = ["6", "7", "8", "9"];
const BOARDS = ["CBSE", "ICSE", "State Board"];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const C = useColors();
  const { isDark, toggleTheme } = useTheme();
  const { student, logout, refreshStudent } = useStudent();

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(student?.fullName ?? "");
  const [selectedClass, setSelectedClass] = useState(student?.class ?? "");
  const [selectedBoard, setSelectedBoard] = useState(student?.board ?? "");
  const [schoolName, setSchoolName] = useState(student?.schoolName ?? "");
  const [parentWhatsapp, setParentWhatsapp] = useState(student?.parentWhatsapp ?? "");

  async function saveProfile() {
    if (!student) return;
    if (!fullName.trim() || !selectedClass || !selectedBoard || !schoolName.trim() || !parentWhatsapp.trim()) {
      Alert.alert("Missing fields", "Please fill in all fields.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/students/${student.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          class: selectedClass,
          board: selectedBoard,
          schoolName: schoolName.trim(),
          parentWhatsapp: parentWhatsapp.trim(),
        }),
      });
      if (res.ok) {
        await refreshStudent();
        setEditing(false);
        Alert.alert("Saved!", "Your profile has been updated.");
      } else {
        Alert.alert("Error", "Could not save profile.");
      }
    } catch {
      Alert.alert("Error", "Network error, please try again.");
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    setFullName(student?.fullName ?? "");
    setSelectedClass(student?.class ?? "");
    setSelectedBoard(student?.board ?? "");
    setSchoolName(student?.schoolName ?? "");
    setParentWhatsapp(student?.parentWhatsapp ?? "");
    setEditing(false);
  }

  function handleLogout() {
    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: () => {
          logout();
          router.replace("/(auth)/welcome");
        },
      },
    ]);
  }

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.background },
    header: {
      paddingTop: topPad + 12,
      paddingHorizontal: 20,
      paddingBottom: 16,
      backgroundColor: C.surface,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: { fontSize: 24, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 },
    editBtn: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 10,
      backgroundColor: editing ? C.urgent + "18" : C.successLight,
      borderWidth: 1,
      borderColor: editing ? C.urgent + "40" : C.tint + "40",
    },
    editBtnText: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: editing ? C.urgent : C.tint,
    },
    scrollContent: { paddingBottom: 120 },

    // Profile card
    profileCard: {
      margin: 16,
      backgroundColor: C.surface,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: C.border,
    },
    sectionLabel: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
      color: C.textMuted,
      textTransform: "uppercase",
      letterSpacing: 1,
      marginBottom: 16,
    },
    avatarRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      marginBottom: 20,
    },
    avatar: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: C.successLight,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: C.tint + "40",
    },
    avatarText: {
      fontSize: 22,
      fontFamily: "Inter_700Bold",
      color: C.tint,
    },
    nameBlock: { flex: 1 },
    nameText: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
    classBoardText: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 },
    scoreRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
    scoreText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.tint },

    // Form fields
    fieldGroup: { gap: 6, marginBottom: 14 },
    label: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.textSecondary, letterSpacing: 0.3 },
    input: {
      height: 48,
      backgroundColor: C.backgroundSecondary,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: C.border,
      paddingHorizontal: 14,
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: C.text,
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: C.borderLight,
    },
    infoKey: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted },
    infoVal: { fontSize: 14, fontFamily: "Inter_500Medium", color: C.text },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: C.backgroundSecondary,
      borderWidth: 1.5,
      borderColor: C.border,
    },
    chipActive: { backgroundColor: C.tint, borderColor: C.tint },
    chipText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
    chipTextActive: { color: "#fff" },
    saveBtn: {
      backgroundColor: C.tint,
      borderRadius: 14,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 8,
    },
    saveBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },

    // Settings rows
    settingsGroup: {
      marginHorizontal: 16,
      marginBottom: 16,
      backgroundColor: C.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: C.border,
      overflow: "hidden",
    },
    settingRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 14,
      borderBottomWidth: 1,
      borderBottomColor: C.borderLight,
    },
    settingRowLast: {
      borderBottomWidth: 0,
    },
    settingIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    settingLabel: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium", color: C.text },
    settingValue: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted },
    sectionTitle: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
      color: C.textMuted,
      textTransform: "uppercase",
      letterSpacing: 1,
      marginHorizontal: 20,
      marginBottom: 8,
      marginTop: 24,
    },
    logoutBtn: {
      marginHorizontal: 16,
      marginTop: 8,
      backgroundColor: C.urgentLight,
      borderRadius: 16,
      paddingVertical: 14,
      alignItems: "center",
      borderWidth: 1,
      borderColor: C.urgent + "30",
    },
    logoutText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.urgent },
    versionText: {
      textAlign: "center",
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: C.textMuted,
      marginTop: 24,
    },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Settings</Text>
        {student && (
          <Pressable style={s.editBtn} onPress={editing ? cancelEdit : () => setEditing(true)}>
            <Text style={s.editBtnText}>{editing ? "Cancel" : "Edit Profile"}</Text>
          </Pressable>
        )}
      </View>

      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile card */}
        {student && (
          <View style={s.profileCard}>
            <Text style={s.sectionLabel}>Profile</Text>

            {!editing ? (
              <>
                <View style={s.avatarRow}>
                  <View style={s.avatar}>
                    <Text style={s.avatarText}>{student.fullName.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={s.nameBlock}>
                    <Text style={s.nameText}>{student.fullName}</Text>
                    <Text style={s.classBoardText}>Class {student.class} · {student.board}</Text>
                    <View style={s.scoreRow}>
                      <Feather name="star" size={12} color={C.tint} />
                      <Text style={s.scoreText}>Eden Score: {student.edenScore}</Text>
                    </View>
                  </View>
                </View>
                <View>
                  {[
                    { key: "School", val: student.schoolName },
                    { key: "Parent WhatsApp", val: student.parentWhatsapp },
                    { key: "Board", val: student.board },
                  ].map((row, i) => (
                    <View key={row.key} style={[s.infoRow, i === 2 && { borderBottomWidth: 0 }]}>
                      <Text style={s.infoKey}>{row.key}</Text>
                      <Text style={s.infoVal}>{row.val}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <>
                <View style={s.fieldGroup}>
                  <Text style={s.label}>Full Name</Text>
                  <TextInput
                    style={s.input}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Your full name"
                    placeholderTextColor={C.textMuted}
                    autoCapitalize="words"
                  />
                </View>

                <View style={s.fieldGroup}>
                  <Text style={s.label}>Class</Text>
                  <View style={s.chips}>
                    {CLASSES.map(c => (
                      <Pressable
                        key={c}
                        style={[s.chip, selectedClass === c && s.chipActive]}
                        onPress={() => setSelectedClass(c)}
                      >
                        <Text style={[s.chipText, selectedClass === c && s.chipTextActive]}>Class {c}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={s.fieldGroup}>
                  <Text style={s.label}>Board</Text>
                  <View style={s.chips}>
                    {BOARDS.map(b => (
                      <Pressable
                        key={b}
                        style={[s.chip, selectedBoard === b && s.chipActive]}
                        onPress={() => setSelectedBoard(b)}
                      >
                        <Text style={[s.chipText, selectedBoard === b && s.chipTextActive]}>{b}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View style={s.fieldGroup}>
                  <Text style={s.label}>School Name</Text>
                  <TextInput
                    style={s.input}
                    value={schoolName}
                    onChangeText={setSchoolName}
                    placeholder="Your school"
                    placeholderTextColor={C.textMuted}
                    autoCapitalize="words"
                  />
                </View>

                <View style={s.fieldGroup}>
                  <Text style={s.label}>Parent WhatsApp</Text>
                  <TextInput
                    style={s.input}
                    value={parentWhatsapp}
                    onChangeText={setParentWhatsapp}
                    placeholder="+91 98765 43210"
                    placeholderTextColor={C.textMuted}
                    keyboardType="phone-pad"
                  />
                </View>

                <Pressable
                  style={[s.saveBtn, saving && { opacity: 0.7 }]}
                  onPress={saveProfile}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={s.saveBtnText}>Save Changes</Text>
                  )}
                </Pressable>
              </>
            )}
          </View>
        )}

        {/* Appearance */}
        <Text style={s.sectionTitle}>Appearance</Text>
        <View style={s.settingsGroup}>
          <View style={[s.settingRow, s.settingRowLast]}>
            <View style={[s.settingIcon, { backgroundColor: isDark ? "#2A2A3A" : "#EEF0FF" }]}>
              <Feather name={isDark ? "moon" : "sun"} size={18} color={isDark ? "#8B8BFF" : "#F5A623"} />
            </View>
            <Text style={s.settingLabel}>Dark Mode</Text>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: C.border, true: C.tint + "80" }}
              thumbColor={isDark ? C.tint : C.surface}
            />
          </View>
        </View>

        {/* Account */}
        <Text style={s.sectionTitle}>Account</Text>
        <View style={s.settingsGroup}>
          <View style={s.settingRow}>
            <View style={[s.settingIcon, { backgroundColor: C.blueLight }]}>
              <Feather name="user" size={18} color={C.blue} />
            </View>
            <Text style={s.settingLabel}>Name</Text>
            <Text style={s.settingValue}>{student?.fullName ?? "—"}</Text>
          </View>
          <View style={s.settingRow}>
            <View style={[s.settingIcon, { backgroundColor: C.successLight }]}>
              <Feather name="award" size={18} color={C.tint} />
            </View>
            <Text style={s.settingLabel}>Eden Score</Text>
            <Text style={[s.settingValue, { color: C.tint, fontFamily: "Inter_700Bold" }]}>{student?.edenScore ?? "—"}</Text>
          </View>
          <View style={[s.settingRow, s.settingRowLast]}>
            <View style={[s.settingIcon, { backgroundColor: C.warnLight }]}>
              <Feather name="phone" size={18} color={C.warn} />
            </View>
            <Text style={s.settingLabel}>Parent WhatsApp</Text>
            <Text style={s.settingValue}>{student?.parentWhatsapp ?? "—"}</Text>
          </View>
        </View>

        {/* About */}
        <Text style={s.sectionTitle}>About</Text>
        <View style={s.settingsGroup}>
          <View style={s.settingRow}>
            <View style={[s.settingIcon, { backgroundColor: C.successLight }]}>
              <Feather name="feather" size={18} color={C.tint} />
            </View>
            <Text style={s.settingLabel}>Eden AI</Text>
            <Text style={s.settingValue}>v1.0.0</Text>
          </View>
          <View style={[s.settingRow, s.settingRowLast]}>
            <View style={[s.settingIcon, { backgroundColor: C.backgroundSecondary }]}>
              <Feather name="info" size={18} color={C.textMuted} />
            </View>
            <Text style={s.settingLabel}>For Class 6–9 Students</Text>
            <Text style={s.settingValue}>India</Text>
          </View>
        </View>

        {/* Logout */}
        {student && (
          <Pressable style={s.logoutBtn} onPress={handleLogout}>
            <Text style={s.logoutText}>Log Out</Text>
          </Pressable>
        )}

        {!student && (
          <Pressable
            style={[s.logoutBtn, { backgroundColor: C.successLight, borderColor: C.tint + "30" }]}
            onPress={() => router.push("/(auth)/login")}
          >
            <Text style={[s.logoutText, { color: C.tint }]}>Sign In</Text>
          </Pressable>
        )}

        <Text style={s.versionText}>Eden AI · Made with love for students</Text>
      </ScrollView>
    </View>
  );
}
