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
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { getApiUrl } from "@/lib/query-client";

type Blog = {
  id: number;
  title: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  author: string;
  tags: string | null;
  publishedAt: string;
};

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function BlogsScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: blogs = [], isLoading } = useQuery<Blog[]>({
    queryKey: ["blogs"],
    queryFn: async () => {
      const res = await fetch(`${getApiUrl()}api/eden/blogs`);
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
  });

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      {/* Header */}
      <View style={{
        paddingTop: topPad,
        paddingHorizontal: 20,
        paddingBottom: 14,
        backgroundColor: C.surface,
        borderBottomWidth: 0.5,
        borderBottomColor: C.border,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: C.text }}>Blogs</Text>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>Tips, guides &amp; updates from Eden</Text>
        </View>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.tint + "15", alignItems: "center", justifyContent: "center" }}>
          <Feather name="rss" size={16} color={C.tint} />
        </View>
      </View>

      {isLoading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={C.tint} />
        </View>
      ) : blogs.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 }}>
          <Feather name="book-open" size={48} color={C.border} />
          <Text style={{ fontSize: 18, fontFamily: "Inter_600SemiBold", color: C.text, marginTop: 16, textAlign: "center" }}>No blogs yet</Text>
          <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 6, textAlign: "center" }}>
            Check back soon for study tips and exam guides.
          </Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: botPad + 30, gap: 16 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Featured — first blog */}
          {blogs.length > 0 && (
            <Pressable
              onPress={() => router.push(`/blogs/${blogs[0].id}` as any)}
              style={({ pressed }) => ({
                backgroundColor: C.card,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: C.border,
                overflow: "hidden",
                opacity: pressed ? 0.9 : 1,
              })}
            >
              {blogs[0].coverImageUrl ? (
                <Image
                  source={{ uri: blogs[0].coverImageUrl }}
                  style={{ width: "100%", height: 180 }}
                  resizeMode="cover"
                />
              ) : (
                <View style={{ height: 140, backgroundColor: "#064E3B", alignItems: "center", justifyContent: "center" }}>
                  <Feather name="book-open" size={40} color="rgba(255,255,255,0.3)" />
                </View>
              )}
              <View style={{ padding: 16 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <View style={{ backgroundColor: C.tint + "20", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                    <Text style={{ fontSize: 10, fontFamily: "Inter_700Bold", color: C.tint }}>FEATURED</Text>
                  </View>
                  {blogs[0].tags && (
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted }}>{blogs[0].tags.split(",")[0]?.trim()}</Text>
                  )}
                </View>
                <Text style={{ fontSize: 17, fontFamily: "Inter_700Bold", color: C.text, lineHeight: 24, marginBottom: 8 }}>
                  {blogs[0].title}
                </Text>
                {blogs[0].excerpt && (
                  <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 19, marginBottom: 10 }} numberOfLines={2}>
                    {blogs[0].excerpt}
                  </Text>
                )}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.tint + "20", alignItems: "center", justifyContent: "center" }}>
                    <Feather name="user" size={12} color={C.tint} />
                  </View>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: C.textMuted }}>{blogs[0].author}</Text>
                  <Text style={{ fontSize: 12, color: C.textMuted }}>·</Text>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted }}>{timeAgo(blogs[0].publishedAt)}</Text>
                </View>
              </View>
            </Pressable>
          )}

          {/* Rest of blogs */}
          {blogs.slice(1).map((blog) => (
            <Pressable
              key={blog.id}
              onPress={() => router.push(`/blogs/${blog.id}` as any)}
              style={({ pressed }) => ({
                backgroundColor: C.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: C.border,
                padding: 16,
                flexDirection: "row",
                gap: 14,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              {blog.coverImageUrl ? (
                <Image
                  source={{ uri: blog.coverImageUrl }}
                  style={{ width: 72, height: 72, borderRadius: 12 }}
                  resizeMode="cover"
                />
              ) : (
                <View style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: "#064E3B20", alignItems: "center", justifyContent: "center" }}>
                  <Feather name="book-open" size={24} color={C.tint} />
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                {blog.tags && (
                  <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: C.tint }}>{blog.tags.split(",")[0]?.trim().toUpperCase()}</Text>
                )}
                <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, lineHeight: 20 }} numberOfLines={2}>
                  {blog.title}
                </Text>
                {blog.excerpt && (
                  <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, lineHeight: 17 }} numberOfLines={1}>
                    {blog.excerpt}
                  </Text>
                )}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 }}>
                  <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: C.textMuted }}>{blog.author}</Text>
                  <Text style={{ fontSize: 11, color: C.textMuted }}>·</Text>
                  <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted }}>{timeAgo(blog.publishedAt)}</Text>
                </View>
              </View>
              <Feather name="chevron-right" size={16} color={C.border} style={{ alignSelf: "center" }} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
