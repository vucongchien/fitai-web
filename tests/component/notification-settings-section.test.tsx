import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { updateNotificationSettingsAction } from "@/features/notification/server/notification-actions";
import { NotificationSettingsSection } from "@/features/notification/ui/notification-settings-section";
import type { PushStatus } from "@/shared/push/use-push-registration";

import { renderWithIntl } from "../support/intl";

const push = vi.hoisted(() => ({ enable: vi.fn(), status: "idle" }));

vi.mock("@/shared/push/use-push-registration", () => ({
  needsHomeScreenInstall: () => false,
  usePushRegistration: () => push,
}));
vi.mock("@/features/notification/server/notification-actions", () => ({
  getNotificationSettingsAction: vi.fn(),
  updateNotificationSettingsAction: vi.fn(),
}));

const SETTINGS = {
  enableEmail: true,
  enablePush: true,
  enableSms: true,
  quietHoursEnd: "",
  quietHoursStart: "",
};

function showSettings(status: PushStatus, overrides: Partial<typeof SETTINGS> = {}) {
  push.status = status;
  renderWithIntl(<NotificationSettingsSection initialSettings={{ ...SETTINGS, ...overrides }} />);
  return screen.getByRole("checkbox", { name: /Push Notifications/ });
}

describe("NotificationSettingsSection push switch", () => {
  beforeEach(() => {
    push.enable.mockReset();
    vi.mocked(updateNotificationSettingsAction).mockReset().mockResolvedValue({ success: true });
  });

  it.each([
    ["checking", false, true],
    ["idle", false, false],
    ["asking", false, true],
    ["granted", true, false],
    ["denied", false, true],
    ["failed", false, false],
    ["unsupported", false, true],
  ] as const)("shows %s as on=%s locked=%s", (status, on, locked) => {
    const toggle = showSettings(status) as HTMLInputElement;
    expect(toggle.checked).toBe(on);
    expect(toggle.disabled).toBe(locked);
  });

  it("stays off when the account turned push off", () => {
    expect(showSettings("granted", { enablePush: false })).not.toBeChecked();
  });

  it("explains how to recover from a blocked browser", () => {
    showSettings("denied");
    expect(screen.getByText(/Blocked by your browser/)).toBeVisible();
  });

  it("does not change the account when permission is refused", async () => {
    push.enable.mockResolvedValue("denied");
    const toggle = showSettings("idle", { enablePush: false });
    await act(async () => fireEvent.click(toggle));
    expect(push.enable).toHaveBeenCalledOnce();
    expect(updateNotificationSettingsAction).not.toHaveBeenCalled();
  });

  it("saves the account preference after this device is registered", async () => {
    push.enable.mockResolvedValue("granted");
    fireEvent.click(showSettings("idle", { enablePush: false }));
    await waitFor(() => expect(updateNotificationSettingsAction).toHaveBeenCalledWith(SETTINGS));
  });

  it("keeps another channel changed while the browser dialog was open", async () => {
    let answer: (status: PushStatus) => void = () => undefined;
    push.enable.mockReturnValue(new Promise<PushStatus>((resolve) => (answer = resolve)));
    fireEvent.click(showSettings("idle", { enablePush: false }));
    await act(async () => fireEvent.click(screen.getByRole("checkbox", { name: /Email/ })));
    await act(async () => answer("granted"));

    expect(updateNotificationSettingsAction).toHaveBeenLastCalledWith({
      ...SETTINGS,
      enableEmail: false,
    });
  });

  it("turns push off for the account without asking the browser", async () => {
    const toggle = showSettings("granted");
    await act(async () => fireEvent.click(toggle));
    expect(push.enable).not.toHaveBeenCalled();
    expect(updateNotificationSettingsAction).toHaveBeenCalledWith({
      ...SETTINGS,
      enablePush: false,
    });
  });
});
