import type { Transport } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getProfile = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock<typeof import("@connectrpc/connect")>(import("@connectrpc/connect"), async (orig) => ({
  ...(await orig()),
  createClient: () => ({ getProfile }) as never,
}));
vi.mock<typeof import("@/shared/api/server/transport")>(
  import("@/shared/api/server/transport"),
  () => ({ createServerTransport: vi.fn<() => Transport>(() => ({}) as Transport) }),
);
const session = vi.fn();
vi.mock("@/shared/auth/session", () => ({ getAuthenticatedSession: () => session() }));

const { getDisplayName } = await import("@/features/profile/server/get-display-name");

describe("getDisplayName", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("FITAI_RPC_URL", "http://rpc");
    session.mockResolvedValue({ accessToken: "t", userId: "u-1" });
  });

  it("uses the name on the profile", async () => {
    getProfile.mockResolvedValue({ fullName: "Minh Owner" });
    expect(await getDisplayName()).toBe("Minh Owner");
    expect(getProfile).toHaveBeenCalledWith({ userId: "u-1" });
  });

  it("is empty when signed out or the profile cannot be read", async () => {
    getProfile.mockRejectedValue(new Error("down"));
    expect(await getDisplayName()).toBe("");
    session.mockResolvedValue({});
    expect(await getDisplayName()).toBe("");
  });
});
