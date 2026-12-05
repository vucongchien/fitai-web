import { create } from "@bufbuild/protobuf";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createShopSnapshot } from "@/features/gamification/model/use-shop-snapshot";
import { GetShopResponseSchema } from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";

const { getShop } = vi.hoisted(() => ({ getShop: vi.fn() }));

vi.mock("@/features/gamification/api/shop-client", () => ({
  createGamificationBrowserClient: () => ({ getShop }),
}));

function snapshot(owned: boolean) {
  return create(GetShopResponseSchema, { items: [{ sku: "streak-freeze", owned }] });
}

afterEach(() => {
  getShop.mockReset();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("shop inventory", () => {
  it("refreshes ownership after the worker spends a freeze", async () => {
    vi.useFakeTimers();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    getShop.mockResolvedValueOnce(snapshot(true)).mockResolvedValueOnce(snapshot(false));
    const store = createShopSnapshot(snapshot(true));
    const unsubscribe = store.subscribe(() => {});
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSnapshot()?.items[0]?.owned).toBe(true);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(store.getSnapshot()?.items[0]?.owned).toBe(false);
    unsubscribe();
  });

  it("rejects an older response after a newer refresh", async () => {
    let finishOlder: (data: ReturnType<typeof snapshot>) => void = () => {};
    getShop.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishOlder = resolve;
        }),
    );
    getShop.mockResolvedValueOnce(snapshot(false));
    const store = createShopSnapshot(snapshot(true));
    const older = store.refresh();
    await store.refresh();
    finishOlder(snapshot(true));
    await older;
    expect(store.getSnapshot()?.items[0]?.owned).toBe(false);
  });
});
