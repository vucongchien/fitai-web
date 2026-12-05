import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAdminListBrandEngagementStats = vi.fn();
const mockAdminListBrandSponsoredPostStats = vi.fn();
const mockGetAuthenticatedSession = vi.fn();

vi.mock("@connectrpc/connect", async () => {
  const actual = await vi.importActual<typeof import("@connectrpc/connect")>("@connectrpc/connect");
  return {
    ...actual,
    createClient: () => ({
      adminListBrandEngagementStats: mockAdminListBrandEngagementStats,
      adminListBrandSponsoredPostStats: mockAdminListBrandSponsoredPostStats,
    }),
  };
});

vi.mock("@/shared/api/server/transport", () => ({
  createServerTransport: vi.fn(() => ({})),
}));

vi.mock("@/shared/auth/session", () => ({
  getAuthenticatedSession: () => mockGetAuthenticatedSession(),
}));

import {
  fetchAdminBrandEngagementStats,
  fetchAdminBrandSponsoredPostStats,
} from "@/features/admin/api/admin-brand-stats-service";

describe("admin-brand-stats-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FITAI_RPC_URL = "http://localhost:8080";
    mockGetAuthenticatedSession.mockResolvedValue({ accessToken: "admin-token" });
  });

  describe("fetchAdminBrandEngagementStats", () => {
    it("maps protobuf bigint fields and forwards trimmed query, date bounds, sort, and pagination", async () => {
      mockAdminListBrandEngagementStats.mockResolvedValue({
        totalBrands: 2n,
        items: [
          {
            brandId: "brand-1",
            brandName: "FitGear VN",
            avatarUrl: "https://cdn.example.com/fitgear.png",
            followerCount: 1200,
            totalSponsoredPosts: 5n,
            activeSponsoredPosts: 2n,
            totalReactions: 340n,
            totalComments: 45n,
            avgReactionsPerPost: 68,
            avgCommentsPerPost: 9,
          },
        ],
      });

      const res = await fetchAdminBrandEngagementStats({
        query: "  FitGear ",
        fromDate: "2026-11-01",
        toDate: "2026-11-30",
        sortBy: "followers",
        page: 2,
        pageSize: 10,
      });

      expect(mockAdminListBrandEngagementStats).toHaveBeenCalledWith(
        expect.objectContaining({
          query: "FitGear",
          sortBy: "followers",
          page: 2,
          pageSize: 10,
          fromDate: expect.objectContaining({
            seconds: BigInt(Math.floor(Date.parse("2026-11-01T00:00:00.000Z") / 1000)),
          }),
          toDate: expect.objectContaining({
            seconds: BigInt(Math.floor(Date.parse("2026-11-30T23:59:59.999Z") / 1000)),
          }),
        }),
      );

      expect(res).toEqual({
        totalBrands: 2,
        page: 2,
        pageSize: 10,
        items: [
          {
            brandId: "brand-1",
            brandName: "FitGear VN",
            avatarUrl: "https://cdn.example.com/fitgear.png",
            followerCount: 1200,
            totalSponsoredPosts: 5,
            activeSponsoredPosts: 2,
            totalReactions: 340,
            totalComments: 45,
            avgReactionsPerPost: 68,
            avgCommentsPerPost: 9,
          },
        ],
      });
    });

    it("throws when fromDate is after toDate without calling RPC", async () => {
      await expect(
        fetchAdminBrandEngagementStats({
          fromDate: "2026-12-10",
          toDate: "2026-12-01",
        }),
      ).rejects.toThrow("Start date must be earlier than or equal to end date.");
      expect(mockAdminListBrandEngagementStats).not.toHaveBeenCalled();
    });

    it("returns empty response when FITAI_RPC_URL is not configured", async () => {
      delete process.env.FITAI_RPC_URL;
      const res = await fetchAdminBrandEngagementStats();
      expect(res).toEqual({ totalBrands: 0, items: [], page: 1, pageSize: 20 });
      expect(mockAdminListBrandEngagementStats).not.toHaveBeenCalled();
    });
  });

  describe("fetchAdminBrandSponsoredPostStats", () => {
    it("maps summary, timestamps, optional endsAt, and bigint counters", async () => {
      const createdSeconds = BigInt(Math.floor(Date.parse("2026-11-15T10:00:00.000Z") / 1000));
      const endsSeconds = BigInt(Math.floor(Date.parse("2026-12-15T10:00:00.000Z") / 1000));

      mockAdminListBrandSponsoredPostStats.mockResolvedValue({
        summary: {
          totalPosts: 3n,
          totalReactions: 210n,
          totalComments: 30n,
        },
        totalItems: 3n,
        items: [
          {
            feedItemId: "feed-1",
            brandId: "brand-1",
            brandName: "FitGear VN",
            title: "Winter Whey Promo",
            coverImageUrl: "https://cdn.example.com/promo.jpg",
            promoCode: "WINTER20",
            running: true,
            endsAt: { seconds: endsSeconds, nanos: 0 },
            createdAt: { seconds: createdSeconds, nanos: 0 },
            reactionCount: 120n,
            commentCount: 18n,
          },
          {
            feedItemId: "feed-2",
            brandId: "brand-1",
            brandName: "",
            title: "",
            coverImageUrl: "",
            promoCode: "",
            running: false,
            endsAt: undefined,
            createdAt: { seconds: createdSeconds, nanos: 0 },
            reactionCount: 90n,
            commentCount: 12n,
          },
        ],
      });

      const res = await fetchAdminBrandSponsoredPostStats({
        brandId: " brand-1 ",
        runningOnly: true,
        sortBy: "reaction_count",
        page: 1,
        pageSize: 20,
      });

      expect(mockAdminListBrandSponsoredPostStats).toHaveBeenCalledWith(
        expect.objectContaining({
          brandId: "brand-1",
          runningOnly: true,
          sortBy: "reaction_count",
          page: 1,
          pageSize: 20,
        }),
      );

      expect(res.summary).toEqual({
        totalPosts: 3,
        totalReactions: 210,
        totalComments: 30,
      });
      expect(res.totalItems).toBe(3);
      expect(res.items[0]).toMatchObject({
        feedItemId: "feed-1",
        brandName: "FitGear VN",
        title: "Winter Whey Promo",
        promoCode: "WINTER20",
        running: true,
        endsAt: "2026-12-15T10:00:00.000Z",
        createdAt: "2026-11-15T10:00:00.000Z",
        reactionCount: 120,
        commentCount: 18,
      });
      expect(res.items[1]).toMatchObject({
        brandName: "Unnamed brand",
        title: "Untitled campaign",
        running: false,
        endsAt: null,
      });
    });

    it("throws on invalid date range", async () => {
      await expect(
        fetchAdminBrandSponsoredPostStats({
          fromDate: "2026-12-20",
          toDate: "2026-12-05",
        }),
      ).rejects.toThrow("Start date must be earlier than or equal to end date.");
      expect(mockAdminListBrandSponsoredPostStats).not.toHaveBeenCalled();
    });
  });
});
