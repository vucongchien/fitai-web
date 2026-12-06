import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockFetchBrandEngagementStats = vi.fn();
const mockFetchBrandSponsoredPostStats = vi.fn();

vi.mock("@/features/admin/api/admin-brand-stats-service", () => ({
  fetchAdminBrandEngagementStats: (...args: unknown[]) => mockFetchBrandEngagementStats(...args),
  fetchAdminBrandSponsoredPostStats: (...args: unknown[]) =>
    mockFetchBrandSponsoredPostStats(...args),
}));

import { BrandPromotionsDashboard } from "@/features/admin/ui/brand-promotions-dashboard";

import { IntlTestProvider } from "../support/intl";

function renderWithQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  return render(
    <IntlTestProvider>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </IntlTestProvider>,
  );
}

describe("BrandPromotionsDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders brand overview, drills into sponsored posts for a brand, and clears the brand filter", async () => {
    mockFetchBrandEngagementStats.mockResolvedValue({
      totalBrands: 1,
      page: 1,
      pageSize: 20,
      items: [
        {
          brandId: "brand-1",
          brandName: "FitGear VN",
          avatarUrl: "",
          followerCount: 850,
          totalSponsoredPosts: 4,
          activeSponsoredPosts: 2,
          totalReactions: 200,
          totalComments: 40,
          avgReactionsPerPost: 50,
          avgCommentsPerPost: 10,
        },
      ],
    });

    mockFetchBrandSponsoredPostStats.mockResolvedValue({
      summary: { totalPosts: 4, totalReactions: 200, totalComments: 40 },
      totalItems: 1,
      page: 1,
      pageSize: 20,
      items: [
        {
          feedItemId: "feed-101",
          brandId: "brand-1",
          brandName: "FitGear VN",
          title: "Protein Flash Sale",
          coverImageUrl: "",
          promoCode: "FIT20",
          running: true,
          endsAt: "2026-12-31T00:00:00.000Z",
          createdAt: "2026-12-01T00:00:00.000Z",
          reactionCount: 110,
          commentCount: 22,
        },
      ],
    });

    renderWithQueryClient(<BrandPromotionsDashboard />);

    expect(await screen.findByText("FitGear VN")).toBeInTheDocument();
    expect(screen.getByText("850 followers")).toBeInTheDocument();
    expect(screen.getByText("2 active")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /View Posts/i }));

    expect(await screen.findByText("Protein Flash Sale")).toBeInTheDocument();
    expect(screen.getByText("FIT20")).toBeInTheDocument();
    expect(screen.getByText("Brand: FitGear VN")).toBeInTheDocument();
    expect(mockFetchBrandSponsoredPostStats).toHaveBeenCalledWith(
      expect.objectContaining({ brandId: "brand-1", runningOnly: false, sortBy: "created_at" }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Running Only/i }));
    await waitFor(() => {
      expect(mockFetchBrandSponsoredPostStats).toHaveBeenCalledWith(
        expect.objectContaining({ brandId: "brand-1", runningOnly: true }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /Clear brand filter/i }));
    await waitFor(() => {
      expect(mockFetchBrandSponsoredPostStats).toHaveBeenCalledWith(
        expect.objectContaining({ brandId: undefined }),
      );
    });
  });

  it("shows empty state when no brands match", async () => {
    mockFetchBrandEngagementStats.mockResolvedValue({
      totalBrands: 0,
      page: 1,
      pageSize: 20,
      items: [],
    });

    renderWithQueryClient(<BrandPromotionsDashboard />);

    expect(await screen.findByText("No brand stats found")).toBeInTheDocument();
  });

  it("shows error state with retry action when RPC fails", async () => {
    mockFetchBrandEngagementStats.mockRejectedValueOnce(new Error("RPC unavailable"));

    renderWithQueryClient(<BrandPromotionsDashboard />);

    expect(
      await screen.findByText("Failed to load brand engagement statistics."),
    ).toBeInTheDocument();

    mockFetchBrandEngagementStats.mockResolvedValueOnce({
      totalBrands: 0,
      page: 1,
      pageSize: 20,
      items: [],
    });

    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));

    expect(await screen.findByText("No brand stats found")).toBeInTheDocument();
  });
});
