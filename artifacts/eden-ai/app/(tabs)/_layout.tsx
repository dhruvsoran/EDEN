import { Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { View } from "react-native";
import { useColors } from "@/hooks/useColors";

export default function TabLayout() {
  const C = useColors();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.tint,
        tabBarInactiveTintColor: C.tabIconDefault,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: "transparent",
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarBackground: () => (
          <View
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: C.surface,
              borderTopWidth: 0.5,
              borderTopColor: C.border,
            }}
          />
        ),
        tabBarLabelStyle: {
          fontSize: 9,
          fontFamily: "Inter_500Medium",
          marginBottom: 4,
        },
        tabBarIconStyle: {
          marginTop: 4,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => <Feather name="home" size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat",
          tabBarIcon: ({ color }) => <Feather name="message-circle" size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="papers"
        options={{
          title: "Papers",
          tabBarIcon: ({ color }) => <Feather name="file-text" size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="planner"
        options={{
          title: "Planner",
          tabBarIcon: ({ color }) => <Feather name="calendar" size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: "Progress",
          tabBarIcon: ({ color }) => <Feather name="activity" size={22} color={color} />,
        }}
      />
      {/* Hidden from tab bar — accessible via profile avatar */}
      <Tabs.Screen
        name="settings"
        options={{
          href: null,
        }}
      />
      {/* Hidden legacy screens */}
      <Tabs.Screen name="notes" options={{ href: null }} />
      <Tabs.Screen name="strategy" options={{ href: null }} />
    </Tabs>
  );
}
