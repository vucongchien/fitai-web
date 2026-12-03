import type {
  CreatePostRequest,
  FeedItem,
} from "@fitai/contracts/contracts/supporting/social/v1/message/social_messages_pb";

export function httpsUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function postInput(
  caption: string,
  visibility: string,
  media: string,
): Pick<CreatePostRequest, "caption" | "visibility" | "mediaUrls"> {
  const mediaUrls = media
    .split("\n")
    .map((value) => value.trim())
    .filter(Boolean);
  if (!caption.trim() && !mediaUrls.length) throw new Error("Write something or add an image URL.");
  if (!["PUBLIC", "FOLLOWERS_ONLY", "PRIVATE"].includes(visibility))
    throw new Error("Choose who can see this post.");
  if (mediaUrls.some((url) => !httpsUrl(url)))
    throw new Error("Use HTTPS image URLs without embedded credentials, one per line.");
  return { caption: caption.trim(), visibility, mediaUrls };
}

export function uniqueItems<T extends { id: string }>(items: T[]) {
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

export function nextCursor(next: string, used: string[]) {
  return next && !used.includes(next) ? next : undefined;
}

export function postDate(item: FeedItem): string {
  if (!item.createdAt) return "Date unavailable";
  const date = new Date(Number(item.createdAt.seconds) * 1000);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
