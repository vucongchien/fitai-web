import type { FeedItem } from "@fitai/contracts/contracts/supporting/social/v1/message/social_messages_pb";
import { FeedItemType } from "@fitai/contracts/contracts/supporting/social/v1/message/social_messages_pb";
import { Image } from "expo-image";
import { openURL } from "expo-linking";
import { router } from "expo-router";
import { Heart, MessageCircle, UserRound } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Action, Body, colors, ErrorMessage, fonts } from "../ui/primitives";
import { httpsUrl, postDate } from "./model";

export function SocialImage({ url, label }: { url: string; label: string }) {
  const [failed, setFailed] = useState("");
  const source = httpsUrl(url);
  return source && failed !== source ? (
    <Image
      source={source}
      accessibilityLabel={label}
      accessible
      contentFit="contain"
      cachePolicy="none"
      style={socialStyle.media}
      onError={() => setFailed(source)}
    />
  ) : (
    <Body>Image unavailable.</Body>
  );
}

function Avatar({ url }: { url: string }) {
  const source = httpsUrl(url);
  const [failed, setFailed] = useState("");
  return source && failed !== source ? (
    <Image
      source={source}
      style={{ width: 48, height: 48, borderRadius: 24 }}
      contentFit="cover"
      cachePolicy="none"
      onError={() => setFailed(source)}
    />
  ) : (
    <UserRound size={22} color={colors.muted} />
  );
}

export function PostCard({ item, footer }: { item: FeedItem; footer?: ReactNode }) {
  const [linkError, setLinkError] = useState("");
  return (
    <View style={socialStyle.post}>
      <View style={socialStyle.author}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${item.authorName || "author"}'s profile`}
          style={socialStyle.avatar}
          onPress={() =>
            router.push({ pathname: "/person/[userId]", params: { userId: item.userId } })
          }
        >
          <Avatar url={item.authorAvatarUrl} />
        </Pressable>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={socialStyle.authorName}>{item.authorName || "Member"}</Text>
          <Text style={socialStyle.meta}>
            {postDate(item)} · {item.visibility.toLowerCase().replaceAll("_", " ")}
          </Text>
        </View>
      </View>
      {item.itemType === FeedItemType.SPONSORED ? (
        <Text style={socialStyle.meta}>Sponsored</Text>
      ) : null}
      {item.caption ? <Text style={socialStyle.caption}>{item.caption}</Text> : null}
      {item.mediaUrls.map((url, index) => (
        <SocialImage key={`${index}:${url}`} url={url} label={`Post image ${index + 1}`} />
      ))}
      {item.workoutData ? (
        <View style={socialStyle.workout}>
          <Text style={socialStyle.authorName}>
            {item.workoutData.workoutTitle || "Workout completed"}
          </Text>
          <Body>
            {Math.round(item.workoutData.durationSeconds / 60)} min ·{" "}
            {item.workoutData.exerciseCount} exercises · {item.workoutData.totalSets} sets
          </Body>
          <Body>{item.workoutData.totalVolumeKg.toLocaleString("en-US")} kg total volume</Body>
        </View>
      ) : null}
      {item.sponsored ? (
        <>
          <Text style={socialStyle.authorName}>{item.sponsored.title}</Text>
          <Body>{item.sponsored.description}</Body>
          {item.sponsored.coverImageUrl ? (
            <SocialImage url={item.sponsored.coverImageUrl} label={item.sponsored.title} />
          ) : null}
          {item.sponsored.promoCode ? <Body>Promo code: {item.sponsored.promoCode}</Body> : null}
          {httpsUrl(item.sponsored.ctaUrl) ? (
            <Action
              title={item.sponsored.ctaLabel || "Open offer"}
              variant="secondary"
              onPress={() => {
                const url = httpsUrl(item.sponsored?.ctaUrl ?? "");
                if (url) void openURL(url).catch(() => setLinkError("Could not open this link."));
              }}
            />
          ) : null}
          {linkError ? <ErrorMessage>{linkError}</ErrorMessage> : null}
        </>
      ) : null}
      {footer === undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open post, ${item.reactionCount} reactions, ${item.commentCount} comments`}
          style={socialStyle.actions}
          onPress={() => router.push({ pathname: "/post/[postId]", params: { postId: item.id } })}
        >
          <Heart size={19} color={item.userReaction ? colors.coral : colors.muted} />
          <Text style={socialStyle.meta}>{item.reactionCount}</Text>
          <MessageCircle size={19} color={colors.muted} />
          <Text style={socialStyle.meta}>{item.commentCount} · Open conversation</Text>
        </Pressable>
      ) : (
        footer
      )}
    </View>
  );
}

export const socialStyle = StyleSheet.create({
  post: { paddingVertical: 18, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  author: { flexDirection: "row", gap: 12, alignItems: "center" },
  avatar: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "#ECEEF0",
    alignItems: "center",
    justifyContent: "center",
  },
  authorName: {
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
  },
  meta: { color: colors.muted, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  caption: { color: colors.ink, fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  media: { width: "100%", height: 240, borderRadius: 12, backgroundColor: colors.paper },
  workout: { gap: 6, padding: 16, backgroundColor: colors.blueSoft, borderRadius: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, flexWrap: "wrap" },
});
