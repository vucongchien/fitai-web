import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CheckInChoice,
  CheckInKind,
  GetActiveCheckInResponseSchema,
  GetActiveRoadmapResponseSchema,
  RegenerateScheduleResponseSchema,
  RespondToCheckInResponseSchema,
} from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  GetActiveWorkoutSessionResponseSchema,
  GetWorkoutSessionDetailResponseSchema,
} from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

const mocks = vi.hoisted(() => ({
  active: vi.fn(),
  check: vi.fn(),
  respond: vi.fn(),
  roadmap: vi.fn(),
  regenerate: vi.fn(),
  start: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
  signal: new AbortController().signal,
}));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ userId: "athlete", sessionKey: "athlete:1", accountSignal: mocks.signal }),
  useClients: () => ({
    workouts: { getActiveWorkoutSession: mocks.active },
    coaching: {
      getActiveRoadmap: mocks.roadmap,
      getActiveCheckIn: mocks.check,
      respondToCheckIn: mocks.respond,
      regenerateSchedule: mocks.regenerate,
    },
  }),
}));
vi.mock("../../apps/mobile/src/workout/start-plan", () => ({ startPlan: mocks.start }));
vi.mock("expo-router", () => ({ router: { replace: mocks.replace, push: mocks.push } }));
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
  styles: { section: {}, rowTitle: {} },
}));

import ScheduleScreen from "../../apps/mobile/src/app/schedule";
import { CoachCheckIn } from "../../apps/mobile/src/profile/check-in";
import { StartPlanButton } from "../../apps/mobile/src/workout/start-plan-button";

function mount(child: ReactNode) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={cache}>{child}</QueryClientProvider>);
  return cache;
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.signal = new AbortController().signal;
  mocks.active.mockResolvedValue(create(GetActiveWorkoutSessionResponseSchema));
  mocks.check.mockResolvedValue(create(GetActiveCheckInResponseSchema));
  mocks.respond.mockResolvedValue(create(RespondToCheckInResponseSchema));
  mocks.roadmap.mockResolvedValue(
    create(GetActiveRoadmapResponseSchema, {
      roadmap: { roadmapId: "roadmap-1", userId: "athlete" },
    }),
  );
  mocks.regenerate.mockResolvedValue(
    create(RegenerateScheduleResponseSchema, {
      roadmap: { roadmapId: "roadmap-1", userId: "athlete" },
    }),
  );
});
afterEach(cleanup);

describe("mobile coaching controls with synthetic contract data", () => {
  it("offers only the move days and removal permission returned by the server", async () => {
    mocks.check.mockResolvedValue(
      create(GetActiveCheckInResponseSchema, {
        checkIn: {
          checkInId: "check-1",
          kind: CheckInKind.STUCK_SLOT,
          slot: "wed:17:30-19:00",
          moveOptions: [0, 2, 9],
          canRemove: false,
        },
      }),
    );
    mount(<CoachCheckIn />);
    await screen.findByText("Move slot to Sunday");
    expect(screen.getByText("Move slot to Tuesday")).toBeInTheDocument();
    expect(screen.queryByText("Remove this workout slot")).not.toBeInTheDocument();
    expect(screen.queryByText("Move slot to Monday")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Move slot to Tuesday"));
    await screen.findByText("Check-in response saved. Your plan will update from the server.");
    expect(mocks.respond).toHaveBeenCalledExactlyOnceWith(
      { checkInId: "check-1", choice: CheckInChoice.MOVE_SLOT, moveTo: 2 },
      { signal: expect.any(AbortSignal) },
    );
  });
  it("locks an ambiguous answer and checks current state without replaying it", async () => {
    mocks.check.mockResolvedValue(
      create(GetActiveCheckInResponseSchema, {
        checkIn: { checkInId: "check-1", kind: CheckInKind.MISSED_STREAK },
      }),
    );
    mocks.respond.mockRejectedValueOnce(new ConnectError("lost", Code.DeadlineExceeded));
    mount(<CoachCheckIn />);
    fireEvent.click(await screen.findByText("Ease the next seven days"));
    await screen.findByRole("alert");
    expect(screen.getByText("Keep my current plan")).toBeDisabled();
    mocks.check.mockResolvedValue(create(GetActiveCheckInResponseSchema));
    fireEvent.click(screen.getByText("Reload check-in"));
    await screen.findByText("No coach check-in waiting.");
    expect(mocks.respond).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/response saved/)).not.toBeInTheDocument();
  });
  it("does not claim a regenerated plan when the server can defer the work", async () => {
    mount(<ScheduleScreen />);
    await screen.findByText("Request schedule update");
    fireEvent.change(screen.getByLabelText("Reason for updating the schedule"), {
      target: { value: "Availability changed" },
    });
    fireEvent.click(screen.getByText("Request schedule update"));
    await screen.findByText(/Schedule request received/);
    expect(mocks.regenerate).toHaveBeenCalledExactlyOnceWith(
      { roadmapId: "roadmap-1", reason: "Availability changed" },
      { signal: expect.any(AbortSignal), timeoutMs: 90_000 },
    );
    expect(screen.getByText("Request schedule update")).toBeDisabled();
  });
  it("coalesces begin taps and navigates only after the workflow confirms an execution ID", async () => {
    const ready = Promise.withResolvers<{
      kind: "ready";
      session: ReturnType<typeof create<typeof GetWorkoutSessionDetailResponseSchema>>;
    }>();
    mocks.start.mockReturnValue(ready.promise);
    mount(<StartPlanButton planId="plan-1" />);
    await waitFor(() => expect(screen.getByText("Begin session")).not.toBeDisabled());
    fireEvent.click(screen.getByText("Begin session"));
    fireEvent.click(screen.getByText("Starting workout…"));
    expect(mocks.replace).not.toHaveBeenCalled();
    await act(async () => {
      ready.resolve({
        kind: "ready",
        session: create(GetWorkoutSessionDetailResponseSchema, { sessionId: "execution-1" }),
      });
    });
    expect(mocks.start).toHaveBeenCalledTimes(1);
    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/session/[sessionId]",
      params: { sessionId: "execution-1" },
    });
  });
  it("offers the running session instead of starting a different plan", async () => {
    mocks.active.mockResolvedValue(
      create(GetActiveWorkoutSessionResponseSchema, {
        session: { sessionId: "existing", planId: "different" },
      }),
    );
    mount(<StartPlanButton planId="plan-1" />);
    await waitFor(() => expect(screen.getByText("Resume running workout")).not.toBeDisabled());
    expect(screen.queryByText("Begin session")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Resume running workout"));
    expect(mocks.start).not.toHaveBeenCalled();
    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/session/[sessionId]",
      params: { sessionId: "existing" },
    });
  });
});
