import React from "react";
import { Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

type Props = PressableProps & {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  scaleDown?: number;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function SpringButton({
  style,
  children,
  scaleDown = 0.93,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: Props) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      style={[animStyle, style]}
      // unstable_pressDelay prevents the spring from firing on scroll gestures
      unstable_pressDelay={80}
      onPressIn={(e) => {
        scale.value = withSpring(scaleDown, { damping: 18, stiffness: 350 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, { damping: 14, stiffness: 280 });
        onPressOut?.(e);
      }}
      onPress={onPress}
      disabled={disabled}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
