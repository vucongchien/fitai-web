import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mapFeedItem } from "@/features/social/model/social.mapper";
import type { FeedItemVM, SponsoredVM } from "@/features/social/model/social.types";
import { FeedCard } from "@/features/social/ui/feed-card";
import { SponsoredCardBody } from "@/features/social/ui/sponsored-card-body";
import { FeedItemType } from "@/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";

import enCommon from "../../../messages/en/common.json";
import enSocial from "../../../messages/en/social.json";

const EN_MESSAGES = { common: enCommon, social: enSocial };

function renderWithIntl(ui: ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={EN_MESSAGES}>
      {ui}
    </NextIntlClientProvider>,
  );
}

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }) }));
vi.mock("@/features/social/server/social-actions", () => ({
  listCommentsAction: vi.fn(),
  reactTargetAction: vi.fn(),
}));

const NOW = new Date("2026-11-30T09:00:00Z");

const ad = (extra: Partial<SponsoredVM> = {}): SponsoredVM => ({
  title: "Winter sale",
  coverImageUrl: "https://cdn.example.com/a.jpg",
  ctaLabel: "Shop now",
  ctaUrl: "https://shop.example.com/winter",
  description: "Warm gear for cold mornings.",
  promoCode: "FITAI30",
  endsAt: "2026-12-05T09:00:00Z",
  running: true,
  ...extra,
});

describe("SponsoredCardBody", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });

  it("shows the ad with a sponsored call-to-action link", () => {
    renderWithIntl(<SponsoredCardBody sponsored={ad()} />);
    expect(screen.getByRole("heading", { name: "Winter sale" })).toBeInTheDocument();
    expect(screen.getByText(/warm gear/i)).toBeInTheDocument();
    const cta = screen.getByRole("link", { name: /shop now/i });
    expect(cta).toHaveAttribute("href", "https://shop.example.com/winter");
    expect(cta).toHaveAttribute("target", "_blank");
    expect(cta).toHaveAttribute("rel", "noopener noreferrer sponsored");
    expect(screen.getByText(/ends in 5 days/i)).toBeInTheDocument();
  });

  it("copies the promo code", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderWithIntl(<SponsoredCardBody sponsored={ad()} />);
    fireEvent.click(screen.getByRole("button", { name: /copy code fitai30/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("FITAI30"));
    expect(await screen.findByText(/copied/i)).toBeInTheDocument();
  });

  it("says when the offer has ended, and hides absent extras", () => {
    renderWithIntl(
      <SponsoredCardBody
        sponsored={ad({ running: false, promoCode: "", description: "", endsAt: undefined })}
      />,
    );
    expect(screen.getByText(/offer ended/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /copy code/i })).toBeNull();
  });
});

describe("FeedCard with a sponsored item", () => {
  it("labels it Sponsored and shows the partner badge", () => {
    const item: FeedItemVM = {
      id: "ad-1",
      userId: "brand-1",
      authorName: "Gym Brand",
      authorAvatarUrl: "https://cdn.example.com/b.png",
      itemType: "SPONSORED",
      caption: "Winter sale",
      reactionCount: 0,
      commentCount: 0,
      userReaction: "",
      createdAt: NOW.toISOString(),
      sponsored: ad(),
    };
    renderWithIntl(<FeedCard item={item} />);
    expect(screen.getByText("Sponsored")).toBeInTheDocument();
    expect(screen.getByLabelText(/verified partner/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /shop now/i })).toBeInTheDocument();
  });
});

describe("mapFeedItem sponsored", () => {
  it("maps the ad content", () => {
    const vm = mapFeedItem({
      id: "ad-1",
      userId: "brand-1",
      authorName: "Gym Brand",
      authorAvatarUrl: "",
      itemType: FeedItemType.SPONSORED,
      caption: "Winter sale",
      reactionCount: 1,
      commentCount: 0,
      userReaction: "",
      createdAt: { seconds: 1764493200n, nanos: 0 },
      sponsored: {
        title: "Winter sale",
        coverImageUrl: "https://cdn.example.com/a.jpg",
        ctaLabel: "Shop now",
        ctaUrl: "https://shop.example.com",
        description: "",
        promoCode: "FITAI30",
        endsAt: { seconds: 1764925200n, nanos: 0 },
        running: true,
      },
    } as never);
    expect(vm.itemType).toBe("SPONSORED");
    expect(vm.sponsored).toMatchObject({
      title: "Winter sale",
      ctaUrl: "https://shop.example.com",
      promoCode: "FITAI30",
      running: true,
      endsAt: "2025-12-05T09:00:00.000Z",
    });
  });
});
