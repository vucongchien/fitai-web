import { Code, ConnectError } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { respondToCheckInAction } from "@/features/check-in/server/check-in-actions";
import { CheckInChoice } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

const mockRespond = vi.fn();

vi.mock("@connectrpc/connect", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@connectrpc/connect")>()),
  createClient: () => ({ respondToCheckIn: mockRespond }),
}));

vi.mock("@/shared/api/server/transport", () => ({ createServerTransport: () => ({}) }));
vi.mock("@/shared/auth/session", () => ({ getAccessToken: () => Promise.resolve("tok") }));

describe("respondToCheckInAction", () => {
  beforeEach(() => {
    mockRespond.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("maps EASE to the proto choice and returns easedSessions", async () => {
    mockRespond.mockResolvedValue({ easedSessions: 3 });
    const res = await respondToCheckInAction("ci-1", "EASE");
    expect(mockRespond).toHaveBeenCalledWith({
      checkInId: "ci-1",
      choice: CheckInChoice.EASE_NEXT_7_DAYS,
    });
    expect(res).toEqual({ success: true, easedSessions: 3 });
  });

  it("maps FailedPrecondition to the unavailable message", async () => {
    mockRespond.mockRejectedValue(new ConnectError("expired", Code.FailedPrecondition));
    const res = await respondToCheckInAction("ci-1", "KEEP");
    expect(res).toEqual({ success: false, message: "This suggestion is no longer available." });
  });

  it("maps other errors to a generic failure message", async () => {
    mockRespond.mockRejectedValue(new ConnectError("boom", Code.Internal));
    const res = await respondToCheckInAction("ci-1", "KEEP");
    expect(res).toEqual({
      success: false,
      message: "Could not save your answer. Please try again.",
    });
  });

  it("passes MOVE with the target weekday", async () => {
    mockRespond.mockResolvedValue({ easedSessions: 0 });
    await respondToCheckInAction("ci-2", "MOVE", 5);
    expect(mockRespond).toHaveBeenCalledWith({
      checkInId: "ci-2",
      choice: CheckInChoice.MOVE_SLOT,
      moveTo: 5,
    });
  });

  it("maps REMOVE to REMOVE_SLOT", async () => {
    mockRespond.mockResolvedValue({ easedSessions: 0 });
    await respondToCheckInAction("ci-2", "REMOVE");
    expect(mockRespond).toHaveBeenCalledWith({
      checkInId: "ci-2",
      choice: CheckInChoice.REMOVE_SLOT,
    });
  });
});
