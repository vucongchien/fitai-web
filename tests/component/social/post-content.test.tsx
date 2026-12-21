import { create } from "@bufbuild/protobuf";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mapFeedItem } from "@/features/social/model/social.mapper";
import { FeedCard } from "@/features/social/ui/feed-card";
import { ThreadPostCard } from "@/features/social/ui/thread-post-card";
import {
  FeedItemSchema,
  FeedItemType,
} from "@/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";

import { renderWithIntl } from "../../support/intl";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, prefetch: vi.fn() }) }));
vi.mock("@/features/social/server/social-actions", () => ({
  listCommentsAction: vi.fn().mockResolvedValue({ comments: [] }),
  reactTargetAction: vi.fn(),
}));

const workout = () =>
  mapFeedItem(
    create(FeedItemSchema, {
      id: "workout-1",
      userId: "user-1",
      authorName: "Linh",
      itemType: FeedItemType.WORKOUT_ACTIVITY,
      workoutData: {
        sessionId: "session-1",
        workoutTitle: "Back Squat",
        durationSeconds: 1800,
        totalSets: 4,
        totalVolumeKg: 900,
      },
    }),
  );

const photos = (mediaUrls: string[]) =>
  mapFeedItem(
    create(FeedItemSchema, {
      id: "photo-1",
      userId: "user-1",
      authorName: "Linh",
      itemType: FeedItemType.POST,
      mediaUrls,
    }),
  );

const surfaces = [
  { name: "feed card", show: (item: ReturnType<typeof workout>) => <FeedCard item={item} /> },
  {
    name: "thread post",
    show: (item: ReturnType<typeof workout>) => (
      <ThreadPostCard onToggleSort={vi.fn()} post={item} sortOrder="top" />
    ),
  },
];

describe.each(surfaces)("post content without a caption on the $name", ({ show }) => {
  beforeEach(() => push.mockClear());

  it("shows the shared workout results", () => {
    renderWithIntl(show(workout()));
    expect(screen.getByText("Back Squat")).toBeInTheDocument();
    expect(screen.getByText("900kg")).toBeInTheDocument();
  });

  it("shows every photo, including ones from hosts Next.js does not optimize", () => {
    const urls = ["https://unknown-host.example/a.jpg", "https://unknown-host.example/b.jpg"];
    renderWithIntl(show(photos(urls)));
    const images = screen.getAllByRole("img", { name: /photo \d by linh/i });
    expect(images.map((image) => image.getAttribute("src"))).toEqual(urls);
  });

  it("ignores stored values that are not web addresses", () => {
    renderWithIntl(show(photos(["", "not-a-url"])));
    expect(screen.queryByRole("img", { name: /photo \d by linh/i })).toBeNull();
  });
});

it("opens the post when a feed photo is clicked", () => {
  push.mockClear();
  renderWithIntl(<FeedCard item={photos(["https://cdn.example.com/a.jpg"])} />);
  fireEvent.click(screen.getByRole("img", { name: /photo 1 by linh/i }));
  expect(push).toHaveBeenCalledWith("/community/posts/photo-1");
});
