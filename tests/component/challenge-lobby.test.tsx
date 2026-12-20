import { Code, ConnectError } from "@connectrpc/connect";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { preload } from "react-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createPostAction } from "@/features/social/server/social-actions";
import {
  cancelMatchQueueClient,
  fetchActiveMatchClient,
  fetchMatchByIdClient,
  leaveMatchClient,
  streamJoinQueue,
} from "@/features/solo-match/api/solo-match-client";
import { checkDuelCamera } from "@/features/solo-match/model/duel-readiness";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { ChallengeHistoryList } from "@/features/solo-match/ui/challenge-history-list";
import { ChallengeLobbyView } from "@/features/solo-match/ui/challenge-lobby-view";
import { ChallengeResultView } from "@/features/solo-match/ui/challenge-result-view";

import { renderWithIntl } from "../support/intl";

vi.mock(import("react-dom"), async (importOriginal) => ({
  ...(await importOriginal()),
  preload: vi.fn(),
}));

vi.mock<typeof import("next/link")>(import("next/link"), () => ({
  default: ({
    children,
    href,
    prefetch: _prefetch,
    transitionTypes: _transitionTypes,
    ...props
  }: React.ComponentPropsWithRef<"a"> & { prefetch?: boolean; transitionTypes?: string[] }) => (
    <a href={href as string} {...props}>
      {children}
    </a>
  ),
  useLinkStatus: () => ({ pending: false }),
}));

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/features/social/server/social-actions", () => ({
  createImageUploadAction: vi.fn(),
  createPostAction: vi.fn(),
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
  vi.mocked(fetchActiveMatchClient).mockReset().mockResolvedValue(null);
  vi.mocked(fetchMatchByIdClient).mockResolvedValue(null);
});

describe("Solo Challenge Lobby & Result Views", () => {
  it("preloads only the recorded outcome on navigation intent", () => {
    expect.hasAssertions();
    const hint = vi.mocked(preload).mockClear();
    const { rerender } = renderWithIntl(
      <ChallengeHistoryList currentUserId="user-me" matches={[buildSampleMatch()]} />,
    );
    expect(hint).not.toHaveBeenCalled();
    fireEvent.pointerEnter(screen.getByRole("link"));
    expect(hint).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("/victory-sprites.webp"), {
      as: "image",
      fetchPriority: "low",
    });

    hint.mockClear();
    rerender(<ChallengeHistoryList currentUserId="user-rival" matches={[buildSampleMatch()]} />);
    fireEvent.focus(screen.getByRole("link"));
    expect(hint).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("/duel.webp"), {
      as: "image",
      fetchPriority: "low",
    });

    hint.mockClear();
    for (const status of ["CANCELLED", "IN_PROGRESS"] as const) {
      rerender(
        <ChallengeHistoryList currentUserId="user-me" matches={[buildSampleMatch({ status })]} />,
      );
      fireEvent.focus(screen.getByRole("link"));
    }
    expect(hint).not.toHaveBeenCalled();
  });

  it("renders idle lobby with Find Match CTA and recent match history", () => {
    renderWithIntl(
      <>
        <ChallengeLobbyView activeMatch={null} currentUserId="user-me" />
        <ChallengeHistoryList currentUserId="user-me" matches={[buildSampleMatch()]} />
      </>,
    );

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

    renderWithIntl(<ChallengeLobbyView activeMatch={null} currentUserId="user-me" />);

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

  it("waits for the cancel to finish before searching again", async () => {
    let finishCancel = (_: boolean) => {};
    vi.mocked(cancelMatchQueueClient).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finishCancel = resolve;
      }),
    );
    vi.mocked(streamJoinQueue).mockClear();
    vi.mocked(streamJoinQueue).mockImplementation(() => new Promise(() => {}));
    vi.mocked(checkDuelCamera)
      .mockResolvedValueOnce({ ready: true })
      .mockResolvedValueOnce({ ready: true });

    renderWithIntl(<ChallengeLobbyView activeMatch={null} currentUserId="user-me" />);
    fireEvent.click(screen.getByTestId("find-match-button"));
    fireEvent.click(await screen.findByTestId("cancel-queue-button"));
    fireEvent.click(await screen.findByTestId("find-match-button"));
    await screen.findByTestId("cancel-queue-button");
    expect(streamJoinQueue).toHaveBeenCalledTimes(1);

    finishCancel(true);
    await waitFor(() => expect(streamJoinQueue).toHaveBeenCalledTimes(2));
  });

  it("keeps the player out of the queue when camera permission is denied", async () => {
    vi.mocked(streamJoinQueue).mockClear();
    vi.mocked(checkDuelCamera).mockResolvedValueOnce({ ready: false, reason: "permission" });

    renderWithIntl(<ChallengeLobbyView activeMatch={null} currentUserId="user-me" />);

    fireEvent.click(screen.getByTestId("find-match-button"));

    expect(await screen.findByText(/Allow camera access/)).toBeInTheDocument();
    expect(streamJoinQueue).not.toHaveBeenCalled();
  });

  it("recovers an active PENDING_READY match with check-in countdown and Enter Arena link", async () => {
    const activeMatch = buildSampleMatch({
      readyDeadlineIso: new Date(Date.now() + 42_000).toISOString(),
      status: "PENDING_READY",
    });
    vi.mocked(fetchMatchByIdClient).mockResolvedValue(activeMatch);

    renderWithIntl(<ChallengeLobbyView activeMatch={activeMatch} currentUserId="user-me" />);

    const enterLink = await screen.findByTestId("enter-arena-link");
    expect(enterLink).toBeInTheDocument();
    expect(enterLink).toHaveAttribute("href", "/challenge/match-alpha-99");
    expect(screen.getByText("Opponent Matched")).toBeInTheDocument();
  });

  it("lets the player leave a matched duel only after confirming", async () => {
    const activeMatch = buildSampleMatch({ status: "PENDING_READY" });
    vi.mocked(fetchMatchByIdClient).mockResolvedValueOnce(activeMatch);
    renderWithIntl(<ChallengeLobbyView activeMatch={activeMatch} currentUserId="user-me" />);

    fireEvent.click(await screen.findByRole("button", { name: "Leave match" }));
    expect(leaveMatchClient).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, leave" }));

    await waitFor(() => expect(leaveMatchClient).toHaveBeenCalledWith("match-alpha-99"));
    expect(await screen.findByTestId("find-match-button")).toBeInTheDocument();
  });

  it("tells the player their opponent left without waiting for the timer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const activeMatch = buildSampleMatch({ status: "PENDING_READY" });
    vi.mocked(fetchMatchByIdClient)
      .mockResolvedValueOnce(activeMatch)
      .mockResolvedValue({ ...activeMatch, status: "CANCELLED" });
    renderWithIntl(<ChallengeLobbyView activeMatch={activeMatch} currentUserId="user-me" />);

    await screen.findByTestId("enter-arena-link");
    await act(() => vi.advanceTimersByTimeAsync(3_100));

    expect(screen.getByRole("heading", { name: "Opponent Left" })).toBeInTheDocument();
    expect(screen.getByText(/nobody wins or loses/i)).toBeInTheDocument();
    expect(screen.queryByTestId("enter-arena-link")).toBeNull();
  });

  it.each(["CANCELLED", "COMPLETED", "FORFEITED"] as const)(
    "shows Find Match without reviving the old countdown when the match is %s",
    async (status) => {
      const activeMatch = buildSampleMatch({ status: "PENDING_READY" });
      const record = Promise.withResolvers<SoloMatchSummary>();
      vi.mocked(fetchMatchByIdClient).mockReturnValueOnce(record.promise);
      vi.mocked(fetchActiveMatchClient).mockResolvedValue(activeMatch);
      renderWithIntl(<ChallengeLobbyView activeMatch={activeMatch} currentUserId="user-me" />);

      expect(
        screen.getByRole("status", { name: "Checking your previous match…" }),
      ).toBeInTheDocument();
      expect(screen.queryByTestId("checkin-countdown")).not.toBeInTheDocument();

      await act(async () => record.resolve({ ...activeMatch, status }));
      expect(screen.getByTestId("find-match-button")).toBeEnabled();
      expect(screen.queryByTestId("enter-arena-link")).not.toBeInTheDocument();
    },
  );

  it("refreshes a verified match in place when the player returns to the tab", async () => {
    const activeMatch = buildSampleMatch({ status: "PENDING_READY" });
    vi.mocked(fetchMatchByIdClient).mockResolvedValueOnce(activeMatch);
    renderWithIntl(<ChallengeLobbyView activeMatch={activeMatch} currentUserId="user-me" />);
    await screen.findByTestId("enter-arena-link");

    const recheck = Promise.withResolvers<SoloMatchSummary>();
    vi.mocked(fetchMatchByIdClient).mockReturnValueOnce(recheck.promise);
    act(() => document.dispatchEvent(new Event("visibilitychange")));

    expect(screen.getByTestId("enter-arena-link")).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Checking your previous match…" })).toBeNull();
    await act(async () => recheck.resolve(activeMatch));
  });

  it("labels an unfinished match in history as in progress", () => {
    const match = buildSampleMatch({
      participants: buildSampleMatch().participants.map((player) => ({
        ...player,
        isCompleted: player.userId === "user-rival",
        result: "PENDING" as const,
      })),
      status: "IN_PROGRESS",
      winnerId: "",
    });
    renderWithIntl(<ChallengeHistoryList currentUserId="user-me" matches={[match]} />);

    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.queryByText("Completed")).toBeNull();
    expect(screen.getByText("Playing…")).toBeInTheDocument();
    expect(screen.getByText("Opp: 37 reps")).toBeInTheDocument();
  });

  it("offers a retry when the previous match could not be verified", async () => {
    const activeMatch = buildSampleMatch({ status: "PENDING_READY" });
    vi.mocked(fetchMatchByIdClient)
      .mockRejectedValueOnce(new Error("Connection lost"))
      .mockResolvedValueOnce({ ...activeMatch, status: "CANCELLED" });
    renderWithIntl(<ChallengeLobbyView activeMatch={activeMatch} currentUserId="user-me" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn’t check your previous match.",
    );
    expect(screen.queryByTestId("checkin-countdown")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("find-match-button")).toBeEnabled();
  });

  it("does not restore a cancelled match when Find Match reports a stale active match", async () => {
    const oldMatch = buildSampleMatch({ status: "PENDING_READY" });
    vi.mocked(fetchMatchByIdClient).mockResolvedValue({ ...oldMatch, status: "CANCELLED" });
    vi.mocked(fetchActiveMatchClient).mockResolvedValue(oldMatch);
    vi.mocked(checkDuelCamera).mockResolvedValueOnce({ ready: true });
    vi.mocked(streamJoinQueue).mockRejectedValueOnce(
      new ConnectError("An active match already exists", Code.FailedPrecondition),
    );
    renderWithIntl(<ChallengeLobbyView activeMatch={oldMatch} currentUserId="user-me" />);

    const findMatch = await screen.findByTestId("find-match-button");
    await act(async () => {
      fireEvent.click(findMatch);
    });

    expect(screen.queryByTestId("enter-arena-link")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Matchmaking Interrupted" })).toBeInTheDocument();
  });

  it("uses the current match record when Find Match encounters an existing duel", async () => {
    const candidate = buildSampleMatch({ status: "PENDING_READY" });
    vi.mocked(fetchActiveMatchClient).mockResolvedValueOnce(null).mockResolvedValue(candidate);
    vi.mocked(fetchMatchByIdClient).mockResolvedValue({ ...candidate, status: "IN_PROGRESS" });
    vi.mocked(checkDuelCamera).mockResolvedValueOnce({ ready: true });
    vi.mocked(streamJoinQueue).mockRejectedValueOnce(
      new ConnectError("An active match already exists", Code.FailedPrecondition),
    );
    renderWithIntl(<ChallengeLobbyView activeMatch={null} currentUserId="user-me" />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("find-match-button"));
    });

    expect(screen.getByRole("link", { name: "View result" })).toBeInTheDocument();
    expect(screen.queryByTestId("checkin-countdown")).not.toBeInTheDocument();
  });

  it("switches an active duel to View result when only the current player has submitted", async () => {
    const activeMatch = buildSampleMatch({
      participants: buildSampleMatch().participants.map((player) => ({
        ...player,
        isCompleted: false,
      })),
      status: "PENDING_READY",
    });
    vi.mocked(fetchMatchByIdClient).mockResolvedValue({
      ...activeMatch,
      status: "IN_PROGRESS",
      participants: activeMatch.participants.map((player) => ({
        ...player,
        isCompleted: player.userId === "user-me",
      })),
    });
    renderWithIntl(<ChallengeLobbyView activeMatch={activeMatch} currentUserId="user-me" />);

    expect(await screen.findByRole("link", { name: "View result" })).toHaveAttribute(
      "href",
      "/challenge/match-alpha-99/result",
    );
    expect(screen.queryByTestId("checkin-countdown")).not.toBeInTheDocument();
    expect(screen.getByText("Score Submitted")).toBeInTheDocument();
    expect(screen.getByText("Waiting for Opponent")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Resume Live Duel" })).not.toBeInTheDocument();
  });

  it("shows only submitted scores, including zero, while waiting for the opponent", () => {
    const match = buildSampleMatch({
      status: "IN_PROGRESS",
      participants: buildSampleMatch()
        .participants.map((player) => ({
          ...player,
          isCompleted: player.userId === "user-me",
          scoreValue: player.userId === "user-me" ? 0 : 37,
        }))
        .reverse(),
    });
    renderWithIntl(<ChallengeResultView currentUserId="user-me" match={match} />);
    expect(screen.getByRole("heading", { name: "Waiting for Opponent" })).toBeInTheDocument();
    expect(screen.getByText(/update automatically/)).toBeInTheDocument();
    expect(screen.getByTestId("result-my-score")).toHaveTextContent("0 reps");
    expect(screen.getByText("95%")).toBeInTheDocument();
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.queryByTestId("result-opponent-score")).not.toBeInTheDocument();
    expect(screen.queryByText("89%")).not.toBeInTheDocument();
    expect(screen.queryByText("Match time")).not.toBeInTheDocument();
    expect(screen.queryByText("Victory!")).not.toBeInTheDocument();
    expect(screen.queryByText("Share result")).not.toBeInTheDocument();
    expect(screen.queryByText("Play again")).not.toBeInTheDocument();
  });

  it("does not infer a submitted score from an active match without confirmation", () => {
    const match = buildSampleMatch({
      status: "IN_PROGRESS",
      participants: buildSampleMatch().participants.map((player) => ({
        ...player,
        isCompleted: false,
      })),
    });
    renderWithIntl(<ChallengeResultView currentUserId="user-me" match={match} />);
    expect(screen.getByRole("heading", { name: "Result pending" })).toBeInTheDocument();
    expect(screen.queryByText("Score Submitted")).not.toBeInTheDocument();
    expect(screen.queryByTestId("result-my-score")).not.toBeInTheDocument();
    expect(screen.queryByTestId("result-opponent-score")).not.toBeInTheDocument();
  });

  it("retries a temporary failure but stops refreshing a missing record", () => {
    vi.useFakeTimers();
    refresh.mockClear();
    const { rerender } = renderWithIntl(
      <ChallengeResultView currentUserId="user-me" match={null} loadError="temporary" />,
    );
    expect(screen.getByText(/try again automatically/)).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3000));
    expect(refresh).toHaveBeenCalledTimes(1);
    rerender(<ChallengeResultView currentUserId="user-me" match={null} />);
    expect(screen.getByText("Match record unavailable")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3000));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("refreshes a pending result until the completed match replaces it", () => {
    vi.useFakeTimers();
    refresh.mockClear();
    const { rerender } = renderWithIntl(
      <ChallengeResultView
        currentUserId="user-me"
        match={buildSampleMatch({ status: "IN_PROGRESS" })}
      />,
    );

    expect(screen.getByRole("heading", { name: "Finalizing Result" })).toBeInTheDocument();
    expect(screen.getByTestId("result-my-score")).toHaveTextContent("44 reps");
    expect(screen.getByTestId("result-opponent-score")).toHaveTextContent("37 reps");
    expect(screen.queryByText("Share result")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Solo Challenge" })).toHaveAttribute(
      "href",
      "/challenge",
    );
    expect(screen.queryByRole("link", { name: "Return to arena" })).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3000));
    expect(refresh).toHaveBeenCalledTimes(1);

    rerender(<ChallengeResultView currentUserId="user-me" match={buildSampleMatch()} />);
    act(() => vi.advanceTimersByTime(3000));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("heading", { name: "Victory!" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share result" })).toBeInTheDocument();
  });

  it("renders ChallengeResultView with Victory badge, scores, and form percentages", () => {
    const completedMatch = buildSampleMatch();

    renderWithIntl(<ChallengeResultView currentUserId="user-me" match={completedMatch} />);

    expect(screen.getByTestId("match-outcome-badge")).toHaveTextContent("Victory");
    expect(screen.getByTestId("result-my-score")).toHaveTextContent("44 reps");
    expect(screen.getByTestId("result-opponent-score")).toHaveTextContent("37 reps");
    expect(screen.getByText("95%")).toBeInTheDocument();
    expect(screen.getByText("89%")).toBeInTheDocument();
    expect(screen.getByTestId("play-again-link")).toHaveAttribute("href", "/challenge");
  });

  it("shows recorded match time and each athlete's score once", () => {
    expect.hasAssertions();
    renderWithIntl(<ChallengeResultView currentUserId="user-me" match={buildSampleMatch()} />);

    expect(screen.getByRole("region", { name: "Match summary" })).toHaveTextContent("5m 00s");
    expect(screen.getAllByText("44 reps")).toHaveLength(1);
    expect(screen.getAllByText("37 reps")).toHaveLength(1);
  });

  it("lets the player edit and publish a result from the result page", async () => {
    vi.mocked(createPostAction).mockResolvedValue({
      item: { id: "shared-result" } as NonNullable<
        Awaited<ReturnType<typeof createPostAction>>["item"]
      >,
      success: true,
    });
    renderWithIntl(<ChallengeResultView currentUserId="user-me" match={buildSampleMatch()} />);

    fireEvent.click(screen.getByRole("button", { name: "Share result" }));
    const composer = screen.getByRole("dialog", { name: "Create Post" });
    const caption = within(composer).getByRole("textbox");
    expect(caption).toHaveValue(
      "Push-up · FITAI Solo Challenge\nVictory!\nMy score: 44 reps\nOpponent’s score: 37 reps",
    );
    expect(createPostAction).not.toHaveBeenCalled();
    fireEvent.change(caption, { target: { value: "New personal best!" } });
    fireEvent.click(within(composer).getByRole("button", { name: "Post" }));

    expect(createPostAction).toHaveBeenCalledWith({
      caption: "New personal best!",
      mediaUrls: [],
      visibility: "PUBLIC",
    });
    expect(await screen.findByRole("link", { name: "View shared post" })).toHaveAttribute(
      "href",
      "/community/posts/shared-result",
    );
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
    renderWithIntl(<ChallengeResultView currentUserId="user-me" match={match} />);

    expect(screen.getByText(/Hold challenge/)).toBeInTheDocument();
    expect(screen.getByTestId("result-my-score")).toHaveTextContent("1m 17s");
    expect(screen.queryByText("Match time")).not.toBeInTheDocument();
    expect(screen.queryByText(/Form/u)).not.toBeInTheDocument();
  });

  it("shows cancellation without fabricated scores and offers a rematch", () => {
    expect.hasAssertions();
    const match = buildSampleMatch({ status: "CANCELLED" });
    renderWithIntl(<ChallengeResultView currentUserId="user-me" match={match} />);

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
    const { container, rerender } = renderWithIntl(
      <ChallengeResultView currentUserId="user-me" match={match} />,
    );

    expect(container.querySelector('img[src$="/victory-sprites.webp"]')).toHaveAttribute("alt", "");

    rerender(<ChallengeResultView currentUserId="user-rival" match={match} />);
    expect(container.querySelector('img[src$="/victory-sprites.webp"]')).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Defeat" })).toBeInTheDocument();
    const mascot = container.querySelector('img[src$="/duel.webp"]');
    expect(mascot).toHaveAttribute("draggable", "false");
    expect(mascot).toHaveClass("pointer-events-none", "select-none");
  });
});
