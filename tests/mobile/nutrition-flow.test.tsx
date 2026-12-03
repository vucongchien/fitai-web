import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LogMealResponseSchema } from "../../src/shared/api/gen/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import { LogPeriodicMetricsResponseSchema } from "../../src/shared/api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";

const mocks = vi.hoisted(() => ({
  readDraft: vi.fn(),
  writeDraft: vi.fn(),
  removeDraft: vi.fn(),
  rejectDraft: vi.fn(),
  log: vi.fn(),
  metrics: vi.fn(),
  push: vi.fn(),
  review: vi.fn(),
  signal: new AbortController().signal,
}));
vi.mock("../../apps/mobile/src/forms/drafts", () => ({
  formDrafts: {
    read: mocks.readDraft,
    write: mocks.writeDraft,
    remove: mocks.removeDraft,
    reject: mocks.rejectDraft,
  },
}));
vi.mock("../../apps/mobile/src/forms/draft-notice", () => ({ DraftNotice: () => null }));
vi.mock("../../apps/mobile/src/profile/image-upload", () => ({ ImageUpload: () => null }));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ sessionKey: "account:1", userId: "account", accountSignal: mocks.signal }),
  useClients: () => ({
    nutrition: { logMeal: mocks.log },
    profile: { logPeriodicMetrics: mocks.metrics },
  }),
}));
vi.mock("expo-router", () => ({ router: { push: mocks.push } }));
vi.mock("../../apps/mobile/src/ui/primitives", () => ({
  Body: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  ErrorMessage: ({ children }: { children: ReactNode }) => <p role="alert">{children}</p>,
  Action: ({
    title,
    onPress,
    disabled,
  }: {
    title: string;
    onPress(): void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {title}
    </button>
  ),
  Field: ({
    label,
    value,
    onChangeText,
    editable,
  }: {
    label: string;
    value: string;
    onChangeText(value: string): void;
    editable?: boolean;
  }) => (
    <label>
      {label}
      <input
        value={value}
        disabled={editable === false}
        onChange={(event) => onChangeText(event.target.value)}
      />
    </label>
  ),
}));
vi.mock("../../apps/mobile/src/ui/choice", () => ({
  Choices: ({ title, children }: { title: string; children: ReactNode }) => (
    <fieldset>
      <legend>{title}</legend>
      {children}
    </fieldset>
  ),
  Choice: ({ label, selected, onPress }: { label: string; selected: boolean; onPress(): void }) => (
    <button aria-pressed={selected} onClick={onPress}>
      {label}
    </button>
  ),
}));

import { LogMeal } from "../../apps/mobile/src/nutrition/log-meal";
import { MetricsForm } from "../../apps/mobile/src/profile/metrics-form";

function mount(child: ReactNode) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(cache, "invalidateQueries");
  render(<QueryClientProvider client={cache}>{child}</QueryClientProvider>);
  return invalidate;
}
async function fillMeal() {
  await waitFor(() => expect(screen.getByLabelText("Meal name")).not.toBeDisabled());
  fireEvent.change(screen.getByLabelText("Meal name"), { target: { value: "Chicken bowl" } });
  fireEvent.change(screen.getByLabelText("Calories (kcal)"), { target: { value: "450" } });
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.readDraft.mockResolvedValue(undefined);
  mocks.writeDraft.mockResolvedValue(undefined);
  mocks.removeDraft.mockResolvedValue(undefined);
  mocks.rejectDraft.mockResolvedValue(undefined);
  mocks.signal = new AbortController().signal;
});
afterEach(cleanup);

describe("mobile non-idempotent entries", () => {
  it("accepts a meal only after a confirmed server ID and refreshes account totals", async () => {
    mocks.log.mockResolvedValue(
      create(LogMealResponseSchema, { success: true, mealLogId: "meal-1" }),
    );
    const invalidate = mount(<LogMeal day="2026-12-03" />);
    await fillMeal();
    fireEvent.click(screen.getByText("Save meal"));
    await screen.findByText(/Meal saved/);
    expect(mocks.log).toHaveBeenCalledTimes(1);
    expect(mocks.log.mock.calls[0][0]).toMatchObject({
      mealName: "Chicken bowl",
      calories: 450,
      mealType: "LUNCH",
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["account:1", "nutrition"] });
  });
  it("locks an ambiguous meal write and opens history without replaying it", async () => {
    mocks.log.mockRejectedValue(new ConnectError("lost reply", Code.DeadlineExceeded));
    mount(<LogMeal day="2026-12-03" />);
    await fillMeal();
    fireEvent.click(screen.getByText("Save meal"));
    await screen.findByRole("alert");
    expect(screen.getByText("Save meal")).toBeDisabled();
    fireEvent.click(screen.getByText("Check meal history"));
    expect(mocks.push).toHaveBeenCalledWith("/nutrition-history");
    expect(mocks.log).toHaveBeenCalledTimes(1);
  });
  it("does not invent success when the server omits the meal ID", async () => {
    mocks.log.mockResolvedValue(create(LogMealResponseSchema, { success: true }));
    mount(<LogMeal day="2026-12-03" />);
    await fillMeal();
    fireEvent.click(screen.getByText("Save meal"));
    await screen.findByRole("alert");
    expect(screen.queryByText(/Meal saved/)).not.toBeInTheDocument();
    expect(screen.getByText("Save meal")).toBeDisabled();
  });
  it("allows correction after a definite rejection", async () => {
    mocks.log.mockRejectedValue(new ConnectError("invalid portion", Code.InvalidArgument));
    mount(<LogMeal day="2026-12-03" />);
    await fillMeal();
    fireEvent.click(screen.getByText("Save meal"));
    await screen.findByText("invalid portion");
    expect(screen.getByText("Save meal")).not.toBeDisabled();
    expect(screen.getByLabelText("Meal name")).not.toBeDisabled();
  });
  it("coalesces taps and ignores a response after the account is cancelled", async () => {
    const controller = new AbortController();
    mocks.signal = controller.signal;
    const reply = Promise.withResolvers<ReturnType<typeof create<typeof LogMealResponseSchema>>>();
    mocks.log.mockReturnValue(reply.promise);
    const invalidate = mount(<LogMeal day="2026-12-03" />);
    await fillMeal();
    fireEvent.click(screen.getByText("Save meal"));
    fireEvent.click(screen.getByText("Saving meal…"));
    controller.abort();
    await act(async () => {
      reply.resolve(create(LogMealResponseSchema, { success: true, mealLogId: "late" }));
    });
    expect(mocks.log).toHaveBeenCalledTimes(1);
    expect(invalidate).not.toHaveBeenCalled();
    expect(screen.queryByText(/Meal saved/)).not.toBeInTheDocument();
  });
  it("validates measurements and requires an acknowledgment for the current account", async () => {
    mocks.metrics.mockResolvedValue(
      create(LogPeriodicMetricsResponseSchema, { logId: "metric-1", userId: "other" }),
    );
    mount(<MetricsForm onReview={mocks.review} />);
    await waitFor(() => expect(screen.getByLabelText("Weight (kg)")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("Weight (kg)"), { target: { value: "301" } });
    fireEvent.click(screen.getByText("Save measurement"));
    expect(mocks.metrics).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText("Weight (kg)")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("Weight (kg)"), { target: { value: "73.5" } });
    fireEvent.click(screen.getByText("Save measurement"));
    await waitFor(() => expect(screen.getByText("Save measurement")).toBeDisabled());
    await screen.findByText("Review latest measurements");
    fireEvent.click(screen.getByText("Review latest measurements"));
    expect(mocks.review).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Measurement saved/)).not.toBeInTheDocument();
  });
  it("refreshes measurements only after a synced server acknowledgment", async () => {
    mocks.metrics.mockResolvedValue(
      create(LogPeriodicMetricsResponseSchema, {
        logId: "metric-1",
        userId: "account",
        syncStatus: "SYNCED",
        weightKg: 73.5,
      }),
    );
    const invalidate = mount(<MetricsForm onReview={mocks.review} />);
    await waitFor(() => expect(screen.getByLabelText("Weight (kg)")).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText("Weight (kg)"), { target: { value: "73.5" } });
    fireEvent.click(screen.getByText("Save measurement"));
    await screen.findByText(/Measurement saved/);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["account:1", "metrics"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["account:1", "profile"] });
  });
});

it("restores an uncertain meal after remount and never resends it", async () => {
  mocks.readDraft.mockResolvedValue({
    values: {
      name: "Earlier meal",
      slot: "LUNCH",
      calories: "450",
      protein: "0",
      carbs: "0",
      fat: "0",
    },
    state: "uncertain",
  });
  mount(<LogMeal day="2026-12-03" />);
  await waitFor(() => expect(screen.getByLabelText("Meal name")).toHaveValue("Earlier meal"));
  expect(screen.getByText("Save meal")).toBeDisabled();
  expect(screen.getByText("Check meal history")).toBeEnabled();
  fireEvent.click(screen.getByText("Save meal"));
  expect(mocks.log).not.toHaveBeenCalled();
});
