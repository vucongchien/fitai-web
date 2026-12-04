import { Code, ConnectError } from "@connectrpc/connect";
import { expect, it, vi } from "vitest";

import { leaveSoloMatch } from "@/features/solo-match/model/leave-match";

vi.mock(import("@/features/solo-match/api/solo-match-client"), () => ({
  fetchMatchByIdClient: vi.fn(),
  leaveMatchClient: vi.fn(),
}));

const failWith = (code: Code) => vi.fn().mockRejectedValue(new ConnectError("x", code));

it("lets the player out when the server accepts", async () => {
  const leave = vi.fn().mockResolvedValue(undefined);
  await expect(leaveSoloMatch("m-1", { leave })).resolves.toBeNull();
  expect(leave).toHaveBeenCalledWith("m-1");
});

it("treats a match that is already gone as left", async () => {
  await expect(leaveSoloMatch("m-1", { leave: failWith(Code.NotFound) })).resolves.toBeNull();
});

const matchIn = (status: string) => vi.fn().mockResolvedValue({ matchId: "m-1", status });

it("explains that a started duel can no longer be left", async () => {
  const leave = failWith(Code.FailedPrecondition);
  await expect(leaveSoloMatch("m-1", { fetchMatch: matchIn("IN_PROGRESS"), leave })).resolves.toBe(
    "The duel has already started.",
  );
});

it("lets the player out when the match ended before they pressed leave", async () => {
  const leave = failWith(Code.FailedPrecondition);
  await expect(
    leaveSoloMatch("m-1", { fetchMatch: matchIn("CANCELLED"), leave }),
  ).resolves.toBeNull();
});

it("asks to retry on any other failure", async () => {
  await expect(leaveSoloMatch("m-1", { leave: failWith(Code.Unavailable) })).resolves.toMatch(
    /try again/i,
  );
});

it("does not let the player out when it cannot tell whether the duel started", async () => {
  const leave = failWith(Code.FailedPrecondition);
  const fetchMatch = vi.fn().mockRejectedValue(new Error("offline"));
  await expect(leaveSoloMatch("m-1", { fetchMatch, leave })).resolves.toMatch(/try again/i);
});
