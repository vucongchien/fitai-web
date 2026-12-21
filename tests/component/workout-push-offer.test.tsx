import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getNotificationSettingsAction,
  type NotificationSettings,
} from "@/features/notification/server/notification-actions";
import { isPushOfferSnoozed, snoozePushOffer } from "@/features/workout/model/push-offer-snooze";
import { WorkoutPushOffer } from "@/features/workout/ui/live/workout-push-offer";

import { renderWithIntl } from "../support/intl";

const push = vi.hoisted(() => ({ enable: vi.fn(), status: "idle" }));

vi.mock("@/shared/push/use-push-registration", () => ({ usePushRegistration: () => push }));
vi.mock("@/features/notification/server/notification-actions", () => ({
  getNotificationSettingsAction: vi.fn(),
}));

const DAY = 24 * 60 * 60 * 1000;

function showOffer(status = "idle", enablePush = true) {
  push.status = status;
  vi.mocked(getNotificationSettingsAction).mockResolvedValue({
    enablePush,
  } as NotificationSettings);
  return renderWithIntl(
    <QueryClientProvider client={new QueryClient()}>
      <WorkoutPushOffer />
    </QueryClientProvider>,
  );
}

const enableButton = () => screen.findByRole("button", { name: "Turn on notifications" });

describe("WorkoutPushOffer", () => {
  beforeEach(() => {
    localStorage.clear();
    push.enable.mockReset();
    vi.mocked(getNotificationSettingsAction).mockReset();
  });

  it("waits for the button before opening the browser dialog", async () => {
    push.enable.mockImplementation(async () => (push.status = "granted"));
    showOffer();
    const button = await enableButton();
    expect(push.enable).not.toHaveBeenCalled();

    await act(async () => fireEvent.click(button));
    expect(push.enable).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Notifications are on");
  });

  it("hides for 14 days after Not now", async () => {
    showOffer();
    await enableButton();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("button")).toBeNull();
    expect(isPushOfferSnoozed(Date.now() + 13 * DAY)).toBe(true);
    expect(isPushOfferSnoozed(Date.now() + 15 * DAY)).toBe(false);
  });

  it("treats a closed browser dialog as Not now", async () => {
    push.enable.mockResolvedValue("idle");
    showOffer();
    const button = await enableButton();
    await act(async () => fireEvent.click(button));
    expect(screen.queryByRole("button")).toBeNull();
    expect(isPushOfferSnoozed()).toBe(true);
  });

  it("offers a retry when registration fails", async () => {
    push.enable.mockImplementation(async () => (push.status = "failed"));
    showOffer();
    const button = await enableButton();
    await act(async () => fireEvent.click(button));
    expect(screen.getByRole("alert")).toHaveTextContent("Please try again");
    expect(await enableButton()).toBeEnabled();
  });

  it("respects an account that turned push off", async () => {
    showOffer("idle", false);
    await waitFor(() => expect(getNotificationSettingsAction).toHaveBeenCalled());
    await act(async () => undefined);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each(["checking", "granted", "denied", "unsupported"])("stays hidden when %s", (status) => {
    const { container } = showOffer(status);
    expect(container).toBeEmptyDOMElement();
    expect(getNotificationSettingsAction).not.toHaveBeenCalled();
  });

  it("stays hidden while snoozed", () => {
    snoozePushOffer();
    const { container } = showOffer();
    expect(container).toBeEmptyDOMElement();
  });
});
