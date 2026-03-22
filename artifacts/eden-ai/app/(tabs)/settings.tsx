import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState, useEffect } from "react";
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useTheme } from "@/context/ThemeContext";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";
import { SpringButton } from "@/components/SpringButton";
import { EmojiLoader } from "@/components/EmojiLoader";

const CLASSES = ["10", "11", "12"];
const BOARDS = ["CBSE", "ICSE", "State Board"];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const C = useColors();
  const { isDark, toggleTheme } = useTheme();
  const { student, logout, refreshStudent } = useStudent();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [fullName, setFullName] = useState(student?.fullName ?? "");
  const [selectedClass, setSelectedClass] = useState(student?.class ?? "");
  const [selectedBoard, setSelectedBoard] = useState(student?.board ?? "");
  const [schoolName, setSchoolName] = useState(student?.schoolName ?? "");
  const [parentWhatsapp, setParentWhatsapp] = useState(student?.parentWhatsapp ?? "");
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);

  // Load saved photo on mount
  useEffect(() => {
    if (student) {
      AsyncStorage.getItem(`profile_photo_${student.id}`).then(photo => {
        if (photo) setProfilePhoto(photo);
      });
    }
  }, [student]);

  async function pickPhoto() {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const photoData = asset.base64
        ? `data:image/jpeg;base64,${asset.base64}`
        : asset.uri;
      setProfilePhoto(photoData);
      if (student) {
        await AsyncStorage.setItem(`profile_photo_${student.id}`, photoData);
      }
    }
  }

  async function removePhoto() {
    setProfilePhoto(null);
    if (student) {
      await AsyncStorage.removeItem(`profile_photo_${student.id}`);
    }
  }

  async function saveProfile() {
    if (!student) return;
    setSaveError("");
    if (!fullName.trim() || !selectedClass || !selectedBoard || !schoolName.trim() || !parentWhatsapp.trim()) {
      setSaveError("Please fill in all fields before saving.");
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
        setSaveError("");
      } else {
        setSaveError("Failed to save profile. Please try again.");
      }
    } catch {
      setSaveError("Network error. Check your connection.");
    }
    setSaving(false);
  }

  function handleLogout() {
    if (Platform.OS === "web") {
      if (!window.confirm("Log out of Eden?")) return;
      logout();
    } else {
      Alert.alert("Log out", "Are you sure you want to log out?", [
        { text: "Cancel", style: "cancel" },
        { text: "Log out", style: "destructive", onPress: logout },
      ]);
    }
  }

  if (!student) {
    return (
      <View style={{ flex: 1, backgroundColor: C.background }}>
        <EmojiLoader message="Loading profile..." emojis={["⚙️", "👤", "📱", "🎓"]} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.background }}
      contentContainerStyle={{ paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={{ paddingTop: topPad + 12, paddingHorizontal: 20, paddingBottom: 20, backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border }}>
        <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 }}>Settings</Text>
      </View>

      {/* Profile card */}
      <View style={{ marginHorizontal: 16, marginTop: 20, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.border, overflow: "hidden" }}>
        {/* Avatar */}
        <View style={{ alignItems: "center", paddingTop: 28, paddingBottom: 20, backgroundColor: C.isDark ? C.backgroundSecondary : "#F0FDF4" }}>

          {/* ✅ Profile photo with upload button */}
          <TouchableOpacity onPress={pickPhoto} style={{ position: "relative", marginBottom: 12 }}>
            {profilePhoto ? (
              <Image
                source={{ uri: profilePhoto }}
                style={{ width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: C.tint }}
              />
            ) : (
              <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: C.tint, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: C.tint + "60" }}>
                <Text style={{ fontSize: 30, fontFamily: "Inter_700Bold", color: "#fff" }}>
                  {student.fullName?.[0]?.toUpperCase() ?? "?"}
                </Text>
              </View>
            )}
            {/* Camera icon overlay */}
            <View style={{ position: "absolute", bottom: 0, right: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: C.tint, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: C.surface }}>
              <Feather name="camera" size={12} color="#fff" />
            </View>
          </TouchableOpacity>

          {/* Remove photo option */}
          {profilePhoto && (
            <TouchableOpacity onPress={removePhoto} style={{ marginBottom: 8 }}>
              <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.urgent }}>Remove photo</Text>
            </TouchableOpacity>
          )}

          {!profilePhoto && (
            <TouchableOpacity onPress={pickPhoto} style={{ marginBottom: 8 }}>
              <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.tint }}>Upload photo</Text>
            </TouchableOpacity>
          )}

          <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text }}>{student.fullName}</Text>
          <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 4 }}>
            Class {student.class} · {student.board}
          </Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            <View style={{ backgroundColor: C.successLight, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: C.tint + "30" }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.tint }}>Class {student.class}</Text>
            </View>
            <View style={{ backgroundColor: C.blueLight, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: C.blue + "30" }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.blue }}>{student.board}</Text>
            </View>
            {student.plan === "paid" && (
              <View style={{ backgroundColor: "#FEF3C7", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: "#F59E0B30" }}>
                <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#D97706" }}>⭐ Pro</Text>
              </View>
            )}
          </View>
        </View>

        <View style={{ padding: 16, gap: 12 }}>
          {[
            { icon: "user", label: "Full Name", val: student.fullName },
            { icon: "book", label: "Class", val: `Class ${student.class}` },
            { icon: "award", label: "Board", val: student.board },
            { icon: "home", label: "School", val: student.schoolName },
            { icon: "phone", label: "Parent WhatsApp", val: student.parentWhatsapp },
          ].map(item => (
            <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.gray100, alignItems: "center", justifyContent: "center" }}>
                <Feather name={item.icon as any} size={16} color={C.textMuted} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>{item.label}</Text>
                <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text }}>{item.val}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          <SpringButton
            style={{ backgroundColor: C.backgroundSecondary, borderRadius: 12, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.border, flexDirection: "row", gap: 8 }}
            onPress={() => setEditing(!editing)}
          >
            <Feather name={editing ? "x" : "edit-2"} size={15} color={C.textSecondary} />
            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.textSecondary }}>
              {editing ? "Cancel editing" : "Edit Profile"}
            </Text>
          </SpringButton>
        </View>
      </View>

      {/* Plan Banner */}
      {student.plan === "paid" ? (
        <LinearGradient
          colors={["#10B981", "#047857"]}
          style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 16, padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        >
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22 }}>⭐</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" }}>Eden Pro Member</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.85)", marginTop: 2 }}>
              Unlimited exam papers, notes & all features
            </Text>
          </View>
        </LinearGradient>
      ) : (
        <Pressable onPress={() => router.push("/upgrade")}>
          <LinearGradient
            colors={["#065F46", "#10B981"]}
            style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 16, padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}>
              <Feather name="zap" size={20} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" }}>Upgrade to Eden Pro</Text>
              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.85)", marginTop: 2 }}>
                Unlimited exam papers · ₹10/month
              </Text>
            </View>
            <Feather name="arrow-right" size={18} color="rgba(255,255,255,0.8)" />
          </LinearGradient>
        </Pressable>
      )}

      {/* Edit form */}
      {editing && (
        <View style={{ marginHorizontal: 16, marginTop: 16, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.tint + "50", padding: 20, gap: 16 }}>
          <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text }}>Edit Profile</Text>

          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: C.textSecondary }]}>Full Name</Text>
            <TextInput
              style={[styles.input, { backgroundColor: C.backgroundSecondary, borderColor: C.border, color: C.text }]}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
              placeholderTextColor={C.textMuted}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: C.textSecondary }]}>Class</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {CLASSES.map(c => (
                <SpringButton key={c} scaleDown={0.9}
                  style={[styles.chip, { backgroundColor: selectedClass === c ? C.tint : C.backgroundSecondary, borderColor: selectedClass === c ? C.tint : C.border }]}
                  onPress={() => setSelectedClass(c)}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: selectedClass === c ? "#fff" : C.textSecondary }}>Class {c}</Text>
                </SpringButton>
              ))}
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: C.textSecondary }]}>Board</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {BOARDS.map(b => (
                <SpringButton key={b} scaleDown={0.9}
                  style={[styles.chip, { backgroundColor: selectedBoard === b ? C.tint : C.backgroundSecondary, borderColor: selectedBoard === b ? C.tint : C.border }]}
                  onPress={() => setSelectedBoard(b)}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: selectedBoard === b ? "#fff" : C.textSecondary }}>{b}</Text>
                </SpringButton>
              ))}
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: C.textSecondary }]}>School Name</Text>
            <TextInput
              style={[styles.input, { backgroundColor: C.backgroundSecondary, borderColor: C.border, color: C.text }]}
              value={schoolName}
              onChangeText={setSchoolName}
              placeholder="School name"
              placeholderTextColor={C.textMuted}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.label, { color: C.textSecondary }]}>Parent WhatsApp</Text>
            <TextInput
              style={[styles.input, { backgroundColor: C.backgroundSecondary, borderColor: C.border, color: C.text }]}
              value={parentWhatsapp}
              onChangeText={setParentWhatsapp}
              placeholder="+91 98765 43210"
              placeholderTextColor={C.textMuted}
              keyboardType="phone-pad"
            />
          </View>

          {saveError.length > 0 && (
            <View style={{ flexDirection: "row", gap: 8, backgroundColor: C.urgentLight, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: C.urgent + "40", alignItems: "flex-start" }}>
              <Feather name="alert-circle" size={14} color={C.urgent} style={{ marginTop: 1 }} />
              <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.urgent, flex: 1 }}>{saveError}</Text>
            </View>
          )}

          <SpringButton
            style={{ backgroundColor: C.tint, borderRadius: 12, height: 48, alignItems: "center", justifyContent: "center" }}
            onPress={saveProfile}
            disabled={saving}
          >
            <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" }}>
              {saving ? "Saving..." : "Save Changes"}
            </Text>
          </SpringButton>
        </View>
      )}

      {/* Appearance */}
      <View style={{ marginHorizontal: 16, marginTop: 20, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 16 }}>
        <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 14 }}>Appearance</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: isDark ? "#1F2937" : "#F3F4F6", alignItems: "center", justifyContent: "center" }}>
            <Feather name={isDark ? "moon" : "sun"} size={16} color={isDark ? "#60A5FA" : "#D97706"} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text }}>{isDark ? "Dark Mode" : "Light Mode"}</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Tap to switch theme</Text>
          </View>
          <Switch value={isDark} onValueChange={toggleTheme} trackColor={{ false: C.gray200, true: C.tint }} thumbColor="#fff" />
        </View>
      </View>

      {/* Eden Score */}
      <View style={{ marginHorizontal: 16, marginTop: 16, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 20, fontFamily: "Inter_700Bold", color: C.tint }}>{student.edenScore}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: C.text }}>Eden Score</Text>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Your current performance rating</Text>
        </View>
      </View>

      {/* Logout */}
      <View style={{ marginHorizontal: 16, marginTop: 20 }}>
        <SpringButton
          style={{ backgroundColor: C.urgentLight, borderRadius: 14, height: 50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderWidth: 1, borderColor: C.urgent + "30" }}
          onPress={handleLogout}
        >
          <Feather name="log-out" size={18} color={C.urgent} />
          <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.urgent }}>Log out</Text>
        </SpringButton>
      </View>

      <Text style={{ textAlign: "center", fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 24 }}>
        Eden AI · Class 10–12 Study Companion
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.3 },
  input: { height: 48, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 14, fontSize: 15, fontFamily: "Inter_400Regular" },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
});