"use server";

import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { createClient } from "@connectrpc/connect";

import type {
  BrandEngagementStatItem,
  BrandSponsoredPostStatItem,
} from "@/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";
import { AdminSocialService } from "@/shared/api/gen/contracts/supporting/social/v1/service/social_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";

export type BrandEngagementSortBy =
  | "total_reactions"
  | "total_comments"
  | "total_sponsored_posts"
  | "followers";

export type SponsoredPostSortBy = "created_at" | "reaction_count" | "comment_count";

export interface AdminBrandEngagementStat {
  brandId: string;
  brandName: string;
  avatarUrl: string;
  followerCount: number;
  totalSponsoredPosts: number;
  activeSponsoredPosts: number;
  totalReactions: number;
  totalComments: number;
  avgReactionsPerPost: number;
  avgCommentsPerPost: number;
}

export interface FetchAdminBrandEngagementStatsParams {
  query?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: BrandEngagementSortBy;
  page?: number;
  pageSize?: number;
}

export interface AdminBrandEngagementStatsResponse {
  totalBrands: number;
  items: AdminBrandEngagementStat[];
  page: number;
  pageSize: number;
}

export interface AdminSponsoredPostSummary {
  totalPosts: number;
  totalReactions: number;
  totalComments: number;
}

export interface AdminSponsoredPostStat {
  feedItemId: string;
  brandId: string;
  brandName: string;
  title: string;
  coverImageUrl: string;
  promoCode: string;
  running: boolean;
  endsAt: string | null;
  createdAt: string;
  reactionCount: number;
  commentCount: number;
}

export interface FetchAdminBrandSponsoredPostStatsParams {
  brandId?: string;
  runningOnly?: boolean;
  fromDate?: string;
  toDate?: string;
  sortBy?: SponsoredPostSortBy;
  page?: number;
  pageSize?: number;
}

export interface AdminBrandSponsoredPostStatsResponse {
  summary: AdminSponsoredPostSummary;
  totalItems: number;
  items: AdminSponsoredPostStat[];
  page: number;
  pageSize: number;
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseDateBound(raw: string | undefined, boundary: "start" | "end"): Date | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;

  const iso = DATE_ONLY_PATTERN.test(trimmed)
    ? `${trimmed}T${boundary === "start" ? "00:00:00.000" : "23:59:59.999"}Z`
    : trimmed;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: ${trimmed}`);
  }
  return parsed;
}

function validateDateBounds(fromDate?: Date, toDate?: Date): void {
  if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
    throw new Error("Start date must be earlier than or equal to end date.");
  }
}

function protoTimestampToIso(ts?: { seconds: bigint | number; nanos?: number }): string | null {
  if (!ts) return null;
  const ms = Number(ts.seconds) * 1000 + Math.floor((ts.nanos ?? 0) / 1_000_000);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

function mapBrandEngagementStat(item: BrandEngagementStatItem): AdminBrandEngagementStat {
  return {
    brandId: item.brandId,
    brandName: item.brandName || "Unnamed brand",
    avatarUrl: item.avatarUrl || "",
    followerCount: item.followerCount,
    totalSponsoredPosts: Number(item.totalSponsoredPosts),
    activeSponsoredPosts: Number(item.activeSponsoredPosts),
    totalReactions: Number(item.totalReactions),
    totalComments: Number(item.totalComments),
    avgReactionsPerPost: item.avgReactionsPerPost,
    avgCommentsPerPost: item.avgCommentsPerPost,
  };
}

function mapSponsoredPostStat(item: BrandSponsoredPostStatItem): AdminSponsoredPostStat {
  return {
    feedItemId: item.feedItemId,
    brandId: item.brandId,
    brandName: item.brandName || "Unnamed brand",
    title: item.title || "Untitled campaign",
    coverImageUrl: item.coverImageUrl || "",
    promoCode: item.promoCode || "",
    running: item.running,
    endsAt: protoTimestampToIso(item.endsAt),
    createdAt: protoTimestampToIso(item.createdAt) ?? new Date(0).toISOString(),
    reactionCount: Number(item.reactionCount),
    commentCount: Number(item.commentCount),
  };
}

export async function fetchAdminBrandEngagementStats({
  query = "",
  fromDate,
  toDate,
  sortBy = "total_reactions",
  page = 1,
  pageSize = 20,
}: FetchAdminBrandEngagementStatsParams = {}): Promise<AdminBrandEngagementStatsResponse> {
  const from = parseDateBound(fromDate, "start");
  const to = parseDateBound(toDate, "end");
  validateDateBounds(from, to);

  if (!process.env.FITAI_RPC_URL) {
    return { totalBrands: 0, items: [], page, pageSize };
  }

  const { accessToken } = await getAuthenticatedSession();
  const client = createClient(AdminSocialService, createServerTransport(accessToken));

  const res = await client.adminListBrandEngagementStats({
    query: query.trim(),
    fromDate: from ? timestampFromDate(from) : undefined,
    toDate: to ? timestampFromDate(to) : undefined,
    sortBy,
    page,
    pageSize,
  });

  return {
    totalBrands: Number(res.totalBrands),
    items: (res.items || []).map(mapBrandEngagementStat),
    page,
    pageSize,
  };
}

export async function fetchAdminBrandSponsoredPostStats({
  brandId = "",
  runningOnly = false,
  fromDate,
  toDate,
  sortBy = "created_at",
  page = 1,
  pageSize = 20,
}: FetchAdminBrandSponsoredPostStatsParams = {}): Promise<AdminBrandSponsoredPostStatsResponse> {
  const from = parseDateBound(fromDate, "start");
  const to = parseDateBound(toDate, "end");
  validateDateBounds(from, to);

  if (!process.env.FITAI_RPC_URL) {
    return {
      summary: { totalPosts: 0, totalReactions: 0, totalComments: 0 },
      totalItems: 0,
      items: [],
      page,
      pageSize,
    };
  }

  const { accessToken } = await getAuthenticatedSession();
  const client = createClient(AdminSocialService, createServerTransport(accessToken));

  const res = await client.adminListBrandSponsoredPostStats({
    brandId: brandId.trim(),
    runningOnly,
    fromDate: from ? timestampFromDate(from) : undefined,
    toDate: to ? timestampFromDate(to) : undefined,
    sortBy,
    page,
    pageSize,
  });

  return {
    summary: {
      totalPosts: Number(res.summary?.totalPosts ?? 0n),
      totalReactions: Number(res.summary?.totalReactions ?? 0n),
      totalComments: Number(res.summary?.totalComments ?? 0n),
    },
    totalItems: Number(res.totalItems),
    items: (res.items || []).map(mapSponsoredPostStat),
    page,
    pageSize,
  };
}
