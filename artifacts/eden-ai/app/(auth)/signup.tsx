import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useStudent } from "@/context/StudentContext";
import { SpringButton } from "@/components/SpringButton";
import { lightColors as C } from "@/constants/colors";

const CLASSES = ["6", "7", "8", "9", "10", "11", "12"];
const BOARDS = ["CBSE", "ICSE", "State Board"];

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const { signup } = useStudent();

  const [fullName, setFullName] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedBoard, setSelectedBoard] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [parentWhatsapp, setParentWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  async function handleSignup() {
    setError("");
    if (!fullName.trim() || !selectedClass || !selectedBoard || !schoolName.trim() || !parentWhatsapp.trim() || !password.trim()) {
      setError("Please fill in all fields to continue.");
      return;
    }
    setLoading(true);
    try {
      await signup({ fullName: fullName.trim(), class: selectedClass, board: selectedBoard, schoolName: schoolName.trim(), parentWhatsapp: parentWhatsapp.trim(), password });
      router.replace("/(tabs)");
    } catch (e: any) {
      setError(e.message || "Signup failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={{ flex: 1, backgroundColor: C.background }}
      contentContainerStyle={{ paddingHorizontal: 24, paddingTop: topPad + 16, paddingBottom: botPad + 32, flexGrow: 1 }}
      bottomOffset={80}
    >
      <Pressable onPress={() => router.back()} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginLeft: -8 }}>
        <Feather name="arrow-left" size={22} color={C.text} />
      </Pressable>

      <View style={{ marginTop: 20, marginBottom: 32 }}>
        <Text style={{ fontSize: 30, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 }}>Create account</Text>
        <Text style={{ fontSize: 15, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 6 }}>
          Set up your Eden profile · Class 6–12
        </Text>
      </View>

      <View style={{ gap: 20 }}>
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput style={styles.input} value={fullName} onChangeText={setFullName} placeholder="Your full name" placeholderTextColor={C.textMuted} autoCapitalize="words" />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Class</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {CLASSES.map(c => (
              <SpringButton key={c} scaleDown={0.9}
                style={[styles.chip, { backgroundColor: selectedClass === c ? C.tint : C.surface, borderColor: selectedClass === c ? C.tint : C.border }]}
                onPress={() => setSelectedClass(c)}>
                <Text style={[styles.chipText, { color: selectedClass === c ? "#fff" : C.textSecondary }]}>Class {c}</Text>
              </SpringButton>
            ))}
          </View>
          {(selectedClass === "10" || selectedClass === "12") && (
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center", backgroundColor: "#FFFBEB", borderRadius: 8, padding: 10, borderWidth: 1, borderColor: "#FDE68A" }}>
              <Text style={{ fontSize: 14 }}>🎯</Text>
              <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: "#92400E", flex: 1 }}>
                Board exam year! Eden gives special board-focused guidance for Class {selectedClass}.
              </Text>
            </View>
          )}
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Board</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {BOARDS.map(b => (
              <SpringButton key={b} scaleDown={0.9}
                style={[styles.chip, { backgroundColor: selectedBoard === b ? C.tint : C.surface, borderColor: selectedBoard === b ? C.tint : C.border }]}
                onPress={() => setSelectedBoard(b)}>
                <Text style={[styles.chipText, { color: selectedBoard === b ? "#fff" : C.textSecondary }]}>{b}</Text>
              </SpringButton>
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>School Name</Text>
          <TextInput style={styles.input} value={schoolName} onChangeText={setSchoolName} placeholder="Your school name" placeholderTextColor={C.textMuted} autoCapitalize="words" />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Parent's WhatsApp Number</Text>
          <TextInput style={styles.input} value={parentWhatsapp} onChangeText={setParentWhatsapp} placeholder="+91 98765 43210" placeholderTextColor={C.textMuted} keyboardType="phone-pad" />
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: -4 }}>Weekly progress report will be sent here</Text>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Password</Text>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TextInput style={[styles.input, { flex: 1 }]} value={password} onChangeText={setPassword} placeholder="Create a password" placeholderTextColor={C.textMuted} secureTextEntry={!showPwd} />
            <Pressable onPress={() => setShowPwd(!showPwd)} style={{ position: "absolute", right: 14, height: 52, justifyContent: "center" }}>
              <Feather name={showPwd ? "eye-off" : "eye"} size={18} color={C.textMuted} />
            </Pressable>
          </View>
        </View>

        {error.length > 0 && (
          <View style={{ flexDirection: "row", gap: 8, backgroundColor: "#FEF2F2", padding: 12, borderRadius: 12, borderWidth: 1, borderColor: "#FCA5A5", alignItems: "flex-start" }}>
            <Feather name="alert-circle" size={15} color="#DC2626" style={{ marginTop: 1 }} />
            <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: "#DC2626", flex: 1 }}>{error}</Text>
          </View>
        )}

        <SpringButton
          style={{ backgroundColor: loading ? "#9CA3AF" : C.tint, borderRadius: 16, height: 56, alignItems: "center", justifyContent: "center", marginTop: 8 }}
          onPress={handleSignup}
          disabled={loading}
          scaleDown={0.97}
        >
          <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" }}>
            {loading ? "Creating account..." : "Create Account"}
          </Text>
        </SpringButton>
      </View>

      <View style={{ marginTop: "auto", paddingTop: 28, alignItems: "center" }}>
        <Pressable onPress={() => router.replace("/(auth)/login")}>
          <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted }}>
            Already have an account?{" "}
            <Text style={{ color: C.tint, fontFamily: "Inter_600SemiBold" }}>Sign in</Text>
          </Text>
        </Pressable>
      </View>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary, letterSpacing: 0.3 },
  input: { height: 52, backgroundColor: C.surface, borderRadius: 14, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 16, fontSize: 16, fontFamily: "Inter_400Regular", color: C.text },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5 },
  chipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
});
