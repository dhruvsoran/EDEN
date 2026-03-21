import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React from "react";
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";

const FREE_FEATURES = [
  { icon: "message-circle", label: "Socratic AI Chat", note: "Unlimited doubts" },
  { icon: "book-open", label: "Smart Notes", note: "Up to 10 notes" },
  { icon: "calendar", label: "Study Planner", note: "Full access" },
  { icon: "activity", label: "Progress Tracker", note: "Full access" },
  { icon: "file-text", label: "Exam Predictor", note: "5 papers per subject" },
  { icon: "send", label: "Weekly Parent Report", note: "Every Sunday" },
];

const PRO_FEATURES = [
  { icon: "message-circle", label: "Socratic AI Chat", note: "Unlimited — priority" },
  { icon: "book-open", label: "Smart Notes", note: "Unlimited notes" },
  { icon: "calendar", label: "Study Planner", note: "Full access" },
  { icon: "activity", label: "Progress Tracker", note: "Full access + insights" },
  { icon: "file-text", label: "Exam Predictor", note: "Unlimited papers" },
  { icon: "send", label: "Weekly Parent Report", note: "Every Sunday" },
  { icon: "star", label: "All Future Features", note: "First access" },
  { icon: "zap", label: "Priority AI Speed", note: "Faster responses" },
];

export default function UpgradeScreen() {
  const insets = useSafeAreaInsets();
  const C = useColors();
  const { student } = useStudent();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  function handleUpgrade() {
    const name = student?.fullName ?? "Student";
    const cls = student?.class ?? "";
    const msg = `Hi! I'd like to upgrade to Eden AI Pro.\n\nName: ${name}\nClass: ${cls}\nStudent ID: ${student?.id ?? ""}`;
    const url = `https://wa.me/917818093944?text=${encodeURIComponent(msg)}`;
    Linking.openURL(url);
  }

  if (student?.plan === "paid") {
    return (
      <View style={[styles.root, { backgroundColor: C.background, paddingTop: topPad }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
            <Feather name="arrow-left" size={22} color={C.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: C.text }]}>Eden Pro</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.proBadgeContainer}>
          <LinearGradient colors={["#10B981", "#047857"]} style={styles.proBadge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Feather name="star" size={40} color="#fff" />
            <Text style={styles.proBadgeTitle}>You're on Eden Pro!</Text>
            <Text style={styles.proBadgeSub}>Enjoy unlimited access to all features.</Text>
          </LinearGradient>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: C.background }]}>
      <LinearGradient
        colors={["#10B981", "#047857"]}
        style={[styles.heroGradient, { paddingTop: topPad + 8 }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtnHero} hitSlop={12}>
          <Feather name="arrow-left" size={22} color="#fff" />
        </Pressable>
        <Feather name="zap" size={44} color="#fff" style={{ alignSelf: "center", marginBottom: 12 }} />
        <Text style={styles.heroTitle}>Unlock Eden Pro</Text>
        <Text style={styles.heroSub}>Everything you need to score your best — no limits.</Text>
      </LinearGradient>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingBottom: botPad + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Plan comparison */}
        <View style={styles.plansRow}>
          {/* Free Card */}
          <View style={[styles.planCard, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Text style={[styles.planLabel, { color: C.textSecondary }]}>Free</Text>
            <Text style={[styles.planPrice, { color: C.text }]}>₹0<Text style={[styles.planPriceSub, { color: C.textSecondary }]}>/month</Text></Text>
            <View style={styles.planDivider} />
            {FREE_FEATURES.map((f, i) => (
              <View key={i} style={styles.featureRow}>
                <Feather name={f.icon as any} size={14} color={C.tint} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[styles.featureLabel, { color: C.text }]}>{f.label}</Text>
                  <Text style={[styles.featureNote, { color: C.textSecondary }]}>{f.note}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Pro Card */}
          <View style={[styles.planCard, styles.planCardPro]}>
            <View style={styles.proTag}>
              <Text style={styles.proTagText}>POPULAR</Text>
            </View>
            <Text style={styles.planLabelPro}>Eden Pro</Text>
            <Text style={styles.planPricePro}>₹199<Text style={styles.planPriceSubPro}>/month</Text></Text>
            <View style={[styles.planDivider, { backgroundColor: "rgba(255,255,255,0.2)" }]} />
            {PRO_FEATURES.map((f, i) => (
              <View key={i} style={styles.featureRow}>
                <Feather name={f.icon as any} size={14} color="#fff" />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[styles.featureLabel, { color: "#fff" }]}>{f.label}</Text>
                  <Text style={[styles.featureNote, { color: "rgba(255,255,255,0.7)" }]}>{f.note}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Why Pro */}
        <View style={[styles.whyCard, { backgroundColor: C.surface, borderColor: C.border }]}>
          <Text style={[styles.whyTitle, { color: C.text }]}>Why upgrade?</Text>
          <Text style={[styles.whyText, { color: C.textSecondary }]}>
            Free users get 5 exam papers per subject — great to start with! Pro users generate unlimited predicted papers, unlocking full board-pattern practice for every subject, all year round.
          </Text>
        </View>

        {/* Guarantee */}
        <View style={styles.guaranteeRow}>
          <Feather name="shield" size={16} color={C.tint} />
          <Text style={[styles.guaranteeText, { color: C.textSecondary }]}>
            No subscription traps. Pay monthly, cancel anytime via WhatsApp.
          </Text>
        </View>
      </ScrollView>

      {/* CTA */}
      <View style={[styles.ctaContainer, { backgroundColor: C.background, paddingBottom: botPad + 16, borderTopColor: C.border }]}>
        <Pressable onPress={handleUpgrade} style={styles.ctaButton}>
          <LinearGradient colors={["#10B981", "#047857"]} style={styles.ctaGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Feather name="message-circle" size={20} color="#fff" />
            <Text style={styles.ctaText}>Upgrade via WhatsApp — ₹199/month</Text>
          </LinearGradient>
        </Pressable>
        <Text style={[styles.ctaNote, { color: C.textSecondary }]}>
          Contact the Eden team on WhatsApp to activate your Pro plan instantly.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  heroGradient: {
    paddingHorizontal: 24,
    paddingBottom: 28,
  },
  backBtnHero: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 8,
  },
  heroSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.85)",
    textAlign: "center",
    lineHeight: 20,
  },
  scroll: { paddingHorizontal: 16, paddingTop: 20 },
  plansRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  planCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  planCardPro: {
    backgroundColor: "#10B981",
    borderColor: "#10B981",
    position: "relative",
    overflow: "hidden",
  },
  proTag: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  proTagText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#fff", letterSpacing: 0.5 },
  planLabel: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 4 },
  planLabelPro: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#fff", marginBottom: 4 },
  planPrice: { fontSize: 22, fontFamily: "Inter_700Bold", marginBottom: 12 },
  planPricePro: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff", marginBottom: 12 },
  planPriceSub: { fontSize: 13, fontFamily: "Inter_400Regular" },
  planPriceSubPro: { fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.7)" },
  planDivider: { height: 1, backgroundColor: "#E5E7EB", marginBottom: 12 },
  featureRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 10 },
  featureLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  featureNote: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  whyCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  whyTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 8 },
  whyText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  guaranteeRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 20 },
  guaranteeText: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  ctaContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  ctaButton: { borderRadius: 14, overflow: "hidden", marginBottom: 8 },
  ctaGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  ctaText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },
  ctaNote: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 18 },
  proBadgeContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  proBadge: { borderRadius: 24, padding: 32, alignItems: "center", width: "100%" },
  proBadgeTitle: { fontSize: 24, fontFamily: "Inter_700Bold", color: "#fff", marginTop: 12, marginBottom: 8 },
  proBadgeSub: { fontSize: 15, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.85)", textAlign: "center" },
});
