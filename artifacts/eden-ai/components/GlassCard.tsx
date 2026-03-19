import { BlurView } from "expo-blur";
import React from "react";
import { Platform, StyleProp, View, ViewStyle } from "react-native";
import { useColors } from "@/hooks/useColors";

type Props = {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  intensity?: number;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
};

export function GlassCard({
  style,
  children,
  intensity = 40,
  borderColor,
  borderWidth = 1,
  borderRadius = 20,
}: Props) {
  const C = useColors();

  const border = borderColor ?? (C.isDark ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.65)");
  const darkBg = "rgba(10,25,15,0.65)";
  const lightBg = "rgba(255,255,255,0.45)";
  const bg = C.isDark ? darkBg : lightBg;

  // iOS: real BlurView
  if (Platform.OS === "ios") {
    return (
      <BlurView
        intensity={intensity}
        tint={C.isDark ? "dark" : "light"}
        style={[{ borderRadius, overflow: "hidden", borderWidth, borderColor: border }, style]}
      >
        {children}
      </BlurView>
    );
  }

  // Web: CSS backdrop-filter gives real frosted glass
  if (Platform.OS === "web") {
    return (
      <View
        style={[
          {
            borderRadius,
            borderWidth,
            borderColor: border,
            overflow: "hidden",
            // @ts-ignore – React Native Web supports CSS backdrop-filter
            backdropFilter: `blur(${Math.round(intensity * 0.5)}px)`,
            WebkitBackdropFilter: `blur(${Math.round(intensity * 0.5)}px)`,
            backgroundColor: bg,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  // Android: tinted semi-transparent card
  return (
    <View
      style={[
        {
          borderRadius,
          borderWidth,
          borderColor: border,
          backgroundColor: C.isDark ? "rgba(15,35,22,0.82)" : "rgba(255,255,255,0.75)",
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
