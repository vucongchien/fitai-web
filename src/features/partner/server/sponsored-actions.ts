"use server";

import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { ConnectError, createClient } from "@connectrpc/connect";
import { revalidatePath } from "next/cache";

import type { SponsoredPostInput } from "@/features/partner/model/sponsored-form";
import { mapFeedItem } from "@/features/social/model/social.mapper";
import type { FeedItemVM } from "@/features/social/model/social.types";
import { SocialService } from "@/shared/api/gen/contracts/supporting/social/v1/service/social_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

type ItemResult = { ok: true; item: FeedItemVM } | { ok: false; error: string };

async function socialClient() {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    throw new Error("Please sign in again.");
  }
  return createClient(SocialService, createServerTransport(accessToken));
}

function errorText(error: unknown, fallback: string): string {
  if (error instanceof ConnectError) {
    return error.rawMessage || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function toProto(input: SponsoredPostInput) {
  return {
    title: input.title,
    coverImageUrl: input.coverImageUrl,
    ctaLabel: input.ctaLabel,
    ctaUrl: input.ctaUrl,
    description: input.description,
    promoCode: input.promoCode,
    endsAt: input.endsAt ? timestampFromDate(new Date(input.endsAt)) : undefined,
  };
}

/** The partner's ads, newest first, ended ones included. */
export async function listMySponsoredPostsAction(): Promise<FeedItemVM[]> {
  try {
    const res = await (await socialClient()).listMySponsoredPosts({});
    return res.items.map(mapFeedItem);
  } catch (error) {
    console.error("[listMySponsoredPostsAction]", errorText(error, "failed"));
    return [];
  }
}

export async function createSponsoredPostAction(input: SponsoredPostInput): Promise<ItemResult> {
  try {
    const res = await (await socialClient()).createSponsoredPost({ input: toProto(input) });
    if (!res.item) {
      return { ok: false, error: "The post was not returned." };
    }
    revalidatePath("/community");
    return { ok: true, item: mapFeedItem(res.item) };
  } catch (error) {
    return { ok: false, error: errorText(error, "Could not publish the post.") };
  }
}

export async function updateSponsoredPostAction(
  feedItemId: string,
  input: SponsoredPostInput,
): Promise<ItemResult> {
  try {
    const res = await (
      await socialClient()
    ).updateSponsoredPost({ feedItemId, input: toProto(input) });
    if (!res.item) {
      return { ok: false, error: "The post was not returned." };
    }
    revalidatePath("/community");
    return { ok: true, item: mapFeedItem(res.item) };
  } catch (error) {
    return { ok: false, error: errorText(error, "Could not save the post.") };
  }
}

export async function endSponsoredPostAction(feedItemId: string): Promise<ItemResult> {
  try {
    const res = await (await socialClient()).endSponsoredPost({ feedItemId });
    if (!res.item) {
      return { ok: false, error: "The post was not returned." };
    }
    revalidatePath("/community");
    return { ok: true, item: mapFeedItem(res.item) };
  } catch (error) {
    return { ok: false, error: errorText(error, "Could not end the post.") };
  }
}

/** Removes the post everywhere, with its reactions and comments. */
export async function deleteSponsoredPostAction(
  feedItemId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await (await socialClient()).deleteFeedItem({ feedItemId });
    revalidatePath("/community");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorText(error, "Could not delete the post.") };
  }
}

/** A one-off URL to PUT the cover image to, and the public URL it will have. */
export async function createSponsoredImageUploadAction(
  fileName: string,
  contentType: string,
): Promise<{ ok: true; uploadUrl: string; publicUrl: string } | { ok: false; error: string }> {
  try {
    const res = await (await socialClient()).createSponsoredImageUpload({ fileName, contentType });
    return { ok: true, uploadUrl: res.uploadUrl, publicUrl: res.publicUrl };
  } catch (error) {
    return { ok: false, error: errorText(error, "Could not start the upload.") };
  }
}
