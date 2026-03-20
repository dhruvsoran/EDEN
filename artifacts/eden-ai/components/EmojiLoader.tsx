import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
} from "react-native-reanimated";
import { useColors } from "@/hooks/useColors";

const STUDY_EMOJIS = ["📚", "🧠", "✏️", "📝", "🎯", "💡", "🔬", "📐", "🌟", "🎓"];

type Props = {
  message?: string;
  emojis?: string[];
  size?: number;
};

export function EmojiLoader({ message = "Loading...", emojis = STUDY_EMOJIS, size = 64 }: Props) {
  const C = useColors();
  const [idx, setIdx] = useState(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    const timer = setInterval(() => {
      opacity.value = withTiming(0, { duration: 120 }, () => {
        opacity.value = withTiming(1, { duration: 120 });
      });
      scale.value = withSequence(
        withTiming(1.35, { duration: 150 }),
        withSpring(1, { damping: 8, stiffness: 200 }),
      );
      setIdx(i => (i + 1) % emojis.length);
    }, 700);
    return () => clearInterval(timer);
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 18 }}>
      <Animated.Text style={[{ fontSize: size }, animStyle]}>
        {emojis[idx]}
      </Animated.Text>
      <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.textMuted, letterSpacing: 0.2 }}>
        {message}
      </Text>
    </View>
  );
}
