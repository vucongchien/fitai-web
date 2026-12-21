import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getToken: vi.fn(),
  registerDeviceToken: vi.fn(),
}));

vi.mock("firebase/messaging", () => ({ deleteToken: vi.fn(), getToken: mocks.getToken }));
vi.mock("@/shared/push/firebase-app", () => ({ getMessagingIfSupported: async () => ({}) }));
vi.mock("@/shared/push/push-actions", () => ({
  registerDeviceToken: mocks.registerDeviceToken,
  unregisterDeviceToken: vi.fn(),
}));

const notification = {
  permission: "default" as NotificationPermission,
  requestPermission: vi.fn(),
};
let permissionStatus: EventTarget;
const registerWorker = vi.fn();

function browserAnswers(answer: NotificationPermission) {
  notification.requestPermission.mockImplementation(async () => {
    notification.permission = answer;
    return answer;
  });
}

async function mountPush() {
  // The store is a module singleton: a fresh import stands in for a page load.
  vi.resetModules();
  const { usePushRegistration } = await import("@/shared/push/use-push-registration");
  return renderHook(() => usePushRegistration());
}

describe("usePushRegistration", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_LOCAL_PUSH", "true");
    vi.stubGlobal("Notification", notification);
    vi.stubGlobal("PushManager", class {});
    permissionStatus = new EventTarget();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register: registerWorker },
    });
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: { query: async () => permissionStatus },
    });
    notification.permission = "default";
    notification.requestPermission.mockReset();
    registerWorker.mockReset().mockResolvedValue({});
    mocks.getToken.mockReset().mockResolvedValue("token");
    mocks.registerDeviceToken.mockReset().mockResolvedValue(true);
  });

  it("never opens the browser dialog on load", async () => {
    const { result } = await mountPush();
    await waitFor(() => expect(result.current.status).toBe("idle"));
    expect(notification.requestPermission).not.toHaveBeenCalled();
  });

  it("registers the device once permission is granted", async () => {
    browserAnswers("granted");
    const { result } = await mountPush();
    await act(async () => expect(await result.current.enable()).toBe("granted"));
    expect(mocks.registerDeviceToken).toHaveBeenCalledWith("token");
    expect(result.current.status).toBe("granted");
  });

  it("does not treat a closed dialog as a refusal", async () => {
    browserAnswers("default");
    const { result } = await mountPush();
    await act(async () => expect(await result.current.enable()).toBe("idle"));
    expect(result.current.status).toBe("idle");
  });

  it("reports a refusal", async () => {
    browserAnswers("denied");
    const { result } = await mountPush();
    await act(async () => expect(await result.current.enable()).toBe("denied"));
  });

  it("reports a failure instead of hanging when the service worker cannot register", async () => {
    browserAnswers("granted");
    registerWorker.mockRejectedValue(new Error("blocked"));
    const { result } = await mountPush();
    await act(async () => expect(await result.current.enable()).toBe("failed"));
    expect(result.current.status).toBe("failed");
  });

  it("follows a permission changed in browser settings", async () => {
    notification.permission = "denied";
    const { result } = await mountPush();
    await waitFor(() => expect(result.current.status).toBe("denied"));

    notification.permission = "granted";
    act(() => void permissionStatus.dispatchEvent(new Event("change")));
    await waitFor(() => expect(result.current.status).toBe("granted"));
    expect(mocks.registerDeviceToken).toHaveBeenCalledTimes(1);
  });
});
