import { router } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useStudent } from "@/context/StudentContext";
import Colors from "@/constants/colors";

export default function IndexScreen() {
  const { student, isLoading } = useStudent();

  useEffect(() => {
    if (!isLoading) {
      if (student) {
        router.replace("/(tabs)");
      } else {
        router.replace("/(auth)/welcome");
      }
    }
  }, [student, isLoading]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={Colors.light.tint} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.forest,
    alignItems: "center",
    justifyContent: "center",
  },
});
