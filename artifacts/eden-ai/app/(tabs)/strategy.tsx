import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  Alert,
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";
import Markdown from "react-native-markdown-display";

interface Message {
  role: "user" | "assistant";
  content: string;
  ts: number;
}

const STARTER_SUGGESTIONS = [
  "Help me make a study plan for Physics exam",
  "I have boards in 30 days, where do I start?",
  "My Maths is weak, how should I study?",
  "Make a weekly revision schedule for me",
];

function AnimatedDots({ C }: { C: any }) {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animate = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay(600 - delay),
        ])
      );
    const a1 = animate(dot1, 0);
    const a2 = animate(dot2, 200);
    const a3 = animate(dot3, 400);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, []);

  return (
    <View style={{ flexDirection: "row", gap: 5, paddingVertical: 6 }}>
      {[dot1, dot2, dot3].map((dot, i) => (
        <Animated.View
          key={i}
          style={{
            width: 7,
            height: 7,
            borderRadius: 3.5,
            backgroundColor: C.tint,
            opacity: dot,
            transform: [{ translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
          }}
        />
      ))}
    </View>
  );
}

export default function StrategyScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [headerHeight, setHeaderHeight] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);

  const onHeaderLayout = useCallback((e: LayoutChangeEvent) => {
    setHeaderHeight(e.nativeEvent.layout.height);
  }, []);

  const clearChat = useCallback(() => {
    if (Platform.OS === "web") {
      if (!window.confirm("Clear this conversation?")) return;
      setMessages([]);
      setInput("");
    } else {
      Alert.alert("Clear Chat", "Clear this conversation?", [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: () => { setMessages([]); setInput(""); } },
      ]);
    }
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isStreaming || !student?.id) return;
    const userMsg = text.trim();
    setInput("");

    const newHistory = [...messages, { role: "user" as const, content: userMsg, ts: Date.now() }];
    setMessages(newHistory);
    setIsStreaming(true);

    const assistantMsg: Message = { role: "assistant", content: "", ts: Date.now() };
    setMessages(prev => [...prev, assistantMsg]);

    try {
      const history = newHistory.slice(-12).map(m => ({ role: m.role, content: m.content }));
      const response = await fetch(`${getApiUrl()}api/eden/students/${student.id}/strategy-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(0, -1), userMessage: userMsg }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No stream");

      let fullText = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.text) {
                fullText += data.text;
                setMessages(prev => {
                  const updated = [...prev];
                  updated[updated.length - 1] = { ...updated[updated.length - 1], content: fullText };
                  return updated;
                });
                scrollRef.current?.scrollToEnd({ animated: true });
              }
              if (data.done || data.error) break;
            } catch {}
          }
        }
      }
    } catch {
      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1] = { ...updated[updated.length - 1], content: "Sorry, something went wrong. Please try again." };
        return updated;
      });
    } finally {
      setIsStreaming(false);
    }
  }, [messages, isStreaming, student?.id]);

  const mdStyles = {
    body: { color: C.text, fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 22 },
    strong: { fontFamily: "Inter_700Bold", color: C.text },
    heading1: { fontFamily: "Inter_700Bold", color: C.text, fontSize: 20, marginTop: 12, marginBottom: 6 },
    heading2: { fontFamily: "Inter_700Bold", color: C.text, fontSize: 17, marginTop: 10, marginBottom: 4 },
    heading3: { fontFamily: "Inter_600SemiBold", color: C.text, fontSize: 15, marginTop: 8, marginBottom: 4 },
    bullet_list: { marginLeft: 4 },
    list_item: { flexDirection: "row" as const, alignItems: "flex-start" as const },
    code_block: { backgroundColor: C.card, padding: 10, borderRadius: 8, fontFamily: "Inter_400Regular", fontSize: 13, color: C.textSecondary },
    code_inline: { backgroundColor: C.card, paddingHorizontal: 4, borderRadius: 4, fontFamily: "Inter_400Regular", color: C.tint },
    hr: { backgroundColor: C.border, height: 1 },
    blockquote: { backgroundColor: C.successLight, borderLeftWidth: 3, borderLeftColor: C.tint, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6 },
    paragraph: { marginTop: 0, marginBottom: 6, color: C.text },
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header — measured so KAV offset is accurate */}
      <View onLayout={onHeaderLayout} style={{ paddingHorizontal: 20, paddingBottom: 12, backgroundColor: C.surface, borderBottomWidth: 0.5, borderBottomColor: C.border }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.tint + "20", alignItems: "center", justifyContent: "center", marginRight: 10 }}>
            <Feather name="compass" size={18} color={C.tint} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text }}>Strategy</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Your AI study planner</Text>
          </View>
          {messages.length > 0 && (
            <Pressable
              onPress={clearChat}
              hitSlop={12}
              style={({ pressed }) => ({
                opacity: pressed ? 0.6 : 1,
                padding: 8,
                borderRadius: 10,
                backgroundColor: C.card,
                borderWidth: 1,
                borderColor: C.border,
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
              })}
            >
              <Feather name="rotate-ccw" size={14} color={C.textMuted} />
              <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.textMuted }}>Clear</Text>
            </Pressable>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={headerHeight}
      >
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: 24, flexGrow: 1 }}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="interactive"
        >
          {messages.length === 0 && (
            <View style={{ flex: 1, paddingTop: 20 }}>
              <View style={{ alignItems: "center", marginBottom: 32 }}>
                <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: C.tint + "15", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                  <Feather name="compass" size={36} color={C.tint} />
                </View>
                <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: C.text, textAlign: "center" }}>
                  Build your study strategy
                </Text>
                <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center", marginTop: 8, paddingHorizontal: 20 }}>
                  Tell me about your upcoming exams and I'll create a personalised day-wise plan for you.
                </Text>
              </View>
              <View style={{ gap: 10 }}>
                {STARTER_SUGGESTIONS.map((s, i) => (
                  <Pressable
                    key={i}
                    onPress={() => sendMessage(s)}
                    style={({ pressed }) => ({
                      backgroundColor: pressed ? C.tint + "15" : C.card,
                      borderRadius: 14,
                      padding: 14,
                      borderWidth: 1,
                      borderColor: pressed ? C.tint + "40" : C.border,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    })}
                  >
                    <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: C.tint + "15", alignItems: "center", justifyContent: "center" }}>
                      <Feather name="chevron-right" size={16} color={C.tint} />
                    </View>
                    <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, flex: 1 }}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {messages.map((msg, i) => (
            <View key={i} style={{ marginBottom: 16, alignItems: msg.role === "user" ? "flex-end" : "flex-start" }}>
              {msg.role === "user" ? (
                <View style={{ backgroundColor: C.tint, borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "80%" }}>
                  <Text style={{ color: "#fff", fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 }}>{msg.content}</Text>
                </View>
              ) : (
                <View style={{ backgroundColor: C.card, borderRadius: 18, borderBottomLeftRadius: 4, paddingHorizontal: 16, paddingVertical: 12, maxWidth: "92%", borderWidth: 0.5, borderColor: C.border }}>
                  {msg.content ? (
                    <Markdown style={mdStyles as any}>{msg.content}</Markdown>
                  ) : (
                    <AnimatedDots C={C} />
                  )}
                </View>
              )}
            </View>
          ))}
        </ScrollView>

        {/* Input */}
        <View style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 10,
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: Math.max(botPad, 16),
          backgroundColor: C.surface,
          borderTopWidth: 0.5,
          borderTopColor: C.border,
        }}>
          <TextInput
            ref={inputRef}
            style={{
              flex: 1,
              backgroundColor: C.card,
              borderRadius: 22,
              paddingHorizontal: 16,
              paddingVertical: 10,
              fontSize: 14,
              fontFamily: "Inter_400Regular",
              color: C.text,
              borderWidth: 1,
              borderColor: C.border,
              maxHeight: 120,
              minHeight: 44,
            }}
            value={input}
            onChangeText={setInput}
            placeholder="Ask about your study strategy..."
            placeholderTextColor={C.textMuted}
            multiline
            returnKeyType="send"
            blurOnSubmit={false}
            onSubmitEditing={() => { sendMessage(input); }}
          />
          <Pressable
            onPress={() => sendMessage(input)}
            disabled={!input.trim() || isStreaming}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: input.trim() && !isStreaming ? C.tint : C.border,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            {isStreaming ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="send" size={18} color={input.trim() ? "#fff" : C.textMuted} />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
