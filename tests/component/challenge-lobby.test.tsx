import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cancelMatchQueueClient,
  fetchActiveMatchClient,
  fetchMatchByIdClient,
  leaveMatchClient,
  streamJoinQueue,
} from "@/features/solo-match/api/solo-match-client";
import { checkDuelCamera } from "@/features/solo-match/model/duel-readiness";
import type {
  ChallengePageData,
  SoloMatchSummary,
} from "@/features/solo-match/model/solo-match.types";
import { ChallengeLobbyView } from "@/features/solo-match/ui/challenge-lobby-view";
import { ChallengeResultView } from "@/features/solo-match/ui/challenge-result-view";

import { renderWithIntl } from "../support/intl";

vi.mock<typeof import("next/link")>(import("next/link"), () => ({
  default: ({
    children,
    href,
    transitionTypes: _transitionTypes,
    ...props
  }: React.ComponentPropsWithRef<"a"> & { transitionTypes?: string[] }) => (
    <a href={href as string} {...props}>
      {children}
    </a>
  ),
}));

vi.mock<typeof import("@/features/solo-match/api/solo-match-client")>(
  import("@/features/solo-match/api/solo-match-client"),
  () => ({
    cancelMatchQueueClient: vi.fn().mockResolvedValue(true),
    fetchActiveMatchClient: vi.fn().mockResolvedValue(null),
    fetchMatchByIdClient: vi.fn().mockResolvedValue(null),
    leaveMatchClient: vi.fn().mockResolvedValue(undefined),
    streamJoinQueue: vi.fn(),
  }),
);

vi.mock(import("@/features/solo-match/model/duel-readiness"), async (load) => ({
  ...(await load()),
  checkDuelCamera: vi.fn(),
}));

vi.mock(import("@/features/solo-match/model/preload-duel-inference"), () => ({
  preloadDuelModel: vi.fn().mockResolvedValue(undefined),
  preloadDuelRuntime: vi.fn().mockResolvedValue(undefined),
}));

function buildSampleMatch(overrides: Partial<SoloMatchSummary> = {}): SoloMatchSummary {
  return {
    ceilingSeconds: 300,
    challengeType: "REPS",
    endedAtIso: "2026-11-07T12:05:00.000Z",
    exerciseId: "ex-pushup",
    exerciseName: "Push-up",
    isDraw: false,
    matchId: "match-alpha-99",
    participants: [
      {
        avatarUrl: "",
        displayName: "Minjun",
        formScore: 95,
        isCompleted: true,
        result: "WIN",
        scoreValue: 44,
        userId: "user-me",
      },
      {
        avatarUrl: "",
        displayName: "Jihoon",
        formScore: 89,
        isCompleted: true,
        result: "LOSE",
        scoreValue: 37,
        userId: "user-rival",
      },
    ],
    readyDeadlineIso: new Date(Date.now() + 48_000).toISOString(),
    startedAtIso: "2026-11-07T12:00:00.000Z",
    status: "COMPLETED",
    timeoutAtIso: "2026-11-07T12:05:00.000Z",
    winnerId: "user-me",
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.mocked(fetchMatchByIdClient).mockResolvedValue(null);
});

describe("Solo Challenge Lobby & Result Views", () => {
  it("renders idle lobby with Find Match CTA and recent match history", () => {
    const pageData: ChallengePageData = {
      activeMatch: null,
      currentUserId: "user-me",
      history: [buildSampleMatch()],
      isPreview: false,
    };

    renderWithIntl(<ChallengeLobbyView data={pageData} />);

    expect(screen.getByTestId("find-match-button")).toBeInTheDocument();
    expect(screen.getByText("Push-up")).toBeInTheDocument();
    expect(screen.getByText("Jihoon")).toBeInTheDocument();
  });

  it("transitions to queued card when Find Match is clicked and cancels cleanly", async () => {
    vi.mocked(checkDuelCamera).mockResolvedValueOnce({ ready: true });
    vi.mocked(streamJoinQueue).mockImplementation(async (options) => {
      options.onQueued(4, "Searching for a challenger at your level...");
      await new Promise<void>((resolve) => {
        options.signal.addEventListener("abort", () => resolve(), { once: true });
      });
    });

    const pageData: ChallengePageData = {
      activeMatch: null,
      currentUserId: "user-me",
      history: [],
      isPreview: false,
    };

    renderWithIntl(<ChallengeLobbyView data={pageData} />);

    fireEvent.click(screen.getByTestId("find-match-button"));

    await waitFor(() => {
      expect(screen.getByTestId("cancel-queue-button")).toBeInTheDocument();
      expect(screen.getByText("00:04")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("cancel-queue-button"));

    await waitFor(() => {
      expect(screen.getByTestId("find-match-button")).toBeInTheDocument();
    });
    expect(cancelMatchQueueClient).toHaveBeenCalled();
  });

  it("keeps the player out of the queue when camera permission is denied", async () => {
    vi.mocked(streamJoinQueue).mockClear();
    vi.mocked(checkDuelCamera).mockResolvedValueOnce({ ready: false, reason: "permission" });

    renderWithIntl(
      <ChallengeLobbyView data={{ activeMatch: null, currentUserId: "user-me", history: [] }} />,
    );

    fireEvent.click(screen.getByTestId("find-match-button"));

    expect(await screen.findByText(/Allow camera access/)).toBeInTheDocument();
    expect(streamJoinQueue).not.toHaveBeenCalled();
  });

  it("recovers an active PENDING_READY match with check-in countdown and Enter Arena link", () => {
    const activeMatch = buildSampleMatch({
      readyDeadlineIso: new Date(Date.now() + 42_000).toISOString(),
      status: "PENDING_READY",
    });
    vi.mocked(fetchActiveMatchClient).mockResolvedValue(activeMatch);

    const pageData: ChallengePageData = {
      activeMatch,
      currentUserId: "user-me",
      history: [],
      isPreview: false,
    };

    renderWithIntl(<ChallengeLobbyView data={pageData} />);

    const enterLink = screen.getByTestId("enter-arena-link");
    expect(enterLink).toBeInTheDocument();
    expect(enterLink).toHaveAttribute("href", "/challenge/match-alpha-99");
    expect(screen.getByText("Opponent Matched")).toBeInTheDocument();
  });

  it("lets the player leave a matched duel only after confirming", async () => {
    const activeMatch = buildSampleMatch({ status: "PENDING_READY" });
    renderWithIntl(
      <ChallengeLobbyView
        data={{ activeMatch, currentUserId: "user-me", history: [], isPreview: false }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Leave match" }));
    expect(leaveMatchClient).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, leave" }));

    await waitFor(() => expect(leaveMatchClient).toHaveBeenCalledWith("match-alpha-99"));
    expect(await screen.findByTestId("find-match-button")).toBeInTheDocument();
  });

  it("tells the player their opponent left without waiting for the timer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const activeMatch = buildSampleMatch({ status: "PENDING_READY" });
    vi.mocked(fetchMatchByIdClient).mockResolvedValue({ ...activeMatch, status: "CANCELLED" });
    renderWithIntl(
      <ChallengeLobbyView
        data={{ activeMatch, currentUserId: "user-me", history: [], isPreview: false }}
      />,
    );

    await act(() => vi.advanceTimersByTimeAsync(3_100));

    expect(screen.getByRole("heading", { name: "Opponent Left" })).toBeInTheDocument();
    expect(screen.getByText(/nobody wins or loses/i)).toBeInTheDocument();
    expect(screen.queryByTestId("enter-arena-link")).toBeNull();
  });

  it("renders ChallengeResultView with Victory badge, scores, and form percentages", () => {
    const completedMatch = buildSampleMatch();

    render(<ChallengeResultView currentUserId="user-me" match={completedMatch} />);

    expect(screen.getByTestId("match-outcome-badge")).toHaveTextContent("Victory");
    expect(screen.getByTestId("result-my-score")).toHaveTextContent("44 reps");
    expect(screen.getByTestId("result-opponent-score")).toHaveTextContent("37 reps");
    expect(screen.getByText("95%")).toBeInTheDocument();
    expect(screen.getByText("89%")).toBeInTheDocument();
    expect(screen.getByTestId("play-again-link")).toHaveAttribute("href", "/challenge");
  });

  it("shows recorded match time and each athlete's score once", () => {
    expect.hasAssertions();
    render(<ChallengeResultView currentUserId="user-me" match={buildSampleMatch()} />);

    expect(screen.getByRole("region", { name: "Match summary" })).toHaveTextContent("5m 00s");
    expect(screen.getAllByText("44 reps")).toHaveLength(1);
    expect(screen.getAllByText("37 reps")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Community" })).toHaveAttribute("href", "/community");
  });

  it("shows hold time and leaves missing match time and form unavailable", () => {
    expect.hasAssertions();
    const match = buildSampleMatch({
      challengeType: "DURATION",
      startedAtIso: null,
      participants: buildSampleMatch().participants.map((participant, i) => ({
        ...participant,
        formScore: undefined,
        scoreValue: i === 0 ? 77 : 58,
      })),
    });
    render(<ChallengeResultView currentUserId="user-me" match={match} />);

    expect(screen.getByText(/Hold challenge/)).toBeInTheDocument();
    expect(screen.getByTestId("result-my-score")).toHaveTextContent("1m 17s");
    expect(screen.queryByText("Match time")).not.toBeInTheDocument();
    expect(screen.queryByText(/Form/u)).not.toBeInTheDocument();
  });

  it("shows cancellation without fabricated scores and offers a rematch", () => {
    expect.hasAssertions();
    const match = buildSampleMatch({ status: "CANCELLED" });
    render(<ChallengeResultView currentUserId="user-me" match={match} />);

    expect(screen.getByRole("heading", { name: "Match cancelled" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Match summary" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find another match" })).toHaveAttribute(
      "href",
      "/challenge",
    );
  });

  it("uses the trophy sprite sheet only for a victory", () => {
    expect.hasAssertions();
    const match = buildSampleMatch();
    const { container, rerender } = render(
      <ChallengeResultView currentUserId="user-me" match={match} />,
    );

    expect(
      container.querySelector('img[src="/images/solo-match/victory-sprites.webp"]'),
    ).toHaveAttribute("alt", "");

    rerender(<ChallengeResultView currentUserId="user-rival" match={match} />);
    expect(
      container.querySelector('img[src="/images/solo-match/victory-sprites.webp"]'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Defeat" })).toBeInTheDocument();
  });
});
