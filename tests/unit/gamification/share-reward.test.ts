import type { Transport } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { claimedShareRewardOn } from "@/features/gamification/model/share-reward";

const listTransactions = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock<typeof import("@connectrpc/connect")>(import("@connectrpc/connect"), async (orig) => ({
  ...(await orig()),
  createClient: () => ({ listTransactions }) as never,
}));
vi.mock<typeof import("@/shared/api/server/transport")>(
  import("@/shared/api/server/transport"),
  () => ({ createServerTransport: vi.fn<() => Transport>(() => ({}) as Transport) }),
);
const token = vi.fn();
vi.mock("@/shared/auth/session", () => ({ getAccessToken: () => token() }));

const { isShareRewardAvailable } = await import("@/features/gamification/server/get-share-reward");

const now = new Date("2026-11-30T23:30:00Z");

describe("claimedShareRewardOn", () => {
  it("is true only for an EARN_SHARE entry on that UTC day", () => {
    expect(claimedShareRewardOn([{ reason: "EARN_SHARE", activityDate: "2026-11-30" }], now)).toBe(
      true,
    );
    expect(claimedShareRewardOn([{ reason: "EARN_SHARE", activityDate: "2026-11-29" }], now)).toBe(
      false,
    );
    expect(
      claimedShareRewardOn([{ reason: "EARN_WORKOUT", activityDate: "2026-11-30" }], now),
    ).toBe(false);
  });
});

describe("isShareRewardAvailable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("FITAI_RPC_URL", "http://rpc");
    token.mockResolvedValue("t");
  });

  it("is available when today's share reward is not in the ledger", async () => {
    listTransactions.mockResolvedValue({
      entries: [{ reason: "EARN_WORKOUT", activityDate: "2026-11-30" }],
    });
    expect(await isShareRewardAvailable(now)).toBe(true);
  });

  it("is not available once claimed today", async () => {
    listTransactions.mockResolvedValue({
      entries: [{ reason: "EARN_SHARE", activityDate: "2026-11-30" }],
    });
    expect(await isShareRewardAvailable(now)).toBe(false);
  });

  it("never promises a reward when the wallet cannot be read or the user is signed out", async () => {
    listTransactions.mockRejectedValue(new Error("down"));
    expect(await isShareRewardAvailable(now)).toBe(false);
    token.mockResolvedValue(undefined);
    expect(await isShareRewardAvailable(now)).toBe(false);
  });
});
