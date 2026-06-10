import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useStudent } from "@/context/StudentContext";
import { useColors } from "@/hooks/useColors";

const ADMIN_NAME = "Dhruv";
const ADMIN_PASSWORD = "199999";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useStudent();
  const C = useColors();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  async function handleLogin() {
    setError("");
    if (!email.trim() || !password.trim()) {
      setError("Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      // Admin bypass — name + password check, no backend needed
      if (email.trim() === ADMIN_NAME && password === ADMIN_PASSWORD) {
        router.replace("/admin" as any);
        return;
      }
      // Regular student login via email
      await login(email.trim(), password, true);
      router.replace("/(tabs)");
    } catch (e: any) {
      setError(e.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={{ flex: 1, backgroundColor: C.background }}
      contentContainerStyle={{ paddingHorizontal: 24, paddingTop: topPad + 16, paddingBottom: botPad + 24, flexGrow: 1 }}
      bottomOffset={60}
    >
      <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/(auth)/welcome" as any)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -8 }}>
        <Feather name="arrow-left" size={22} color={C.text} />
      </Pressable>

      <View style={{ marginTop: 24, marginBottom: 40 }}>
        <Text style={{ fontSize: 30, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 }}>Welcome back</Text>
        <Text style={{ fontSize: 15, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 8 }}>
          Sign in to continue your learning journey
        </Text>
      </View>

      <View style={{ gap: 20 }}>
        <View style={{ gap: 8 }}>
          <Text style={styles(C).label}>Email Address</Text>
          <TextInput
            style={styles(C).input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={C.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles(C).label}>Password</Text>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TextInput
              style={[styles(C).input, { flex: 1 }]}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor={C.textMuted}
              secureTextEntry={!showPwd}
            />
            <Pressable onPress={() => setShowPwd(!showPwd)} style={{ position: "absolute", right: 14, height: 52, justifyContent: "center" }}>
              <Feather name={showPwd ? "eye-off" : "eye"} size={18} color={C.textMuted} />
            </Pressable>
          </View>
        </View>

        {error.length > 0 && (
          <View style={{ flexDirection: "row", gap: 8, backgroundColor: C.urgentLight, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.urgent + "40", alignItems: "flex-start" }}>
            <Feather name="alert-circle" size={15} color={C.urgent} style={{ marginTop: 1 }} />
            <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.urgent, flex: 1 }}>{error}</Text>
          </View>
        )}

        <Pressable
          style={({ pressed }) => [{
            backgroundColor: C.tint,
            borderRadius: 16,
            height: 56,
            alignItems: "center",
            justifyContent: "center",
            marginTop: 8,
            opacity: (pressed || loading) ? 0.8 : 1,
          }]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Sign In</Text>
          }
        </Pressable>
      </View>

      <View style={{ marginTop: "auto", paddingTop: 32, alignItems: "center" }}>
        <Pressable onPress={() => router.replace("/(auth)/signup")}>
          <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted }}>
            Don't have an account?{" "}
            <Text style={{ color: C.tint, fontFamily: "Inter_600SemiBold" }}>Sign up</Text>
          </Text>
        </Pressable>
      </View>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = (C: any) => StyleSheet.create({
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary, letterSpacing: 0.3 },
  input: { height: 52, backgroundColor: C.surface, borderRadius: 14, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 16, fontSize: 16, fontFamily: "Inter_400Regular", color: C.text },
});
