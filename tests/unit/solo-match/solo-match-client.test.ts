import { Code, ConnectError } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MatchStreamEventType } from "@/shared/api/gen/contracts/core/solo_match/v1/message/match_message_pb";

const mockClient = {
  createInvite: vi.fn(),
  watchInvite: vi.fn(),
  acceptInvite: vi.fn(),
  cancelInvite: vi.fn(),
  joinQueue: vi.fn(),
  getActiveMatch: vi.fn(),
  getMatch: vi.fn(),
};

vi.mock("@connectrpc/connect", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@connectrpc/connect")>();
  return {
    ...actual,
    createClient: () => mockClient,
  };
});

vi.mock("@connectrpc/connect-web", () => ({
  createConnectTransport: vi.fn(() => ({})),
}));

vi.mock("@/features/solo-match/domain/match-state", () => ({
  mapProtoMatchToSummary: vi.fn((m: { matchId: string }) => ({
    matchId: m.matchId,
    status: "IN_PROGRESS",
  })),
}));

import {
  acceptSoloInvite,
  cancelSoloInvite,
  createSoloInvite,
  fetchActiveMatchClient,
  streamJoinQueue,
} from "@/features/solo-match/api/solo-match-client";

describe("solo-match-client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delegates createInvite and cancelSoloInvite", async () => {
    mockClient.createInvite.mockResolvedValue({ code: "ABCD2345" });
    mockClient.cancelInvite.mockResolvedValue({});

    await expect(createSoloInvite("user-2", true)).resolves.toEqual({ code: "ABCD2345" });
    expect(mockClient.createInvite).toHaveBeenCalledWith({ inviteeUserId: "user-2", force: true });

    await cancelSoloInvite("ABCD2345");
    expect(mockClient.cancelInvite).toHaveBeenCalledWith({ code: "ABCD2345" });
  });

  it("acceptSoloInvite maps match or throws when missing", async () => {
    mockClient.acceptInvite.mockResolvedValueOnce({ match: { matchId: "m-1" } });
    await expect(acceptSoloInvite("ABCD2345")).resolves.toEqual({
      matchId: "m-1",
      status: "IN_PROGRESS",
    });

    mockClient.acceptInvite.mockResolvedValueOnce({ match: undefined });
    await expect(acceptSoloInvite("ABCD2345")).rejects.toThrow(
      "The invitation did not return a match.",
    );
  });

  it("streamJoinQueue handles QUEUED -> MATCHED, CANCELLED, and TIMEOUT", async () => {
    const controller = new AbortController();
    const onQueued = vi.fn();
    const onMatched = vi.fn();
    const onCancelled = vi.fn();
    const onTimeout = vi.fn();

    mockClient.joinQueue.mockImplementationOnce(async function* () {
      yield { type: MatchStreamEventType.QUEUED, elapsedSeconds: 3, message: "Waiting..." };
      yield { type: MatchStreamEventType.MATCHED, match: { matchId: "m-2" } };
    });

    await streamJoinQueue({
      onQueued,
      onMatched,
      onCancelled,
      onTimeout,
      signal: controller.signal,
    });
    expect(onQueued).toHaveBeenCalledWith(3, "Waiting...");
    expect(onMatched).toHaveBeenCalledWith({ matchId: "m-2", status: "IN_PROGRESS" });

    mockClient.joinQueue.mockImplementationOnce(async function* () {
      yield { type: MatchStreamEventType.CANCELLED, message: "" };
    });
    await streamJoinQueue({
      onQueued,
      onMatched,
      onCancelled,
      onTimeout,
      signal: controller.signal,
    });
    expect(onCancelled).toHaveBeenCalledWith("Matchmaking cancelled");

    mockClient.joinQueue.mockImplementationOnce(async function* () {
      yield { type: MatchStreamEventType.TIMEOUT, message: "Timed out" };
    });
    await streamJoinQueue({
      onQueued,
      onMatched,
      onCancelled,
      onTimeout,
      signal: controller.signal,
    });
    expect(onTimeout).toHaveBeenCalledWith("Timed out");
  });

  it("fetchActiveMatchClient returns match, null on NotFound, and rethrows other errors", async () => {
    mockClient.getActiveMatch.mockResolvedValueOnce({ match: { matchId: "m-3" } });
    await expect(fetchActiveMatchClient()).resolves.toEqual({
      matchId: "m-3",
      status: "IN_PROGRESS",
    });

    mockClient.getActiveMatch.mockRejectedValueOnce(new ConnectError("not found", Code.NotFound));
    await expect(fetchActiveMatchClient()).resolves.toBeNull();

    mockClient.getActiveMatch.mockRejectedValueOnce(new ConnectError("boom", Code.Internal));
    await expect(fetchActiveMatchClient()).rejects.toThrow("boom");
  });
});
