import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import Colors from "@/constants/colors";
import { useStudent } from "@/context/StudentContext";

const CLASSES = ["6", "7", "8", "9"];
const BOARDS = ["CBSE", "ICSE", "State Board"];

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const { signup } = useStudent();
  const C = Colors.light;

  const [fullName, setFullName] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedBoard, setSelectedBoard] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [parentWhatsapp, setParentWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  async function handleSignup() {
    if (!fullName.trim() || !selectedClass || !selectedBoard || !schoolName.trim() || !parentWhatsapp.trim() || !password.trim()) {
      Alert.alert("Missing info", "Please fill in all fields.");
      return;
    }
    setLoading(true);
    try {
      await signup({
        fullName: fullName.trim(),
        class: selectedClass,
        board: selectedBoard,
        schoolName: schoolName.trim(),
        parentWhatsapp: parentWhatsapp.trim(),
        password,
      });
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Signup failed", e.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={{ flex: 1, backgroundColor: C.offWhite }}
      contentContainerStyle={[styles.content, { paddingTop: topPad + 16, paddingBottom: botPad + 24 }]}
      bottomOffset={80}
    >
      <Pressable onPress={() => router.back()} style={styles.back}>
        <Feather name="arrow-left" size={22} color={C.textDark} />
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.title}>Create account</Text>
        <Text style={styles.subtitle}>Set up your Eden profile to get started</Text>
      </View>

      <View style={styles.form}>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your full name"
            placeholderTextColor={C.textMuted}
            autoCapitalize="words"
          />
        </View>

        {/* Class selector */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Class</Text>
          <View style={styles.chips}>
            {CLASSES.map(c => (
              <Pressable
                key={c}
                style={[styles.chip, selectedClass === c && styles.chipActive]}
                onPress={() => setSelectedClass(c)}
              >
                <Text style={[styles.chipText, selectedClass === c && styles.chipTextActive]}>Class {c}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Board selector */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Board</Text>
          <View style={styles.chips}>
            {BOARDS.map(b => (
              <Pressable
                key={b}
                style={[styles.chip, selectedBoard === b && styles.chipActive]}
                onPress={() => setSelectedBoard(b)}
              >
                <Text style={[styles.chipText, selectedBoard === b && styles.chipTextActive]}>{b}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>School Name</Text>
          <TextInput
            style={styles.input}
            value={schoolName}
            onChangeText={setSchoolName}
            placeholder="Your school name"
            placeholderTextColor={C.textMuted}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Parent's WhatsApp Number</Text>
          <TextInput
            style={styles.input}
            value={parentWhatsapp}
            onChangeText={setParentWhatsapp}
            placeholder="+91 98765 43210"
            placeholderTextColor={C.textMuted}
            keyboardType="phone-pad"
          />
          <Text style={styles.hint}>Weekly progress report will be sent here</Text>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.pwdWrap}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={password}
              onChangeText={setPassword}
              placeholder="Create a password"
              placeholderTextColor={C.textMuted}
              secureTextEntry={!showPwd}
            />
            <Pressable onPress={() => setShowPwd(!showPwd)} style={styles.eyeBtn}>
              <Feather name={showPwd ? "eye-off" : "eye"} size={18} color={C.textMuted} />
            </Pressable>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [styles.signupBtn, pressed && { opacity: 0.85 }, loading && { opacity: 0.7 }]}
          onPress={handleSignup}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.signupBtnText}>Create Account</Text>
          )}
        </Pressable>
      </View>

      <Pressable style={styles.loginLink} onPress={() => router.replace("/(auth)/login")}>
        <Text style={styles.loginText}>Already have an account? <Text style={{ color: C.tint, fontFamily: "Inter_600SemiBold" }}>Sign in</Text></Text>
      </Pressable>
    </KeyboardAwareScrollViewCompat>
  );
}

const C = Colors.light;

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    flexGrow: 1,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -8,
  },
  header: {
    marginTop: 20,
    marginBottom: 32,
  },
  title: {
    fontSize: 30,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    marginTop: 6,
  },
  form: {
    gap: 20,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.textMid,
    letterSpacing: 0.3,
  },
  input: {
    height: 52,
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: C.textDark,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: C.surface,
    borderWidth: 1.5,
    borderColor: C.border,
  },
  chipActive: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textMid,
  },
  chipTextActive: {
    color: "#fff",
  },
  hint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    marginTop: -4,
  },
  pwdWrap: {
    flexDirection: "row",
    alignItems: "center",
  },
  eyeBtn: {
    position: "absolute",
    right: 14,
    height: 52,
    justifyContent: "center",
  },
  signupBtn: {
    backgroundColor: C.tint,
    borderRadius: 16,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  signupBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  loginLink: {
    marginTop: "auto",
    paddingTop: 28,
    alignItems: "center",
  },
  loginText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
});
