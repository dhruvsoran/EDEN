import React from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { getApiUrl } from "@/lib/query-client";
import Markdown from "react-native-markdown-display";

export default function BlogDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const C = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: blog, isLoading, error } = useQuery({
    queryKey: ["blog", id],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/blogs/${id}`);
      if (!res.ok) throw new Error("Blog not found");
      return res.json();
    },
    enabled: !!id,
  });

  const mdStyles = {
    body: { color: C.text, fontFamily: "Inter_400Regular", fontSize: 15, lineHeight: 26 },
    strong: { fontFamily: "Inter_700Bold", color: C.text },
    heading1: { fontFamily: "Inter_700Bold", color: C.text, fontSize: 22, marginTop: 20, marginBottom: 8 },
    heading2: { fontFamily: "Inter_700Bold", color: C.text, fontSize: 19, marginTop: 18, marginBottom: 6 },
    heading3: { fontFamily: "Inter_600SemiBold", color: C.text, fontSize: 16, marginTop: 14, marginBottom: 4 },
    bullet_list: { marginLeft: 4, marginBottom: 8 },
    list_item: { flexDirection: "row" as const, alignItems: "flex-start" as const, marginBottom: 4 },
    code_block: { backgroundColor: C.card, padding: 12, borderRadius: 10, fontFamily: "Inter_400Regular", fontSize: 13, color: C.textSecondary, marginVertical: 8 },
    code_inline: { backgroundColor: C.card, paddingHorizontal: 5, borderRadius: 4, fontFamily: "Inter_400Regular", color: C.tint, fontSize: 14 },
    blockquote: { backgroundColor: C.successLight, borderLeftWidth: 3, borderLeftColor: C.tint, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, marginVertical: 8 },
    paragraph: { marginTop: 0, marginBottom: 10, color: C.text },
    hr: { backgroundColor: C.border, height: 1, marginVertical: 16 },
  };

  if (isLoading) return (
    <View style={{ flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={C.tint} />
    </View>
  );

  if (error || !blog) return (
    <View style={{ flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center", padding: 32 }}>
      <Feather name="alert-circle" size={48} color={C.border} />
      <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.text, marginTop: 16 }}>Blog not found</Text>
      <Pressable onPress={() => router.back()} style={{ marginTop: 20, padding: 12, backgroundColor: C.tint, borderRadius: 10 }}>
        <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold" }}>Go back</Text>
      </Pressable>
    </View>
  );

  const publishedDate = blog.publishedAt
    ? new Date(blog.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : "";

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{
        paddingTop: topPad,
        paddingHorizontal: 16,
        paddingBottom: 12,
        backgroundColor: C.surface,
        borderBottomWidth: 0.5,
        borderBottomColor: C.border,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
      }}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={{ flex: 1, fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text }} numberOfLines={1}>
          {blog.title}
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: botPad + 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Cover image */}
        {blog.coverImageUrl ? (
          <Image
            source={{ uri: blog.coverImageUrl }}
            style={{ width: "100%", height: 220 }}
            resizeMode="cover"
          />
        ) : (
          <View style={{ height: 160, backgroundColor: "#064E3B", alignItems: "center", justifyContent: "center" }}>
            <Feather name="book-open" size={48} color="rgba(255,255,255,0.2)" />
          </View>
        )}

        <View style={{ padding: 20 }}>
          {/* Tags */}
          {blog.tags && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              {blog.tags.split(",").map((tag: string, i: number) => (
                <View key={i} style={{ backgroundColor: C.tint + "18", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: C.tint + "30" }}>
                  <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: C.tint }}>{tag.trim()}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Title */}
          <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: C.text, lineHeight: 32, marginBottom: 14 }}>
            {blog.title}
          </Text>

          {/* Meta */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: C.border }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.tint + "20", alignItems: "center", justifyContent: "center" }}>
              <Feather name="user" size={16} color={C.tint} />
            </View>
            <View>
              <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text }}>{blog.author}</Text>
              {publishedDate ? (
                <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted }}>{publishedDate}</Text>
              ) : null}
            </View>
          </View>

          {/* Excerpt */}
          {blog.excerpt && (
            <View style={{ backgroundColor: C.successLight, borderRadius: 12, padding: 14, marginBottom: 20, borderLeftWidth: 3, borderLeftColor: C.tint }}>
              <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, lineHeight: 22, fontStyle: "italic" }}>
                {blog.excerpt}
              </Text>
            </View>
          )}

          {/* Content */}
          <Markdown style={mdStyles as any}>{blog.content}</Markdown>
        </View>
      </ScrollView>
    </View>
  );
}
