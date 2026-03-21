import React from "react";
import { StyleProp, View, ViewStyle } from "react-native";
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
  borderColor,
  borderWidth = 1,
  borderRadius = 20,
}: Props) {
  const C = useColors();

  const border = borderColor ?? C.border;

  return (
    <View
      style={[
        {
          borderRadius,
          borderWidth,
          borderColor: border,
          backgroundColor: C.surface,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
