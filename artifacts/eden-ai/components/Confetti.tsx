import React, { useEffect, useRef } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSpring,
  Easing,
  runOnJS,
} from "react-native-reanimated";

const { width: W, height: H } = Dimensions.get("window");

const COLORS = ["#00C97F", "#FFD700", "#FF6B6B", "#5B8FF0", "#FF9500", "#BF5AF2", "#32D74B", "#FF375F"];
const SHAPES = ["square", "circle", "rect"] as const;
const COUNT = 60;

type ParticleData = {
  id: number;
  color: string;
  shape: typeof SHAPES[number];
  size: number;
  x: number;
  delay: number;
  duration: number;
  rotation: number;
  drift: number;
};

function generateParticles(): ParticleData[] {
  return Array.from({ length: COUNT }, (_, i) => ({
    id: i,
    color: COLORS[i % COLORS.length],
    shape: SHAPES[i % SHAPES.length],
    size: 6 + Math.random() * 8,
    x: (Math.random() * W * 1.2) - W * 0.1,
    delay: Math.random() * 600,
    duration: 1200 + Math.random() * 1200,
    rotation: Math.random() * 360,
    drift: (Math.random() - 0.5) * 120,
  }));
}

function Particle({ data, onDone }: { data: ParticleData; onDone: () => void }) {
  const translateY = useSharedValue(-data.size * 2);
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(0);
  const rotate = useSharedValue(data.rotation);

  useEffect(() => {
    const t = data.duration;
    const delay = data.delay;

    opacity.value = withDelay(delay, withTiming(1, { duration: 100 }));
    translateY.value = withDelay(
      delay,
      withTiming(H + 50, { duration: t, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) runOnJS(onDone)();
      }),
    );
    translateX.value = withDelay(
      delay,
      withTiming(data.drift, { duration: t, easing: Easing.bezier(0.25, 0.46, 0.45, 0.94) }),
    );
    rotate.value = withDelay(
      delay,
      withTiming(data.rotation + 360 * (2 + Math.random() * 2), { duration: t }),
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: data.x + translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  const isCircle = data.shape === "circle";
  const isRect = data.shape === "rect";

  return (
    <Animated.View
      style={[
        styles.particle,
        style,
        {
          backgroundColor: data.color,
          width: isRect ? data.size * 1.6 : data.size,
          height: isRect ? data.size * 0.6 : data.size,
          borderRadius: isCircle ? data.size / 2 : 2,
          position: "absolute",
          top: 0,
          left: 0,
        },
      ]}
    />
  );
}

type ConfettiProps = {
  visible: boolean;
  onDone?: () => void;
};

export function Confetti({ visible, onDone }: ConfettiProps) {
  const particles = useRef(generateParticles());
  const doneCount = useRef(0);

  if (!visible) return null;

  function handleParticleDone() {
    doneCount.current += 1;
    if (doneCount.current >= COUNT) {
      doneCount.current = 0;
      onDone?.();
    }
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {particles.current.map(p => (
        <Particle key={p.id} data={p} onDone={handleParticleDone} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  particle: {
    position: "absolute",
    top: 0,
    left: 0,
  },
});
