import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";

const logoImage = require("@/assets/images/logo_transparent.png");

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const C = Colors.light;

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <LinearGradient
      colors={[C.forest, C.forestMid, "#0A2E1C"]}
      style={[styles.container, { paddingTop: topPad + 20, paddingBottom: botPad + 20 }]}
    >
      {/* Logo area */}
      <View style={styles.logoArea}>
        <Image source={logoImage} style={styles.logo} resizeMode="contain" />
        <Text style={styles.tagline}>Your personal AI study companion</Text>
      </View>

      {/* Features */}
      <View style={styles.features}>
        {[
          { icon: "message-circle", label: "Socratic AI Chat", desc: "Learn by discovery, not memorization" },
          { icon: "file-text", label: "Exam Papers", desc: "Practice real board-pattern papers" },
          { icon: "compass", label: "Strategy Planner", desc: "AI-powered personalised study plans" },
          { icon: "activity", label: "Progress Tracker", desc: "Know exactly what needs attention" },
        ].map((f) => (
          <View key={f.label} style={styles.featureRow}>
            <View style={styles.featureIcon}>
              <Feather name={f.icon as any} size={18} color={C.tintLight} />
            </View>
            <View style={styles.featureText}>
              <Text style={styles.featureLabel}>{f.label}</Text>
              <Text style={styles.featureDesc}>{f.desc}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Buttons */}
      <View style={styles.buttons}>
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}
          onPress={() => router.push("/(auth)/guest-quiz" as any)}
        >
          <Text style={styles.primaryBtnText}>Get Started</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.7 }]}
          onPress={() => router.push("/(auth)/login")}
        >
          <Text style={styles.secondaryBtnText}>I already have an account</Text>
        </Pressable>
      </View>

      <Text style={styles.footer}>For Class 10–12 students</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "space-between",
  },
  logoArea: {
    alignItems: "center",
    paddingTop: 20,
  },
  logo: {
    width: 260,
    height: 100,
    marginBottom: 12,
  },
  tagline: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.55)",
    marginTop: 4,
    textAlign: "center",
  },
  features: {
    gap: 16,
    paddingVertical: 10,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(0,168,107,0.12)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,168,107,0.2)",
  },
  featureText: {
    flex: 1,
  },
  featureLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#FFFFFF",
  },
  featureDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.5)",
    marginTop: 1,
  },
  buttons: {
    gap: 12,
  },
  primaryBtn: {
    backgroundColor: Colors.light.tint,
    borderRadius: 16,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#FFFFFF",
  },
  secondaryBtn: {
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.6)",
  },
  footer: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.3)",
    paddingBottom: 8,
  },
});
