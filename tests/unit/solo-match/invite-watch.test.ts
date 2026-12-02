import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { watchSoloInvite } from "@/features/solo-match/api/solo-match-client";
import {
  receivedInviteDeadline,
  useInviteLobby,
} from "@/features/solo-match/model/use-invite-lobby";
import { InviteCloseReason } from "@/shared/api/gen/contracts/core/solo_match/v1/message/invite_message_pb";

vi.mock("@/features/solo-match/api/solo-match-client", () => ({ watchSoloInvite: vi.fn() }));

const savedKey = "fitai:solo-invite:v1:athlete";
const code = "ABCDEFGH";

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("uses remaining time reported by the server when the client clock is ahead", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
  const server = timestampFromDate(new Date("2026-12-03T11:00:00Z"));
  const expires = timestampFromDate(new Date("2026-12-03T11:02:00Z"));
  expect(receivedInviteDeadline(expires, server) - Date.now()).toBe(120_000);
});

it("reconnects at 1, 2 and 4 seconds then waits for a manual retry", async () => {
  vi.useFakeTimers();
  localStorage.setItem(savedKey, code);
  vi.mocked(watchSoloInvite).mockImplementation(async function* () {
    yield* [];
    throw new ConnectError("offline", Code.Unavailable);
  });
  const { result } = renderHook(() => useInviteLobby("athlete"));
  const stop = result.current.mount(document.createElement("section"));
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(watchSoloInvite).toHaveBeenCalledTimes(1);
  for (const [delay, count] of [
    [1_000, 2],
    [2_000, 3],
    [4_000, 4],
  ] as const) {
    await act(async () => vi.advanceTimersByTimeAsync(delay));
    expect(watchSoloInvite).toHaveBeenCalledTimes(count);
  }
  await act(async () => vi.advanceTimersByTimeAsync(30_000));
  expect(watchSoloInvite).toHaveBeenCalledTimes(4);
  expect(result.current.state?.phase).toBe("unavailable");
  stop?.();
});

it("clears a terminal link from the same account's storage", async () => {
  localStorage.setItem(savedKey, code);
  vi.mocked(watchSoloInvite).mockImplementation(async function* () {
    yield {
      $typeName: "contracts.core.solo_match.v1.message.WatchInviteResponse",
      event: { case: "closed", value: InviteCloseReason.EXPIRED },
    };
  });
  const { result } = renderHook(() => useInviteLobby("athlete"));
  let stop: ReturnType<typeof result.current.mount>;
  await act(async () => {
    stop = result.current.mount(document.createElement("section"));
  });
  expect(result.current.state?.phase).toBe("closed");
  expect(localStorage.getItem(savedKey)).toBeNull();
  stop?.();
});
