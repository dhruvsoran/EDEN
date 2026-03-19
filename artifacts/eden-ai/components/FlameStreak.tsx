import { Feather } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  Easing,
} from "react-native-reanimated";

type Props = {
  streak: number;
  color?: string;
  size?: "sm" | "md" | "lg";
};

export function FlameStreak({ streak, color = "#FF6B00", size = "md" }: Props) {
  const scale = useSharedValue(1);
  const rotateZ = useSharedValue(0);
  const glowOpacity = useSharedValue(0.4);

  const sizes = { sm: { icon: 18, font: 13, gap: 4 }, md: { icon: 24, font: 16, gap: 6 }, lg: { icon: 32, font: 22, gap: 8 } };
  const s = sizes[size];

  useEffect(() => {
    if (streak === 0) return;

    // Breathing scale
    scale.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 700, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.95, { duration: 700, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );

    // Flicker rotation
    rotateZ.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 300, easing: Easing.inOut(Easing.sin) }),
        withTiming(6, { duration: 300, easing: Easing.inOut(Easing.sin) }),
        withTiming(-3, { duration: 200, easing: Easing.inOut(Easing.sin) }),
        withTiming(3, { duration: 200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );

    // Glow pulse
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 700 }),
        withTiming(0.3, { duration: 700 }),
      ),
      -1,
      true,
    );
  }, [streak]);

  const flameStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { rotate: `${rotateZ.value}deg` },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  if (streak === 0) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: s.gap }}>
        <Feather name="zap" size={s.icon} color="#7A9686" />
        <Text style={{ fontSize: s.font, fontFamily: "Inter_700Bold", color: "#7A9686" }}>0</Text>
      </View>
    );
  }

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: s.gap }}>
      <View style={{ position: "relative" }}>
        {/* Glow */}
        <Animated.View style={[
          glowStyle,
          {
            position: "absolute",
            width: s.icon * 1.8,
            height: s.icon * 1.8,
            borderRadius: s.icon,
            backgroundColor: color,
            top: -(s.icon * 0.4),
            left: -(s.icon * 0.4),
          },
        ]} />
        <Animated.View style={flameStyle}>
          <Feather name="zap" size={s.icon} color={color} />
        </Animated.View>
      </View>
      <Text style={{ fontSize: s.font, fontFamily: "Inter_700Bold", color: color }}>{streak}</Text>
    </View>
  );
}
