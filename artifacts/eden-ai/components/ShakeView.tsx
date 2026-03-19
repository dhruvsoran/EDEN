import React, { forwardRef, useImperativeHandle } from "react";
import { StyleProp, ViewStyle } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";

export type ShakeViewRef = {
  shake: () => void;
};

type Props = {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

export const ShakeView = forwardRef<ShakeViewRef, Props>(({ style, children }, ref) => {
  const translateX = useSharedValue(0);

  useImperativeHandle(ref, () => ({
    shake() {
      const d = 8;
      const t = 60;
      translateX.value = withSequence(
        withTiming(-d, { duration: t, easing: Easing.linear }),
        withTiming(d, { duration: t, easing: Easing.linear }),
        withTiming(-d * 0.75, { duration: t, easing: Easing.linear }),
        withTiming(d * 0.75, { duration: t, easing: Easing.linear }),
        withTiming(-d * 0.5, { duration: t, easing: Easing.linear }),
        withTiming(d * 0.5, { duration: t, easing: Easing.linear }),
        withTiming(0, { duration: t, easing: Easing.linear }),
      );
    },
  }));

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <Animated.View style={[animStyle, style]}>
      {children}
    </Animated.View>
  );
});

ShakeView.displayName = "ShakeView";
