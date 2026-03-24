import React, { useEffect, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { useStudent } from "@/context/StudentContext";

interface Props {
  size?: number;
  onLight?: boolean;
}

export function ProfileAvatar({ size = 36, onLight = false }: Props) {
  const C = useColors();
  const { student } = useStudent();
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  useEffect(() => {
    if (!student?.id) return;
    AsyncStorage.getItem(`profile_photo_${student.id}`).then(p => {
      if (p) setPhotoUri(p);
    }).catch(() => {});
  }, [student?.id]);

  const initials = student?.fullName
    ? student.fullName.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()
    : "?";

  return (
    <Pressable
      onPress={() => router.push("/(tabs)/settings")}
      hitSlop={10}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        opacity: pressed ? 0.75 : 1,
        borderWidth: 2,
        borderColor: onLight ? C.tint + "40" : "rgba(255,255,255,0.35)",
      })}
    >
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          resizeMode="cover"
        />
      ) : (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: onLight ? C.tint + "20" : "rgba(255,255,255,0.20)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontSize: size * 0.35,
              fontFamily: "Inter_700Bold",
              color: onLight ? C.tint : "#fff",
            }}
          >
            {initials}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
