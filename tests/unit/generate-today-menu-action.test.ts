import type { Transport } from "@connectrpc/connect";
import { Code, ConnectError } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGenerate = vi.fn();

vi.mock<typeof import("@connectrpc/connect")>(import("@connectrpc/connect"), async (orig) => ({
  ...(await orig()),
  createClient: () => ({ generateTodayMenu: mockGenerate }) as never,
}));
vi.mock<typeof import("@/shared/api/server/transport")>(
  import("@/shared/api/server/transport"),
  () => ({ createServerTransport: vi.fn<() => Transport>(() => ({}) as Transport) }),
);
vi.mock<typeof import("@/shared/auth/session")>(import("@/shared/auth/session"), () => ({
  getAccessToken: () => Promise.resolve("token"),
  getAuthenticatedUserId: () => Promise.resolve("usr-1"),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe("generateTodayMenuAction", () => {
  beforeEach(() => {
    vi.resetModules();
    mockGenerate.mockReset();
  });

  it("builds today's menu", async () => {
    mockGenerate.mockResolvedValue({ targetCalories: 2100 });
    const { generateTodayMenuAction } =
      await import("@/features/nutrition/server/nutrition-actions");
    expect(await generateTodayMenuAction()).toEqual({ ok: true });
    expect(mockGenerate).toHaveBeenCalledWith({});
  });

  it("explains an incomplete profile", async () => {
    mockGenerate.mockRejectedValue(new ConnectError("complete first", Code.FailedPrecondition));
    const { generateTodayMenuAction } =
      await import("@/features/nutrition/server/nutrition-actions");
    expect(await generateTodayMenuAction()).toEqual({
      ok: false,
      message: "Add your height, weight, birth date and gender first.",
    });
  });
});
