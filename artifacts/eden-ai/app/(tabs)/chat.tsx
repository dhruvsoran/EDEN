import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { fetch } from "expo/fetch";
import React, { useRef, useState } from "react";
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";
import { SpringButton } from "@/components/SpringButton";
import { GlassCard } from "@/components/GlassCard";
import { ShakeView, ShakeViewRef } from "@/components/ShakeView";

type Message = {
  id: string;
  role: "user" | "eden";
  content: string;
};

const SUBJECTS = ["Maths", "Science", "English", "Hindi", "Social Science"];
let msgCounter = 0;
function makeId() { return `m-${Date.now()}-${++msgCounter}`; }

function TypingDots({ C }: { C: any }) {
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 4, alignItems: "flex-start" }}>
      <GlassCard intensity={20} borderRadius={16} style={{ paddingHorizontal: 14, paddingVertical: 12, flexDirection: "row", gap: 5, alignItems: "center" }}>
        {[0, 1, 2].map(i => (
          <View key={i} style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: "#7A9686", opacity: 0.6 }} />
        ))}
      </GlassCard>
    </View>
  );
}

function MessageBubble({ msg, C }: { msg: Message; C: any }) {
  const isUser = msg.role === "user";
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 16, paddingVertical: 4, gap: 8, justifyContent: isUser ? "flex-end" : "flex-start" }}>
      {!isUser && (
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center", marginBottom: 2, borderWidth: 1, borderColor: C.tint + "30" }}>
          <Feather name="feather" size={14} color={C.tint} />
        </View>
      )}
      {isUser ? (
        <View style={{ maxWidth: "78%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: C.tint, borderBottomRightRadius: 4 }}>
          <Text style={{ fontSize: 15, lineHeight: 22, fontFamily: "Inter_400Regular", color: "#fff" }}>{msg.content}</Text>
        </View>
      ) : (
        <GlassCard intensity={25} borderRadius={18} style={{ maxWidth: "78%", paddingHorizontal: 14, paddingVertical: 11, borderBottomLeftRadius: 4 }}>
          <Text style={{ fontSize: 15, lineHeight: 22, fontFamily: "Inter_400Regular", color: C.text }}>{msg.content}</Text>
        </GlassCard>
      )}
    </View>
  );
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = useColors();
  const inputRef = useRef<TextInput>(null);
  const inputShakeRef = useRef<ShakeViewRef>(null);

  const [messages, setMessages] = useState<Message[]>([{
    id: makeId(),
    role: "eden",
    content: "Hi! I'm Eden. I help you learn by asking guiding questions, not giving direct answers. Which subject would you like to explore today?",
  }]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("Maths");

  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  async function handleSend() {
    const text = input.trim();
    if (isStreaming) return;
    if (!text) {
      inputShakeRef.current?.shake();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    if (!student) return;

    setInput("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const history = messages.map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.content }));
    const userMsg: Message = { id: makeId(), role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setIsStreaming(true);
    setShowTyping(true);

    try {
      const response = await fetch(`${getApiUrl()}api/eden/students/${student.id}/doubt-sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          subject: selectedSubject,
          question: text,
          conversationHistory: [...history, { role: "user", content: text }],
        }),
      });

      if (!response.ok) throw new Error("Request failed");
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let fullContent = "";
      let buffer = "";
      let added = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6);
          try {
            const parsed = JSON.parse(data);
            if (parsed.done) continue;
            if (parsed.content) {
              fullContent += parsed.content;
              if (!added) {
                setShowTyping(false);
                setMessages(prev => [...prev, { id: makeId(), role: "eden", content: fullContent }]);
                added = true;
              } else {
                setMessages(prev => {
                  const updated = [...prev];
                  updated[updated.length - 1] = { ...updated[updated.length - 1], content: fullContent };
                  return updated;
                });
              }
            }
          } catch {}
        }
      }
    } catch (e) {
      setShowTyping(false);
      setMessages(prev => [...prev, { id: makeId(), role: "eden", content: "Sorry, I couldn't connect right now. Please try again." }]);
    } finally {
      setIsStreaming(false);
      setShowTyping(false);
    }
  }

  const reversed = [...messages].reverse();

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header — glassmorphism */}
      <GlassCard borderRadius={0} borderWidth={0} style={{ paddingTop: topPad + 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.successLight, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.tint + "40" }}>
            <Feather name="feather" size={18} color={C.tint} />
          </View>
          <View>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: C.text }}>Eden AI</Text>
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Socratic study companion</Text>
          </View>
        </View>
      </GlassCard>

      {/* Subject selector */}
      <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.surface }}>
        <FlatList
          horizontal
          data={SUBJECTS}
          keyExtractor={i => i}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
          renderItem={({ item }) => (
            <SpringButton
              scaleDown={0.9}
              style={{
                paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1,
                backgroundColor: selectedSubject === item ? C.tint : C.backgroundSecondary,
                borderColor: selectedSubject === item ? C.tint : C.border,
              }}
              onPress={() => setSelectedSubject(item)}
            >
              <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: selectedSubject === item ? "#fff" : C.textSecondary }}>
                {item}
              </Text>
            </SpringButton>
          )}
        />
      </View>

      {/* Messages + Input */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={0}>
        <FlatList
          data={reversed}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <MessageBubble msg={item} C={C} />}
          inverted={messages.length > 0}
          ListHeaderComponent={showTyping ? <TypingDots C={C} /> : null}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 8 }}
          style={{ backgroundColor: C.background }}
        />

        {/* Input bar — glassmorphism */}
        <GlassCard borderRadius={0} borderWidth={0} intensity={30} style={{ flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 16, paddingTop: 10, paddingBottom: botPad + 12, borderTopWidth: 1, borderTopColor: C.border, gap: 10 }}>
          <ShakeView ref={inputShakeRef} style={{ flex: 1 }}>
            <TextInput
              ref={inputRef}
              style={{
                minHeight: 44,
                maxHeight: 120,
                backgroundColor: C.backgroundSecondary,
                borderRadius: 22,
                paddingHorizontal: 18,
                paddingTop: 12,
                paddingBottom: 12,
                fontSize: 15,
                fontFamily: "Inter_400Regular",
                color: C.text,
                borderWidth: 1,
                borderColor: C.border,
              }}
              value={input}
              onChangeText={setInput}
              placeholder={`Ask about ${selectedSubject}...`}
              placeholderTextColor={C.textMuted}
              multiline
              maxLength={500}
              blurOnSubmit={false}
              onSubmitEditing={handleSend}
            />
          </ShakeView>
          <SpringButton
            scaleDown={0.85}
            style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: !input.trim() || isStreaming ? C.backgroundSecondary : C.tint,
              alignItems: "center", justifyContent: "center",
            }}
            onPress={handleSend}
          >
            <Feather name="send" size={18} color={!input.trim() || isStreaming ? C.textMuted : "#fff"} />
          </SpringButton>
        </GlassCard>
      </KeyboardAvoidingView>
    </View>
  );
}
