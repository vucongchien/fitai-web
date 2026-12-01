import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  GetActiveRoadmapResponseSchema,
  GetRoadmapGenerationResponseSchema,
} from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  GetProfileResponseSchema,
  SaveHealthProfileResponseSchema,
} from "../../src/shared/api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  read: vi.fn(),
  start: vi.fn(),
  generation: vi.fn(),
  roadmap: vi.fn(),
  cancel: vi.fn(),
  replace: vi.fn(),
  signal: new AbortController().signal,
}));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ sessionKey: "account:1", accountSignal: mocks.signal }),
  useClients: () => ({
    profile: { saveHealthProfile: mocks.save, getProfile: mocks.read },
    coaching: {
      startRoadmapGeneration: mocks.start,
      getRoadmapGeneration: mocks.generation,
      getActiveRoadmap: mocks.roadmap,
      cancelRoadmapGeneration: mocks.cancel,
    },
  }),
}));
vi.mock("expo-router", () => ({ router: { replace: mocks.replace } }));
vi.mock("lucide-react-native", () => ({ Sparkles: () => null }));
vi.mock("../../apps/mobile/src/ui/primitives", () => ({
  Screen: ({ title, children }: { title: string; children: ReactNode }) => (
    <section>
      <h1>{title}</h1>
      {children}
    </section>
  ),
  Body: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  Loading: ({ label }: { label: string }) => <p>{label}</p>,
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
  }: {
    label: string;
    value: string;
    onChangeText(value: string): void;
  }) => (
    <label>
      {label}
      <input value={value} onChange={(event) => onChangeText(event.target.value)} />
    </label>
  ),
  styles: { body: {} },
  colors: { blue: "blue", border: "gray" },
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

import { OnboardingFlow } from "../../apps/mobile/src/onboarding/flow";
import { CoachStatus } from "../../apps/mobile/src/profile/coach-status";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.signal = new AbortController().signal;
  mocks.save.mockResolvedValue(create(SaveHealthProfileResponseSchema));
  mocks.start.mockResolvedValue({});
  mocks.generation.mockResolvedValue(create(GetRoadmapGenerationResponseSchema));
  mocks.roadmap.mockResolvedValue(create(GetActiveRoadmapResponseSchema));
});

describe("mobile coach status", () => {
  it("offers setup for a missing profile", async () => {
    mocks.read.mockRejectedValue(new ConnectError("no profile", Code.NotFound));
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <CoachStatus />
      </QueryClientProvider>,
    );
    await screen.findByText("Complete profile");
    expect(screen.queryByText("Prepare my training plan")).not.toBeInTheDocument();
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("checks status after an ambiguous plan request without automatically resending it", async () => {
    mocks.read.mockResolvedValue(
      create(GetProfileResponseSchema, { onboardingFinishedAt: "2026-12-01T00:00:00Z" }),
    );
    mocks.start.mockRejectedValue(new ConnectError("lost reply", Code.Unavailable));
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <CoachStatus />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByText("Prepare my training plan"));
    await screen.findByText("Check current status");
    await waitFor(() => expect(mocks.generation.mock.calls.length).toBeGreaterThan(1));
    expect(mocks.start).toHaveBeenCalledTimes(1);
  });
});
afterEach(cleanup);

function show() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <OnboardingFlow profile={null} />
    </QueryClientProvider>,
  );
}

describe("onboarding save flow", () => {
  it("coalesces double taps and advances only after server acknowledgment", async () => {
    const pending = Promise.withResolvers();
    mocks.save.mockReturnValue(pending.promise);
    show();
    fireEvent.click(screen.getByText("Fat loss"));
    const submit = screen.getByText("Save & continue");
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(mocks.save).toHaveBeenCalledTimes(1);
    expect(mocks.save.mock.calls[0][0]).toMatchObject({ goals: ["FAT_LOSS"], weightKg: 0 });
    expect(screen.getByRole("heading", { name: "Choose your goals" })).toBeInTheDocument();
    await act(async () => pending.resolve(create(SaveHealthProfileResponseSchema)));
    expect(await screen.findByRole("heading", { name: "Weight & experience" })).toBeInTheDocument();
  });

  it("blocks another mutation after an ambiguous response and reconciles by reading", async () => {
    mocks.save.mockRejectedValue(new ConnectError("lost reply", Code.Unavailable));
    show();
    fireEvent.click(screen.getByText("Strength"));
    fireEvent.click(screen.getByText("Save & continue"));
    await screen.findByText("Check saved answers");
    expect(screen.queryByText("Save & continue")).not.toBeInTheDocument();
    const submitted = mocks.save.mock.calls[0][0];
    mocks.read.mockResolvedValue(
      create(GetProfileResponseSchema, { goals: ["STRENGTH"], timezone: submitted.timezone }),
    );
    fireEvent.click(screen.getByText("Check saved answers"));
    await screen.findByRole("heading", { name: "Weight & experience" });
    expect(mocks.save).toHaveBeenCalledTimes(1);
    expect(mocks.read).toHaveBeenCalledTimes(1);
  });

  it("keeps mismatched intent blocked and performs a fresh read before discarding it", async () => {
    mocks.save.mockRejectedValue(new ConnectError("lost reply", Code.Unavailable));
    show();
    fireEvent.click(screen.getByText("Strength"));
    fireEvent.click(screen.getByText("Save & continue"));
    await screen.findByText("Check saved answers");
    mocks.read.mockResolvedValue(create(GetProfileResponseSchema));
    fireEvent.click(screen.getByText("Check saved answers"));
    await screen.findByText(/saved profile differs/);
    expect(mocks.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Discard this draft & reload saved answers"));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
    expect(mocks.read).toHaveBeenCalledTimes(2);
    expect(mocks.save).toHaveBeenCalledTimes(1);
  });

  it("ignores a late save after the account signal changes", async () => {
    const controller = new AbortController();
    mocks.signal = controller.signal;
    const pending = Promise.withResolvers();
    mocks.save.mockReturnValue(pending.promise);
    show();
    fireEvent.click(screen.getByText("Save & continue"));
    controller.abort();
    await act(async () => pending.resolve(create(SaveHealthProfileResponseSchema)));
    expect(screen.getByRole("heading", { name: "Choose your goals" })).toBeInTheDocument();
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("finishes explicitly and queues a plan only after the server reports no missing fields", async () => {
    show();
    for (let step = 0; step < 6; step++) {
      fireEvent.click(screen.getByText("Skip this step"));
      await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(step + 1));
      await waitFor(() => expect(screen.queryByText("Saving…")).not.toBeInTheDocument());
    }
    fireEvent.click(screen.getByText("Finish without a coach style"));
    await screen.findByRole("heading", { name: "Your profile is ready" });
    expect(mocks.save.mock.calls[6][0].finishOnboarding).toBe(true);
    expect(mocks.start).toHaveBeenCalledTimes(1);
  });

  it("does not queue a plan when setup finishes with missing fields", async () => {
    mocks.save.mockResolvedValue(
      create(SaveHealthProfileResponseSchema, { missingFields: ["weight"] }),
    );
    show();
    for (let step = 0; step < 6; step++) {
      fireEvent.click(screen.getByText("Skip this step"));
      await waitFor(() => expect(screen.queryByText("Saving…")).not.toBeInTheDocument());
    }
    fireEvent.click(screen.getByText("Finish without a coach style"));
    await screen.findByRole("heading", { name: "Your answers are saved" });
    expect(mocks.start).not.toHaveBeenCalled();
    expect(screen.getByText(/Add these details later/)).toHaveTextContent(/weight/i);
  });

  it("keeps acknowledged profile success when the separate plan request fails", async () => {
    mocks.start.mockRejectedValue(new ConnectError("lost plan response", Code.Unavailable));
    show();
    for (let step = 0; step < 6; step++) {
      fireEvent.click(screen.getByText("Skip this step"));
      await waitFor(() => expect(screen.queryByText("Saving…")).not.toBeInTheDocument());
    }
    fireEvent.click(screen.getByText("Finish without a coach style"));
    await screen.findByText(/Your profile is saved. Check plan status/);
    expect(screen.getByRole("heading", { name: "Your profile is ready" })).toBeInTheDocument();
    expect(mocks.save).toHaveBeenCalledTimes(7);
    expect(mocks.start).toHaveBeenCalledTimes(1);
  });
});
