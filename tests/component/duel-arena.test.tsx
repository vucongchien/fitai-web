import { act, fireEvent, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { useSoloDuel } from "@/features/solo-match/model/use-solo-duel";
import { DuelArenaView } from "@/features/solo-match/ui/duel-arena-view";

import { renderWithIntl } from "../support/intl";

const pushMock = vi.fn();

vi.mock<typeof import("next/navigation")>(import("next/navigation"), () => ({
  useRouter: () => ({
    push: pushMock,
    replace: pushMock,
  }),
}));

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

vi.mock("@/features/social/server/social-actions", () => ({
  createImageUploadAction: vi.fn(),
  createPostAction: vi.fn(),
}));

vi.mock<typeof import("@/features/solo-match/model/use-solo-duel")>(
  import("@/features/solo-match/model/use-solo-duel"),
  () => ({
    useSoloDuel: vi.fn(),
  }),
);

function buildLiveMatch(): SoloMatchSummary {
  return {
    ceilingSeconds: 300,
    challengeType: "REPS",
    endedAtIso: null,
    exerciseId: "ex-squat",
    exerciseName: "Bodyweight Squat",
    isDraw: false,
    matchId: "match-live-777",
    participants: [
      {
        avatarUrl: "",
        displayName: "Minjun",
        isCompleted: false,
        result: "PENDING",
        scoreValue: 18,
        userId: "user-me",
        xp: 1250,
      },
      {
        avatarUrl: "",
        displayName: "Seojun",
        isCompleted: false,
        result: "PENDING",
        scoreValue: 15,
        userId: "user-rival",
        xp: 980,
      },
    ],
    readyDeadlineIso: null,
    startedAtIso: "2026-11-07T12:00:00.000Z",
    status: "IN_PROGRESS",
    timeoutAtIso: "2026-11-07T12:05:00.000Z",
    winnerId: "",
  };
}

describe(DuelArenaView, () => {
  it("renders live scores and submits in one click", () => {
    const submitScoreMock = vi.fn().mockResolvedValue(undefined);
    const forfeitMatchMock = vi.fn().mockResolvedValue(undefined);

    vi.mocked(useSoloDuel).mockReturnValue({
      camera: {
        clearCustomVideo: vi.fn(),
        customVideoSrc: null,
        facingMode: "user",
        flip: vi.fn(),
        isCustomVideo: false,
        loadVideoFile: vi.fn(),
        start: vi.fn(),
        state: "ready",
        stop: vi.fn(),
        videoRef: { current: null },
      },
      forfeitMatch: forfeitMatchMock,
      liveState: {
        connectionPhase: "connected",
        currentAngle: 92,
        detectedErrors: [],
        isSettling: false,
        lastCoachCue: "Solid squat depth!",
        matchEnded: false,
        myFormScore: 96,
        myStatus: "ACTIVE",
        myValue: 18,
        opponentFormScore: 91,
        opponentStatus: "ACTIVE",
        opponentValue: 15,
        personDetected: true,
        reconnectAttempt: 0,
        remainingCeilingSeconds: 215,
        repPhase: "active",
      },
      pose: null,
      submitScore: submitScoreMock,
    });

    renderWithIntl(
      <DuelArenaView
        currentUserId="user-me"
        match={buildLiveMatch()}
        onnxPoseUrl="/models/yolo11n-pose.onnx"
        recommendedCameraAngle="side"
      />,
    );

    const hud = screen.getByTestId("duel-versus-hud");
    expect(hud).toHaveClass("w-full");
    expect(hud).not.toHaveClass("max-w-[640px]");
    expect(within(hud).queryByText("18 reps")).not.toBeInTheDocument();
    expect(within(hud).queryByText("15 reps")).not.toBeInTheDocument();
    expect(within(hud).getByText("VS")).toBeInTheDocument();
    expect(within(hud).getByTestId("duel-my-xp")).toHaveTextContent("1,250");
    expect(within(hud).getByTestId("duel-opponent-xp")).toHaveTextContent("980");
    expect(within(hud).queryByText(/Lv\./i)).not.toBeInTheDocument();
    expect(screen.getByTestId("duel-lead-badge")).toHaveTextContent("+3");
    const tugBar = screen.getByTestId("duel-tug-of-war-bar");
    expect(tugBar).toHaveAttribute("data-my-share", "69");
    expect(within(tugBar).getByTestId("duel-my-score")).toHaveTextContent("18");
    expect(within(tugBar).getByTestId("duel-opponent-score")).toHaveTextContent("15");
    const repGauge = screen.getByTestId("duel-rep-gauge");
    expect(repGauge).toBeInTheDocument();
    expect(within(repGauge).queryByText(/%|REP|FORM/i)).not.toBeInTheDocument();
    const repThreshold = screen.getByTestId("duel-rep-threshold");
    expect(repThreshold).toHaveAttribute("data-threshold", "85");
    expect(repThreshold).toHaveStyle({ bottom: "85%" });
    expect(repThreshold).toHaveTextContent("");
    expect(screen.getByTestId("duel-particle-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("duel-ceiling-timer")).toHaveTextContent("03:35");
    expect(screen.queryByText("Solid squat depth!")).not.toBeInTheDocument();

    // Verify raw debug information is not exposed in standard user-facing mode
    expect(screen.queryByText(/match-live-777/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/#match/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Angle:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Attempt/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Upload video/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Submit Score" }));
    expect(submitScoreMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders Spectating Mode when player has submitted their score and is waiting for rival", () => {
    vi.mocked(useSoloDuel).mockReturnValue({
      camera: {
        clearCustomVideo: vi.fn(),
        customVideoSrc: null,
        facingMode: "user",
        flip: vi.fn(),
        isCustomVideo: false,
        loadVideoFile: vi.fn(),
        start: vi.fn(),
        state: "idle",
        stop: vi.fn(),
        videoRef: { current: null },
      },
      forfeitMatch: vi.fn(),
      liveState: {
        connectionPhase: "connected",
        currentAngle: 0,
        detectedErrors: [],
        isSettling: false,
        lastCoachCue: "",
        matchEnded: false,
        myFormScore: 97,
        myStatus: "SPECTATING",
        myValue: 30,
        opponentFormScore: 88,
        opponentStatus: "ACTIVE",
        opponentValue: 26,
        personDetected: false,
        reconnectAttempt: 0,
        remainingCeilingSeconds: 120,
        repPhase: "idle",
      },
      pose: null,
      submitScore: vi.fn(),
    });

    renderWithIntl(
      <DuelArenaView
        currentUserId="user-me"
        match={buildLiveMatch()}
        onnxPoseUrl="/models/yolo11n-pose.onnx"
        recommendedCameraAngle="side"
      />,
    );

    expect(screen.getByTestId("duel-summary")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Score submitted" })).toBeInTheDocument();
    expect(screen.getByTestId("result-my-score")).toHaveTextContent("30 reps");
    expect(screen.getByText("Waiting for your opponent to finish…")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Solo Challenge" })).toHaveAttribute(
      "href",
      "/challenge",
    );
    expect(screen.queryByRole("link", { name: "View Match Report" })).not.toBeInTheDocument();
  });

  it("updates the same score panel from submission to the recorded result", () => {
    const liveMatch = buildLiveMatch();
    const duel: ReturnType<typeof useSoloDuel> = {
      camera: {
        clearCustomVideo: vi.fn(),
        customVideoSrc: null,
        facingMode: "user",
        flip: vi.fn(),
        isCustomVideo: false,
        loadVideoFile: vi.fn(),
        start: vi.fn(),
        state: "idle",
        stop: vi.fn(),
        videoRef: { current: null },
      },
      checkInExpired: false,
      checkInSeconds: 0,
      forfeitMatch: vi.fn(),
      leaveMatch: vi.fn(),
      liveState: {
        connectionPhase: "connected",
        currentAngle: 0,
        detectedErrors: [],
        hasStarted: true,
        isSettling: false,
        lastCoachCue: "",
        matchEnded: false,
        myFormScore: 95,
        myStatus: "SPECTATING",
        myValue: 6,
        opponentFormScore: 90,
        opponentStatus: "ACTIVE",
        opponentValue: 5,
        personDetected: false,
        reconnectAttempt: 0,
        remainingCeilingSeconds: 0,
        repPhase: "idle",
      },
      opponentLeft: false,
      pose: null,
      recordedResult: null,
      retryCamera: vi.fn(),
      submitScore: vi.fn(),
    };
    const arena = () => (
      <DuelArenaView currentUserId="user-me" match={liveMatch} recommendedCameraAngle="side" />
    );
    pushMock.mockClear();
    vi.mocked(useSoloDuel).mockReturnValue(duel);
    const { rerender } = renderWithIntl(arena());
    const panel = screen.getByTestId("duel-summary");
    const playerScore = within(panel).getByTestId("result-my-score");
    expect(within(panel).getByRole("heading", { name: "Score submitted" })).toBeInTheDocument();
    expect(playerScore).toHaveTextContent("6 reps");

    vi.mocked(useSoloDuel).mockReturnValue({
      ...duel,
      liveState: { ...duel.liveState, isSettling: true, opponentStatus: "COMPLETED" },
    });
    rerender(arena());
    expect(within(panel).getByRole("heading", { name: "Finalizing result" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    vi.mocked(useSoloDuel).mockReturnValue({
      ...duel,
      liveState: { ...duel.liveState, matchEnded: true },
      recordedResult: {
        ...liveMatch,
        endedAtIso: "2026-11-07T12:00:19.000Z",
        status: "COMPLETED",
        winnerId: "user-me",
      },
    });
    rerender(arena());
    expect(screen.getByTestId("duel-summary")).toBe(panel);
    expect(within(panel).getByRole("heading", { name: "Victory!" })).toBeInTheDocument();
    expect(playerScore).toHaveTextContent("18 reps");
    expect(within(panel).getByText("19s")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Share result" })).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Play again" })).toHaveAttribute(
      "href",
      "/challenge",
    );
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("renders combo streak badge and milestone celebration banner when comboStreak >= 3", () => {
    vi.useFakeTimers();
    try {
      vi.mocked(useSoloDuel).mockReturnValue({
        camera: {
          clearCustomVideo: vi.fn(),
          customVideoSrc: null,
          facingMode: "user",
          flip: vi.fn(),
          isCustomVideo: false,
          loadVideoFile: vi.fn(),
          start: vi.fn(),
          state: "ready",
          stop: vi.fn(),
          videoRef: { current: null },
        },
        forfeitMatch: vi.fn(),
        liveState: {
          comboStreak: 5,
          connectionPhase: "connected",
          currentAngle: 95,
          detectedErrors: [],
          isSettling: false,
          lastCoachCue: "",
          lastMilestone: 5,
          lastRepConfirmedAtMs: 1_700_000_005_000,
          matchEnded: false,
          myFormScore: 98,
          myStatus: "ACTIVE",
          myValue: 5,
          opponentFormScore: 89,
          opponentStatus: "ACTIVE",
          opponentValue: 4,
          personDetected: true,
          reconnectAttempt: 0,
          remainingCeilingSeconds: 240,
          repPhase: "active",
        },
        pose: null,
        submitScore: vi.fn(),
      });

      renderWithIntl(
        <DuelArenaView
          currentUserId="user-me"
          match={buildLiveMatch()}
          onnxPoseUrl="/models/yolo11n-pose.onnx"
          recommendedCameraAngle="side"
        />,
      );

      expect(screen.getByTestId("duel-combo-badge")).toHaveTextContent("5x COMBO");
      act(() => {
        vi.advanceTimersByTime(10);
      });
      expect(screen.getByTestId("duel-combo-milestone-banner")).toHaveTextContent("5x ON FIRE!");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the tug-of-war divider mounted across score updates and shows FORM gauge for DURATION", () => {
    const baseState = {
      connectionPhase: "connected" as const,
      currentAngle: 0,
      detectedErrors: [],
      isSettling: false,
      lastCoachCue: "",
      matchEnded: false,
      myFormScore: 88,
      myStatus: "ACTIVE" as const,
      myValue: 10,
      opponentFormScore: 85,
      opponentStatus: "ACTIVE" as const,
      opponentValue: 10,
      personDetected: true,
      reconnectAttempt: 0,
      remainingCeilingSeconds: 180,
      repPhase: "active",
    };

    const durationMatch: SoloMatchSummary = {
      ...buildLiveMatch(),
      challengeType: "DURATION",
      exerciseId: "plank",
      exerciseName: "Forearm Plank",
    };

    vi.mocked(useSoloDuel).mockReturnValue({
      camera: {
        clearCustomVideo: vi.fn(),
        customVideoSrc: null,
        facingMode: "user",
        flip: vi.fn(),
        isCustomVideo: false,
        loadVideoFile: vi.fn(),
        start: vi.fn(),
        state: "ready",
        stop: vi.fn(),
        videoRef: { current: null },
      },
      forfeitMatch: vi.fn(),
      liveState: baseState,
      pose: null,
      submitScore: vi.fn(),
    });

    const { rerender } = renderWithIntl(
      <DuelArenaView
        currentUserId="user-me"
        match={durationMatch}
        onnxPoseUrl="/models/yolo11n-pose.onnx"
        recommendedCameraAngle="side"
      />,
    );

    const dividerBefore = screen.getByTestId("duel-tug-of-war-divider");
    expect(dividerBefore).toHaveStyle({ left: "50%" });
    const repGauge = screen.getByTestId("duel-rep-gauge");
    expect(repGauge).toHaveAttribute("data-percent", "88");
    expect(repGauge).toHaveAttribute("aria-label", "FORM progress 88%");
    expect(within(repGauge).queryByText(/%|REP|FORM/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId("duel-rep-threshold")).not.toBeInTheDocument();

    vi.mocked(useSoloDuel).mockReturnValue({
      camera: {
        clearCustomVideo: vi.fn(),
        customVideoSrc: null,
        facingMode: "user",
        flip: vi.fn(),
        isCustomVideo: false,
        loadVideoFile: vi.fn(),
        start: vi.fn(),
        state: "ready",
        stop: vi.fn(),
        videoRef: { current: null },
      },
      forfeitMatch: vi.fn(),
      liveState: { ...baseState, myValue: 15, opponentValue: 10 },
      pose: null,
      submitScore: vi.fn(),
    });

    rerender(
      <DuelArenaView
        currentUserId="user-me"
        match={durationMatch}
        onnxPoseUrl="/models/yolo11n-pose.onnx"
        recommendedCameraAngle="side"
      />,
    );

    const dividerAfter = screen.getByTestId("duel-tug-of-war-divider");
    expect(dividerAfter).toBe(dividerBefore);
    expect(dividerAfter).toHaveStyle({ left: "82%" });
  });

  it("renders in-bar scores at 12% minimum clamp width and highlights 85% rep threshold", () => {
    vi.mocked(useSoloDuel).mockReturnValue({
      camera: {
        clearCustomVideo: vi.fn(),
        customVideoSrc: null,
        facingMode: "user",
        flip: vi.fn(),
        isCustomVideo: false,
        loadVideoFile: vi.fn(),
        start: vi.fn(),
        state: "ready",
        stop: vi.fn(),
        videoRef: { current: null },
      },
      forfeitMatch: vi.fn(),
      liveState: {
        connectionPhase: "connected",
        currentAngle: 95,
        detectedErrors: [],
        isSettling: false,
        lastCoachCue: "Keep going!",
        matchEnded: false,
        myFormScore: 95,
        myStatus: "ACTIVE",
        myValue: 100,
        opponentFormScore: 90,
        opponentStatus: "ACTIVE",
        opponentValue: 1000,
        personDetected: true,
        reconnectAttempt: 0,
        remainingCeilingSeconds: 180,
        repPhase: "active",
      },
      pose: null,
      submitScore: vi.fn(),
    });

    renderWithIntl(
      <DuelArenaView
        currentUserId="user-me"
        match={buildLiveMatch()}
        onnxPoseUrl="/models/yolo11n-pose.onnx"
        recommendedCameraAngle="side"
      />,
    );

    const tugBar = screen.getByTestId("duel-tug-of-war-bar");
    expect(tugBar).toHaveAttribute("data-my-share", "12");
    expect(tugBar).toHaveAttribute("data-opponent-share", "88");
    expect(within(tugBar).getByTestId("duel-my-score")).toHaveTextContent("100");
    expect(within(tugBar).getByTestId("duel-opponent-score")).toHaveTextContent("1000");
    expect(screen.getByTestId("duel-rep-threshold")).toHaveAttribute("data-threshold", "85");
    expect(screen.queryByText("Keep going!")).not.toBeInTheDocument();
  });

  it("renders advantage glow on leading side and pushback shade on trailing side", () => {
    const baseState = {
      connectionPhase: "connected" as const,
      currentAngle: 95,
      detectedErrors: [],
      isSettling: false,
      lastCoachCue: "",
      matchEnded: false,
      myFormScore: 95,
      myStatus: "ACTIVE" as const,
      myValue: 18,
      opponentFormScore: 90,
      opponentStatus: "ACTIVE" as const,
      opponentValue: 14,
      personDetected: true,
      reconnectAttempt: 0,
      remainingCeilingSeconds: 180,
      repPhase: "active",
    };

    const cameraMock = {
      clearCustomVideo: vi.fn(),
      customVideoSrc: null,
      facingMode: "user" as const,
      flip: vi.fn(),
      isCustomVideo: false,
      loadVideoFile: vi.fn(),
      start: vi.fn(),
      state: "ready" as const,
      stop: vi.fn(),
      videoRef: { current: null },
    };

    vi.mocked(useSoloDuel).mockReturnValue({
      camera: cameraMock,
      forfeitMatch: vi.fn(),
      liveState: baseState,
      pose: null,
      submitScore: vi.fn(),
    });

    const { rerender } = renderWithIntl(
      <DuelArenaView
        currentUserId="user-me"
        match={buildLiveMatch()}
        onnxPoseUrl="/models/yolo11n-pose.onnx"
        recommendedCameraAngle="side"
      />,
    );

    expect(screen.getByTestId("duel-my-bar")).toHaveAttribute("data-state", "leading");
    expect(screen.getByTestId("duel-my-bar")).toHaveClass("brightness-110", "saturate-125");
    expect(screen.queryByTestId("duel-my-pushback-shade")).not.toBeInTheDocument();

    expect(screen.getByTestId("duel-opponent-bar")).toHaveAttribute("data-state", "trailing");
    expect(screen.getByTestId("duel-opponent-bar")).toHaveClass("brightness-75", "saturate-75");
    expect(screen.getByTestId("duel-opponent-pushback-shade")).toBeInTheDocument();

    vi.mocked(useSoloDuel).mockReturnValue({
      camera: cameraMock,
      forfeitMatch: vi.fn(),
      liveState: { ...baseState, myValue: 18, opponentValue: 22 },
      pose: null,
      submitScore: vi.fn(),
    });

    rerender(
      <DuelArenaView
        currentUserId="user-me"
        match={buildLiveMatch()}
        onnxPoseUrl="/models/yolo11n-pose.onnx"
        recommendedCameraAngle="side"
      />,
    );

    expect(screen.getByTestId("duel-my-bar")).toHaveAttribute("data-state", "trailing");
    expect(screen.getByTestId("duel-my-bar")).toHaveClass("brightness-75", "saturate-75");
    expect(screen.getByTestId("duel-my-pushback-shade")).toBeInTheDocument();

    expect(screen.getByTestId("duel-opponent-bar")).toHaveAttribute("data-state", "leading");
    expect(screen.getByTestId("duel-opponent-bar")).toHaveClass("brightness-110", "saturate-125");
    expect(screen.queryByTestId("duel-opponent-pushback-shade")).not.toBeInTheDocument();
  });

  it("lights up both sides when tied and actively increasing, then returns to baseline when idle", () => {
    vi.useFakeTimers();
    try {
      const baseState = {
        connectionPhase: "connected" as const,
        currentAngle: 95,
        detectedErrors: [],
        isSettling: false,
        lastCoachCue: "",
        matchEnded: false,
        myFormScore: 95,
        myStatus: "ACTIVE" as const,
        myValue: 0,
        opponentFormScore: 90,
        opponentStatus: "ACTIVE" as const,
        opponentValue: 0,
        personDetected: true,
        reconnectAttempt: 0,
        remainingCeilingSeconds: 180,
        repPhase: "active",
      };

      const cameraMock = {
        clearCustomVideo: vi.fn(),
        customVideoSrc: null,
        facingMode: "user" as const,
        flip: vi.fn(),
        isCustomVideo: false,
        loadVideoFile: vi.fn(),
        start: vi.fn(),
        state: "ready" as const,
        stop: vi.fn(),
        videoRef: { current: null },
      };

      vi.mocked(useSoloDuel).mockReturnValue({
        camera: cameraMock,
        forfeitMatch: vi.fn(),
        liveState: baseState,
        pose: null,
        submitScore: vi.fn(),
      });

      const { rerender } = renderWithIntl(
        <DuelArenaView
          currentUserId="user-me"
          match={buildLiveMatch()}
          onnxPoseUrl="/models/yolo11n-pose.onnx"
          recommendedCameraAngle="side"
        />,
      );

      // 0 - 0 initial idle tie -> baseline colors
      expect(screen.getByTestId("duel-tug-of-war-bar")).toHaveAttribute("data-tie-active", "false");
      expect(screen.getByTestId("duel-my-bar")).toHaveAttribute("data-state", "tie-idle");
      expect(screen.getByTestId("duel-opponent-bar")).toHaveAttribute("data-state", "tie-idle");
      expect(screen.getByTestId("duel-my-bar")).not.toHaveClass("brightness-110");
      expect(screen.getByTestId("duel-opponent-bar")).not.toHaveClass("brightness-110");

      // Both scores increase to 1 - 1 -> tied AND actively increasing
      vi.mocked(useSoloDuel).mockReturnValue({
        camera: cameraMock,
        forfeitMatch: vi.fn(),
        liveState: { ...baseState, myValue: 1, opponentValue: 1 },
        pose: null,
        submitScore: vi.fn(),
      });

      rerender(
        <DuelArenaView
          currentUserId="user-me"
          match={buildLiveMatch()}
          onnxPoseUrl="/models/yolo11n-pose.onnx"
          recommendedCameraAngle="side"
        />,
      );

      expect(screen.getByTestId("duel-tug-of-war-bar")).toHaveAttribute("data-tie-active", "true");
      expect(screen.getByTestId("duel-my-bar")).toHaveAttribute("data-state", "tie-active");
      expect(screen.getByTestId("duel-opponent-bar")).toHaveAttribute("data-state", "tie-active");
      expect(screen.getByTestId("duel-my-bar")).toHaveClass("brightness-110", "saturate-125");
      expect(screen.getByTestId("duel-opponent-bar")).toHaveClass("brightness-110", "saturate-125");

      // Unrelated angle update within 1.2s window preserves tie-active state
      act(() => {
        vi.advanceTimersByTime(600);
      });
      vi.mocked(useSoloDuel).mockReturnValue({
        camera: cameraMock,
        forfeitMatch: vi.fn(),
        liveState: { ...baseState, currentAngle: 110, myValue: 1, opponentValue: 1 },
        pose: null,
        submitScore: vi.fn(),
      });
      rerender(
        <DuelArenaView
          currentUserId="user-me"
          match={buildLiveMatch()}
          onnxPoseUrl="/models/yolo11n-pose.onnx"
          recommendedCameraAngle="side"
        />,
      );
      expect(screen.getByTestId("duel-tug-of-war-bar")).toHaveAttribute("data-tie-active", "true");

      // After the 1.2s active window expires, both return to baseline tie-idle
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(screen.getByTestId("duel-tug-of-war-bar")).toHaveAttribute("data-tie-active", "false");
      expect(screen.getByTestId("duel-my-bar")).toHaveAttribute("data-state", "tie-idle");
      expect(screen.getByTestId("duel-opponent-bar")).toHaveAttribute("data-state", "tie-idle");
    } finally {
      vi.useRealTimers();
    }
  });

  it("expires tie-active pulse cleanly under React StrictMode and when rival catches up to tie", () => {
    vi.useFakeTimers();
    try {
      const baseState = {
        connectionPhase: "connected" as const,
        currentAngle: 95,
        detectedErrors: [],
        isSettling: false,
        lastCoachCue: "",
        matchEnded: false,
        myFormScore: 95,
        myStatus: "ACTIVE" as const,
        myValue: 2,
        opponentFormScore: 90,
        opponentStatus: "ACTIVE" as const,
        opponentValue: 1,
        personDetected: true,
        reconnectAttempt: 0,
        remainingCeilingSeconds: 180,
        repPhase: "active",
      };

      const cameraMock = {
        clearCustomVideo: vi.fn(),
        customVideoSrc: null,
        facingMode: "user" as const,
        flip: vi.fn(),
        isCustomVideo: false,
        loadVideoFile: vi.fn(),
        start: vi.fn(),
        state: "ready" as const,
        stop: vi.fn(),
        videoRef: { current: null },
      };

      vi.mocked(useSoloDuel).mockReturnValue({
        camera: cameraMock,
        forfeitMatch: vi.fn(),
        liveState: baseState,
        pose: null,
        submitScore: vi.fn(),
      });

      const { rerender } = renderWithIntl(
        <StrictMode>
          <DuelArenaView
            currentUserId="user-me"
            match={buildLiveMatch()}
            onnxPoseUrl="/models/yolo11n-pose.onnx"
            recommendedCameraAngle="side"
          />
        </StrictMode>,
      );

      expect(screen.getByTestId("duel-my-bar")).toHaveAttribute("data-state", "leading");

      // Opponent catches up 2 - 2 -> tie-active
      vi.mocked(useSoloDuel).mockReturnValue({
        camera: cameraMock,
        forfeitMatch: vi.fn(),
        liveState: { ...baseState, opponentValue: 2 },
        pose: null,
        submitScore: vi.fn(),
      });

      rerender(
        <StrictMode>
          <DuelArenaView
            currentUserId="user-me"
            match={buildLiveMatch()}
            onnxPoseUrl="/models/yolo11n-pose.onnx"
            recommendedCameraAngle="side"
          />
        </StrictMode>,
      );

      expect(screen.getByTestId("duel-tug-of-war-bar")).toHaveAttribute("data-tie-active", "true");
      expect(screen.getByTestId("duel-my-bar")).toHaveAttribute("data-state", "tie-active");
      expect(screen.getByTestId("duel-opponent-bar")).toHaveAttribute("data-state", "tie-active");

      act(() => {
        vi.advanceTimersByTime(1200);
      });

      expect(screen.getByTestId("duel-tug-of-war-bar")).toHaveAttribute("data-tie-active", "false");
      expect(screen.getByTestId("duel-my-bar")).toHaveAttribute("data-state", "tie-idle");
      expect(screen.getByTestId("duel-opponent-bar")).toHaveAttribute("data-state", "tie-idle");
    } finally {
      vi.useRealTimers();
    }
  });

  describe("connection notices", () => {
    function renderArena(
      hasStarted: boolean,
      connectionPhase: "connecting" | "reconnecting" | "error",
    ) {
      pushMock.mockClear();
      vi.mocked(useSoloDuel).mockReturnValue({
        camera: {
          clearCustomVideo: vi.fn(),
          customVideoSrc: null,
          facingMode: "user",
          flip: vi.fn(),
          isCustomVideo: false,
          loadVideoFile: vi.fn(),
          start: vi.fn(),
          state: "idle",
          stop: vi.fn(),
          videoRef: { current: null },
        },
        checkInExpired: false,
        checkInSeconds: 30,
        forfeitMatch: vi.fn(),
        liveState: {
          connectionPhase,
          currentAngle: 0,
          detectedErrors: [],
          hasStarted,
          isSettling: false,
          lastCoachCue: "",
          matchEnded: false,
          myFormScore: 0,
          myStatus: "ACTIVE",
          myValue: 4,
          opponentFormScore: 0,
          opponentStatus: "ACTIVE",
          opponentValue: 3,
          personDetected: true,
          reconnectAttempt: 1,
          remainingCeilingSeconds: 200,
          repPhase: "idle",
        },
        pose: null,
        retryCamera: vi.fn(),
        submitScore: vi.fn(),
      } as unknown as ReturnType<typeof useSoloDuel>);
      renderWithIntl(
        <DuelArenaView
          currentUserId="user-me"
          match={buildLiveMatch()}
          onnxPoseUrl="/models/yolo11n-pose.onnx"
          recommendedCameraAngle="side"
        />,
      );
    }

    it("keeps the scoreboard during a mid-match reconnect", () => {
      renderArena(true, "reconnecting");
      expect(screen.getByTestId("arena-reconnecting-badge")).toBeInTheDocument();
      expect(screen.queryByTestId("duel-check-in")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByRole("button", { name: "Confirm forfeit" })).toBeInTheDocument();
      expect(pushMock).not.toHaveBeenCalled();
    });

    it("shows the connection-lost notice mid-match", () => {
      renderArena(true, "error");
      expect(screen.getByTestId("duel-check-in")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByRole("button", { name: "Confirm forfeit" })).toBeInTheDocument();
      expect(pushMock).not.toHaveBeenCalled();
    });

    it("leaves freely while connecting before the start", () => {
      renderArena(false, "connecting");
      expect(screen.getByTestId("duel-check-in")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(pushMock).toHaveBeenCalledWith("/challenge");
    });
  });
});
