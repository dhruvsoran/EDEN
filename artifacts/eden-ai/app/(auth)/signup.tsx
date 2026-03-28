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
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useStudent } from "@/context/StudentContext";
import { SpringButton } from "@/components/SpringButton";
import { useColors } from "@/hooks/useColors";
import { getApiUrl } from "@/lib/query-client";

const CLASSES = ["10", "11", "12"];
const BOARDS = ["CBSE", "ICSE", "State Board"];

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const { signup } = useStudent();
  const C = useColors();

  const [fullName, setFullName] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedBoard, setSelectedBoard] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [parentWhatsapp, setParentWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);

  const [step, setStep] = useState<"form" | "otp">("form");
  const [otpCode, setOtpCode] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const s = styles(C);

  async function handleSendOtp() {
    setError("");
    if (!fullName.trim() || !selectedClass || !selectedBoard || !schoolName.trim() || !parentWhatsapp.trim() || !password.trim()) {
      setError("Please fill in all fields to continue.");
      return;
    }
    setSendingOtp(true);
    try {
      const res = await fetch(`${getApiUrl()}api/eden/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: parentWhatsapp.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send OTP");
      setStep("otp");
    } catch (e: any) {
      setError(e.message || "Could not send OTP. Check the WhatsApp number.");
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleVerifyAndSignup() {
    setError("");
    if (!otpCode.trim() || otpCode.length !== 6) {
      setError("Please enter the 6-digit OTP sent to WhatsApp.");
      return;
    }
    setVerifying(true);
    try {
      // Verify OTP
      const verifyRes = await fetch(`${getApiUrl()}api/eden/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: parentWhatsapp.trim(), otp: otpCode.trim() }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(verifyData.error || "OTP verification failed");

      // Create account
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
      setError(e.message || "Signup failed. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  if (step === "otp") {
    return (
      <KeyboardAwareScrollViewCompat
        style={{ flex: 1, backgroundColor: C.background }}
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: topPad + 16, paddingBottom: botPad + 32, flexGrow: 1 }}
        bottomOffset={80}
      >
        <Pressable onPress={() => { setStep("form"); setOtpCode(""); setError(""); }} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginLeft: -8 }}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>

        <View style={{ marginTop: 24, marginBottom: 32 }}>
          <View style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
            <Text style={{ fontSize: 28 }}>💬</Text>
          </View>
          <Text style={{ fontSize: 26, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 }}>Verify WhatsApp</Text>
          <Text style={{ fontSize: 15, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 8, lineHeight: 22 }}>
            We sent a 6-digit OTP to your parent's WhatsApp number{"\n"}
            <Text style={{ color: C.text, fontFamily: "Inter_600SemiBold" }}>{parentWhatsapp}</Text>
          </Text>
        </View>

        <View style={{ gap: 20 }}>
          <View style={{ gap: 8 }}>
            <Text style={s.label}>Enter OTP</Text>
            <TextInput
              style={[s.input, { fontSize: 24, textAlign: "center", letterSpacing: 8, fontFamily: "Inter_700Bold" }]}
              value={otpCode}
              onChangeText={v => setOtpCode(v.replace(/\D/g, "").slice(0, 6))}
              placeholder="· · · · · ·"
              placeholderTextColor={C.textMuted}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>
              OTP valid for 10 minutes
            </Text>
          </View>

          {error.length > 0 && (
            <View style={{ flexDirection: "row", gap: 8, backgroundColor: C.urgentLight, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.urgent + "40", alignItems: "flex-start" }}>
              <Feather name="alert-circle" size={15} color={C.urgent} style={{ marginTop: 1 }} />
              <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: C.urgent, flex: 1 }}>{error}</Text>
            </View>
          )}

          <SpringButton
            style={{ backgroundColor: verifying ? C.tintLight : C.tint, borderRadius: 16, height: 56, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10 }}
            onPress={handleVerifyAndSignup}
            disabled={verifying || otpCode.length < 6}
            scaleDown={0.97}
          >
            {verifying ? <ActivityIndicator color="#fff" /> : <Feather name="check-circle" size={18} color="#fff" />}
            <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" }}>
              {verifying ? "Creating account..." : "Verify & Create Account"}
            </Text>
          </SpringButton>

          <Pressable onPress={handleSendOtp} disabled={sendingOtp} style={{ alignItems: "center", paddingVertical: 12 }}>
            <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: sendingOtp ? C.textMuted : C.tint }}>
              {sendingOtp ? "Sending..." : "Resend OTP"}
            </Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollViewCompat>
    );
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={{ flex: 1, backgroundColor: C.background }}
      contentContainerStyle={{ paddingHorizontal: 24, paddingTop: topPad + 16, paddingBottom: botPad + 32, flexGrow: 1 }}
      bottomOffset={80}
    >
      <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace("/(auth)/welcome" as any)} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginLeft: -8 }}>
        <Feather name="arrow-left" size={22} color={C.text} />
      </Pressable>

      <View style={{ marginTop: 20, marginBottom: 32 }}>
        <Text style={{ fontSize: 30, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.5 }}>Create account</Text>
        <Text style={{ fontSize: 15, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 6 }}>
          Set up your Eden profile · Class 10–12
        </Text>
      </View>

      <View style={{ gap: 20 }}>
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Full Name</Text>
          <TextInput style={s.input} value={fullName} onChangeText={setFullName} placeholder="Your full name" placeholderTextColor={C.textMuted} autoCapitalize="words" />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={s.label}>Class</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {CLASSES.map(c => (
              <SpringButton key={c} scaleDown={0.9}
                style={[s.chip, { backgroundColor: selectedClass === c ? C.tint : C.surface, borderColor: selectedClass === c ? C.tint : C.border }]}
                onPress={() => setSelectedClass(c)}>
                <Text style={[s.chipText, { color: selectedClass === c ? "#fff" : C.textSecondary }]}>Class {c}</Text>
              </SpringButton>
            ))}
          </View>
          {(selectedClass === "10" || selectedClass === "12") && (
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center", backgroundColor: C.successLight, borderRadius: 8, padding: 10, borderWidth: 1, borderColor: C.tint + "40" }}>
              <Text style={{ fontSize: 14 }}>🎯</Text>
              <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.forest, flex: 1 }}>
                Board exam year! Eden gives special board-focused guidance for Class {selectedClass}.
              </Text>
            </View>
          )}
        </View>

        <View style={{ gap: 8 }}>
          <Text style={s.label}>Board</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {BOARDS.map(b => (
              <SpringButton key={b} scaleDown={0.9}
                style={[s.chip, { backgroundColor: selectedBoard === b ? C.tint : C.surface, borderColor: selectedBoard === b ? C.tint : C.border }]}
                onPress={() => setSelectedBoard(b)}>
                <Text style={[s.chipText, { color: selectedBoard === b ? "#fff" : C.textSecondary }]}>{b}</Text>
              </SpringButton>
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={s.label}>School Name</Text>
          <TextInput style={s.input} value={schoolName} onChangeText={setSchoolName} placeholder="Your school name" placeholderTextColor={C.textMuted} autoCapitalize="words" />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={s.label}>Parent's WhatsApp Number</Text>
          <TextInput style={s.input} value={parentWhatsapp} onChangeText={setParentWhatsapp} placeholder="+91 98765 43210" placeholderTextColor={C.textMuted} keyboardType="phone-pad" />
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            <Text style={{ fontSize: 14 }}>📱</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, flex: 1 }}>
              An OTP will be sent here to verify. Weekly progress reports will also be sent to this number.
            </Text>
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={s.label}>Password</Text>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TextInput style={[s.input, { flex: 1 }]} value={password} onChangeText={setPassword} placeholder="Create a password" placeholderTextColor={C.textMuted} secureTextEntry={!showPwd} />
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

        <SpringButton
          style={{ backgroundColor: sendingOtp ? C.tintLight : C.tint, borderRadius: 16, height: 56, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10, marginTop: 8 }}
          onPress={handleSendOtp}
          disabled={sendingOtp}
          scaleDown={0.97}
        >
          {sendingOtp ? <ActivityIndicator color="#fff" /> : <Feather name="send" size={18} color="#fff" />}
          <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" }}>
            {sendingOtp ? "Sending OTP..." : "Send OTP to WhatsApp"}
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

const styles = (C: any) => StyleSheet.create({
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary, letterSpacing: 0.3 },
  input: { height: 52, backgroundColor: C.surface, borderRadius: 14, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 16, fontSize: 16, fontFamily: "Inter_400Regular", color: C.text },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5 },
  chipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
});
