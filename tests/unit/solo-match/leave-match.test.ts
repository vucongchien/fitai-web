import { Code, ConnectError } from "@connectrpc/connect";
import { expect, it, vi } from "vitest";

import { leaveSoloMatch } from "@/features/solo-match/model/leave-match";

vi.mock(import("@/features/solo-match/api/solo-match-client"), () => ({
  leaveMatchClient: vi.fn(),
}));

const failWith = (code: Code) => vi.fn().mockRejectedValue(new ConnectError("x", code));

it("lets the player out when the server accepts", async () => {
  const leave = vi.fn().mockResolvedValue(undefined);
  await expect(leaveSoloMatch("m-1", leave)).resolves.toBeNull();
  expect(leave).toHaveBeenCalledWith("m-1");
});

it("treats a match that is already gone as left", async () => {
  await expect(leaveSoloMatch("m-1", failWith(Code.NotFound))).resolves.toBeNull();
});

it("explains that a started duel can no longer be left", async () => {
  await expect(leaveSoloMatch("m-1", failWith(Code.FailedPrecondition))).resolves.toBe(
    "The duel has already started.",
  );
});

it("asks to retry on any other failure", async () => {
  await expect(leaveSoloMatch("m-1", failWith(Code.Unavailable))).resolves.toMatch(/try again/i);
});
