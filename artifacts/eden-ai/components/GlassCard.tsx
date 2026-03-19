import { BlurView } from "expo-blur";
import React from "react";
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useColors } from "@/hooks/useColors";

type Props = {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  intensity?: number;
  tint?: "light" | "dark" | "default";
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
  const border = borderColor ?? (C.isDark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.6)");
  const bg = C.isDark ? "rgba(15,30,20,0.7)" : "rgba(255,255,255,0.55)";

  // BlurView works well on iOS; fall back to solid on web/Android
  if (Platform.OS === "ios") {
    return (
      <BlurView
        intensity={intensity}
        tint={C.isDark ? "dark" : "light"}
        style={[
          { borderRadius, overflow: "hidden", borderWidth, borderColor: border },
          style,
        ]}
      >
        {children}
      </BlurView>
    );
  }

  return (
    <View
      style={[
        {
          borderRadius,
          borderWidth,
          borderColor: border,
          backgroundColor: bg,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
