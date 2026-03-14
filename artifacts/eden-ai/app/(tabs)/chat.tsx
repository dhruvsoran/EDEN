import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { fetch } from "expo/fetch";
import React, { useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useStudent } from "@/context/StudentContext";
import { getApiUrl } from "@/lib/query-client";

type Message = {
  id: string;
  role: "user" | "eden";
  content: string;
};

const SUBJECTS = ["Maths", "Science", "English", "Hindi", "Social Science"];

let msgCounter = 0;
function makeId() {
  msgCounter++;
  return `m-${Date.now()}-${msgCounter}-${Math.random().toString(36).substr(2, 6)}`;
}

function TypingDots() {
  const C = Colors.light;
  return (
    <View style={typingStyles.container}>
      <View style={typingStyles.bubble}>
        <View style={[typingStyles.dot, { animationDelay: "0ms" }]} />
        <View style={[typingStyles.dot, { animationDelay: "200ms" }]} />
        <View style={[typingStyles.dot, { animationDelay: "400ms" }]} />
      </View>
    </View>
  );
}

const typingStyles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingVertical: 4, alignItems: "flex-start" },
  bubble: {
    backgroundColor: Colors.light.gray100,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.light.textMuted,
    opacity: 0.6,
  },
});

function MessageBubble({ msg }: { msg: Message }) {
  const C = Colors.light;
  const isUser = msg.role === "user";
  return (
    <View style={[bubbleStyles.row, isUser && bubbleStyles.rowRight]}>
      {!isUser && (
        <View style={bubbleStyles.edenAvatar}>
          <Feather name="feather" size={14} color={C.tint} />
        </View>
      )}
      <View style={[bubbleStyles.bubble, isUser ? bubbleStyles.userBubble : bubbleStyles.edenBubble]}>
        <Text style={[bubbleStyles.text, isUser ? bubbleStyles.userText : bubbleStyles.edenText]}>
          {msg.content}
        </Text>
      </View>
    </View>
  );
}

const bubbleStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 8,
  },
  rowRight: { justifyContent: "flex-end" },
  edenAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.light.successLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
    borderWidth: 1,
    borderColor: Colors.light.tint + "30",
  },
  bubble: {
    maxWidth: "78%",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  userBubble: {
    backgroundColor: Colors.light.tint,
    borderBottomRightRadius: 4,
  },
  edenBubble: {
    backgroundColor: Colors.light.surface,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  text: { fontSize: 15, lineHeight: 22 },
  userText: { fontFamily: "Inter_400Regular", color: "#fff" },
  edenText: { fontFamily: "Inter_400Regular", color: Colors.light.textDark },
});

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { student } = useStudent();
  const C = Colors.light;
  const inputRef = useRef<TextInput>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: makeId(),
      role: "eden",
      content: "Hi! I'm Eden. I'm here to help you learn by asking questions that guide you to the answer yourself. Which subject would you like to explore today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState("Maths");

  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  async function handleSend() {
    const text = input.trim();
    if (!text || isStreaming || !student) return;
    setInput("");
    inputRef.current?.focus();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const currentMessages = [...messages];
    const userMsg: Message = { id: makeId(), role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setIsStreaming(true);
    setShowTyping(true);

    try {
      const history = currentMessages
        .filter(m => m.role !== "eden" || m.id !== messages[0]?.id)
        .map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.content }));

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
            if (parsed.done) break;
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
    } catch {
      setShowTyping(false);
      setMessages(prev => [...prev, { id: makeId(), role: "eden", content: "Sorry, I couldn't connect. Please check your connection and try again." }]);
    } finally {
      setIsStreaming(false);
      setShowTyping(false);
    }
  }

  const reversed = [...messages].reverse();

  return (
    <View style={[styles.container, { backgroundColor: C.offWhite }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 10 }]}>
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            <Feather name="feather" size={18} color={C.tint} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Eden AI</Text>
            <Text style={styles.headerSub}>Socratic study companion</Text>
          </View>
        </View>
      </View>

      {/* Subject selector */}
      <View style={styles.subjectBar}>
        <FlatList
          horizontal
          data={SUBJECTS}
          keyExtractor={(item) => item}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
          renderItem={({ item }) => (
            <Pressable
              style={[styles.subjectChip, selectedSubject === item && styles.subjectChipActive]}
              onPress={() => setSelectedSubject(item)}
            >
              <Text style={[styles.subjectText, selectedSubject === item && styles.subjectTextActive]}>{item}</Text>
            </Pressable>
          )}
        />
      </View>

      {/* Messages */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={0}>
        <FlatList
          data={reversed}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MessageBubble msg={item} />}
          inverted={messages.length > 0}
          ListHeaderComponent={showTyping ? <TypingDots /> : null}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 8 }}
        />

        {/* Input */}
        <View style={[styles.inputArea, { paddingBottom: botPad + 12 }]}>
          <TextInput
            ref={inputRef}
            style={styles.textInput}
            value={input}
            onChangeText={setInput}
            placeholder={`Ask about ${selectedSubject}...`}
            placeholderTextColor={C.textMuted}
            multiline
            maxLength={500}
            blurOnSubmit={false}
            onSubmitEditing={handleSend}
          />
          <Pressable
            style={[styles.sendBtn, (!input.trim() || isStreaming) && styles.sendBtnDisabled]}
            onPress={() => { handleSend(); inputRef.current?.focus(); }}
            disabled={!input.trim() || isStreaming}
          >
            <Feather name="send" size={18} color={!input.trim() || isStreaming ? C.textMuted : "#fff"} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const C = Colors.light;

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.successLight,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: C.tint + "40",
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.textDark,
  },
  headerSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  subjectBar: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
    backgroundColor: C.surface,
  },
  subjectChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: C.gray100,
    borderWidth: 1,
    borderColor: C.border,
  },
  subjectChipActive: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  subjectText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textMid,
  },
  subjectTextActive: {
    color: "#fff",
  },
  inputArea: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.borderLight,
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: C.backgroundSecondary,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textDark,
    borderWidth: 1,
    borderColor: C.border,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    backgroundColor: C.gray100,
  },
});
