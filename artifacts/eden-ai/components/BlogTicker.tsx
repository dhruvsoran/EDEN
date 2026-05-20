import React, { useEffect, useRef, useState } from "react";
import { View, Text, Animated, Pressable, Easing, LayoutChangeEvent } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { getApiUrl } from "@/lib/query-client";

type Blog = { id: number; title: string };

export function BlogTicker() {
  const C = useColors();
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [containerWidth, setContainerWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    fetch(`${getApiUrl()}api/eden/blogs`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) setBlogs(data.slice(0, 8));
      })
      .catch(() => {});
  }, []);

  const tickerText = blogs.length > 0
    ? blogs.map(b => b.title).join("   ·   ") + "      "
    : "";

  useEffect(() => {
    if (!textWidth || !containerWidth || !tickerText) return;

    animRef.current?.stop();
    translateX.setValue(containerWidth);

    const totalDistance = containerWidth + textWidth;
    const duration = Math.max(totalDistance * 18, 8000);

    animRef.current = Animated.loop(
      Animated.timing(translateX, {
        toValue: -textWidth,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    animRef.current.start();

    return () => animRef.current?.stop();
  }, [textWidth, containerWidth, tickerText]);

  if (blogs.length === 0) return null;

  return (
    <Pressable
      onPress={() => router.push("/blogs" as any)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#064E3B",
        overflow: "hidden",
        height: 34,
      }}
    >
      {/* Label pill */}
      <View style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: "#065F46",
        paddingHorizontal: 10,
        paddingVertical: 6,
        zIndex: 2,
        borderRightWidth: 1,
        borderRightColor: "rgba(255,255,255,0.12)",
        height: "100%",
      }}>
        <Feather name="rss" size={12} color="#34D399" />
        <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: "#34D399", letterSpacing: 0.5 }}>
          BLOGS
        </Text>
      </View>

      {/* Scrolling area */}
      <View
        style={{ flex: 1, overflow: "hidden" }}
        onLayout={(e: LayoutChangeEvent) => setContainerWidth(e.nativeEvent.layout.width)}
      >
        <Animated.Text
          onLayout={(e: LayoutChangeEvent) => setTextWidth(e.nativeEvent.layout.width)}
          style={{
            transform: [{ translateX }],
            fontSize: 12,
            fontFamily: "Inter_500Medium",
            color: "rgba(255,255,255,0.85)",
            whiteSpace: "nowrap" as any,
          }}
          numberOfLines={1}
        >
          {tickerText}
        </Animated.Text>
      </View>

      <View style={{ paddingHorizontal: 8 }}>
        <Feather name="chevron-right" size={14} color="rgba(255,255,255,0.5)" />
      </View>
    </Pressable>
  );
}
