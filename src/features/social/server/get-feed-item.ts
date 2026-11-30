import { Code, ConnectError, createClient } from "@connectrpc/connect";
import "server-only";

import { SocialService } from "@/shared/api/gen/contracts/supporting/social/v1/service/social_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

import { mapFeedItem } from "../model/social.mapper";
import type { FeedItemVM } from "../model/social.types";

/** One post by id, as the viewer may see it; null when missing or hidden. */
export async function getFeedItemById(postId: string): Promise<FeedItemVM | null> {
  const accessToken = await getAccessToken();
  if (!accessToken || !process.env.FITAI_RPC_URL) {
    return null;
  }

  try {
    const client = createClient(SocialService, createServerTransport(accessToken));
    const res = await client.getFeedItem({ feedItemId: postId });
    return res.item ? mapFeedItem(res.item) : null;
  } catch (error) {
    if (!(error instanceof ConnectError && error.code === Code.NotFound)) {
      console.warn("[getFeedItemById] failed to read feed item:", error);
    }
    return null;
  }
}
