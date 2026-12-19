import { create } from "@bufbuild/protobuf";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchMatchByIdClient } from "@/features/solo-match/api/solo-match-client";
import type { SoloRefereeClientOptions } from "@/features/solo-match/domain/solo-referee-client";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { useSoloDuel } from "@/features/solo-match/model/use-solo-duel";
import {
  ParticipantStreamStatus,
  StreamSoloMatchTrackingResponseSchema,
} from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

const { abort, camera, close, connect, submit } = vi.hoisted(() => ({
  abort: vi.fn<(reason: string) => Promise<boolean>>(),
  camera: { start: vi.fn().mockResolvedValue(true), stop: vi.fn() },
  close: vi.fn(),
  connect: vi.fn<(options: SoloRefereeClientOptions) => Promise<void>>(),
  submit: vi.fn<() => Promise<boolean>>(),
}));

vi.mock("@/features/solo-match/domain/solo-referee-client", () => ({
  SoloRefereeClient: class {
    abort = abort;
    close = close;
    connect = connect;
    submit = submit;
    isConnected = false;
  },
}));
vi.mock("@/features/solo-match/api/solo-match-client", () => ({
  fetchMatchByIdClient: vi.fn(),
}));
vi.mock("@/features/workout/domain/motion-asset-loader", () => ({
  preloadMotionAssets: vi.fn().mockResolvedValue({}),
}));
vi.mock("@/features/workout/model/use-camera-stream", () => ({
  useCameraStream: () => camera,
}));
vi.mock("@/features/workout/model/inference-worker", () => ({
  createInferenceWorker: () => {
    throw new Error("No inference worker in this test");
  },
  supportsInferenceWorker: () => true,
}));

const MATCH: SoloMatchSummary = {
  challengeType: "DURATION",
  endedAtIso: null,
  exerciseId: "plank",
  exerciseName: "Plank",
  isDraw: false,
  matchId: "plank-match",
  participants: [],
  readyDeadlineIso: null,
  startedAtIso: "2026-12-01T00:00:00.000Z",
  status: "IN_PROGRESS",
  timeoutAtIso: null,
  winnerId: "",
};

function openDuel(match = MATCH) {
  return renderHook(() =>
    useSoloDuel({
      currentUserId: "me",
      match,
      recommendedCameraAngle: "side",
    }),
  );
}

describe("Solo duel submission", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(MATCH.startedAtIso!));
    abort.mockReset().mockResolvedValue(true);
    close.mockClear();
    camera.stop.mockClear();
    camera.start.mockClear();
    connect.mockClear().mockImplementation(async (options) => {
      options.onConnected?.("websocket");
    });
    submit.mockReset().mockResolvedValue(true);
    vi.mocked(fetchMatchByIdClient).mockReset().mockResolvedValue(MATCH);
  });

  afterEach(() => vi.useRealTimers());

  it("keeps the camera active after sending and locks the score only after referee confirmation", async () => {
    const { result } = openDuel();
    await act(async () => undefined);
    const referee = connect.mock.calls[0]![0];
    act(() =>
      referee.onResponse(
        create(StreamSoloMatchTrackingResponseSchema, {
          myConfirmedValue: 15,
          myStatus: ParticipantStreamStatus.ACTIVE,
        }),
      ),
    );

    await act(async () => result.current.submitScore());
    expect(result.current.liveState.finishRequest).toEqual({ action: "submit", phase: "pending" });
    expect(result.current.liveState.myStatus).toBe("ACTIVE");
    expect(camera.stop).not.toHaveBeenCalled();

    act(() =>
      referee.onResponse(
        create(StreamSoloMatchTrackingResponseSchema, {
          myConfirmedValue: 15,
          myStatus: ParticipantStreamStatus.SPECTATING,
        }),
      ),
    );
    expect(result.current.liveState.myStatus).toBe("SPECTATING");
    expect(result.current.liveState.finishRequest).toBeUndefined();
    expect(camera.stop).toHaveBeenCalledOnce();
  });

  it("allows a retry after a failed send or an unacknowledged submission", async () => {
    submit.mockResolvedValueOnce(false);
    const { result } = openDuel();
    await act(async () => undefined);

    await act(async () => result.current.submitScore());
    expect(result.current.liveState.finishRequest?.phase).toBe("unconfirmed");
    await act(async () => result.current.submitScore());
    expect(result.current.liveState.finishRequest?.phase).toBe("pending");
    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(result.current.liveState.finishRequest?.phase).toBe("unconfirmed");
    expect(camera.stop).not.toHaveBeenCalled();
  });

  it("opens a settled result when the referee stream misses the terminal update", async () => {
    vi.mocked(fetchMatchByIdClient).mockResolvedValue({ ...MATCH, status: "COMPLETED" });
    const { result } = openDuel();
    await act(async () => undefined);

    await act(async () => result.current.submitScore());
    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(result.current.recordedResult?.matchId).toBe(MATCH.matchId);
  });

  it("keeps the referee connected after Forfeit until the backend records the result", async () => {
    const { result } = openDuel();
    await act(async () => undefined);

    await act(async () => result.current.forfeitMatch());
    expect(abort).toHaveBeenCalledExactlyOnceWith("USER_FORFEITED");
    expect(result.current.liveState.finishRequest).toEqual({ action: "forfeit", phase: "pending" });
    expect(close).not.toHaveBeenCalled();
    expect(camera.stop).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(result.current.recordedResult).toBeNull();

    vi.mocked(fetchMatchByIdClient).mockResolvedValue({ ...MATCH, status: "FORFEITED" });
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(result.current.recordedResult).toMatchObject({
      matchId: MATCH.matchId,
      status: "FORFEITED",
    });
    expect(close).toHaveBeenCalledOnce();
  });

  it("does not open the result when the abort could not be sent", async () => {
    abort.mockResolvedValue(false);
    const { result } = openDuel();
    await act(async () => undefined);

    await act(async () => result.current.forfeitMatch());

    expect(result.current.liveState.finishRequest).toEqual({
      action: "forfeit",
      phase: "unconfirmed",
    });
    expect(close).not.toHaveBeenCalled();
    expect(result.current.recordedResult).toBeNull();
  });

  it("waits for the recorded result when the referee ends a submitted match", async () => {
    const { result } = openDuel();
    await act(async () => undefined);
    await act(async () => result.current.submitScore());
    act(() =>
      connect.mock.calls[0]![0].onResponse(
        create(StreamSoloMatchTrackingResponseSchema, {
          isCompleted: true,
          matchEnded: true,
          myStatus: ParticipantStreamStatus.COMPLETED,
        }),
      ),
    );
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(result.current.liveState.isSettling).toBe(true);
    expect(result.current.liveState.matchEnded).toBe(false);
    expect(result.current.recordedResult).toBeNull();

    vi.mocked(fetchMatchByIdClient).mockResolvedValue({ ...MATCH, status: "COMPLETED" });
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(result.current.recordedResult?.matchId).toBe(MATCH.matchId);
  });

  it("gives a hold duel the thirty-minute clock the referee enforces", async () => {
    vi.advanceTimersByTime(60_000);
    const { result } = openDuel();
    await act(async () => undefined);

    expect(result.current.liveState.remainingCeilingSeconds).toBe(1740);
    expect(connect.mock.calls[0]![0].timeCeilingSeconds).toBe(1800);
  });

  it("resumes the existing ten-minute clock and ignores a late thirty-minute ceiling", async () => {
    vi.advanceTimersByTime(60_000);
    const { result } = openDuel({
      ...MATCH,
      challengeType: "REPS",
      exerciseId: "squat",
      exerciseName: "Squat",
      timeoutAtIso: "2026-12-01T00:30:00.000Z",
    });
    await act(async () => undefined);
    expect(result.current.liveState.remainingCeilingSeconds).toBe(540);
    const sendRemaining = (seconds: number) => {
      act(() =>
        connect.mock.calls[0]![0].onResponse(
          create(StreamSoloMatchTrackingResponseSchema, {
            myStatus: ParticipantStreamStatus.ACTIVE,
            remainingCeilingSeconds: seconds,
          }),
        ),
      );
    };

    sendRemaining(1740);
    expect(result.current.liveState.remainingCeilingSeconds).toBe(540);
    sendRemaining(230);
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(result.current.liveState.remainingCeilingSeconds).toBe(229);
    sendRemaining(1740);
    expect(result.current.liveState.remainingCeilingSeconds).toBe(229);
  });

  it("reopens an already submitted duel in read-only spectator mode", async () => {
    const { result } = openDuel({
      ...MATCH,
      participants: [
        {
          avatarUrl: "",
          displayName: "Athlete",
          isCompleted: true,
          result: "PENDING",
          scoreValue: 19,
          userId: "me",
        },
      ],
    });
    expect(result.current.liveState.myStatus).toBe("SPECTATING");
    expect(result.current.liveState.myValue).toBe(19);
    expect(camera.start).not.toHaveBeenCalled();
    expect(connect).not.toHaveBeenCalled();
    await act(async () => result.current.submitScore());
    expect(submit).not.toHaveBeenCalled();

    vi.mocked(fetchMatchByIdClient).mockResolvedValue({ ...MATCH, status: "COMPLETED" });
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(result.current.recordedResult?.matchId).toBe(MATCH.matchId);
  });
});
