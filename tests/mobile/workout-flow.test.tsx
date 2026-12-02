import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SetDraft } from "../../apps/mobile/src/workout/manual-session";
import { GetSessionPlanResponseSchema } from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  GetWorkoutSessionDetailResponseSchema,
  LogWorkoutSetVersionedResponseSchema,
  WorkoutSetDetailSchema,
} from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

const mocks = vi.hoisted(() => ({
  detail: vi.fn(),
  plan: vi.fn(),
  write: vi.fn(),
  readDraft: vi.fn(),
  keepDraft: vi.fn(),
  removeDraft: vi.fn(),
  rejectDraft: vi.fn(),
  replace: vi.fn(),
  alert: vi.fn(),
  signal: new AbortController().signal,
  onAppState: undefined as undefined | ((state: string) => void),
}));
vi.mock("../../apps/mobile/src/workout/tracked-set", () => ({ TrackedSet: () => null }));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ userId: "athlete", sessionKey: "athlete:1", accountSignal: mocks.signal }),
  useClients: () => ({
    workouts: { getWorkoutSessionDetail: mocks.detail, logWorkoutSetVersioned: mocks.write },
    coaching: { getSessionPlan: mocks.plan },
  }),
}));
vi.mock("../../apps/mobile/src/workout/drafts", () => ({
  workoutDrafts: {
    read: mocks.readDraft,
    write: mocks.keepDraft,
    remove: mocks.removeDraft,
    markRejected: mocks.rejectDraft,
  },
}));
vi.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ sessionId: "session-1" }),
  router: { replace: mocks.replace },
}));
vi.mock("react-native", async (original) => ({
  ...(await original<typeof import("react-native")>()),
  Alert: { alert: mocks.alert },
  AppState: {
    addEventListener: (_event: string, listener: (state: string) => void) => {
      mocks.onAppState = listener;
      return { remove: vi.fn() };
    },
  },
}));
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
  styles: { row: {}, rowTitle: {}, body: {}, field: {} },
}));

import SessionScreen from "../../apps/mobile/src/app/session/[sessionId]";
import { RestTimer, remainingRest } from "../../apps/mobile/src/workout/rest-timer";

const state: {
  draft?: SetDraft;
  detail: ReturnType<typeof create<typeof GetWorkoutSessionDetailResponseSchema>>;
} = {
  detail: create(GetWorkoutSessionDetailResponseSchema),
};
function mount(child: ReactNode) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {child}
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.signal = new AbortController().signal;
  state.draft = undefined;
  state.detail = create(GetWorkoutSessionDetailResponseSchema, {
    sessionId: "session-1",
    userId: "athlete",
    planId: "plan-1",
    status: "IN_PROGRESS",
    sets: [
      {
        id: "set-1",
        exerciseId: "squat",
        setNumber: 1,
        targetReps: 8,
        actualReps: 9,
        weight: 20,
        rpe: 7,
        version: 4n,
      },
    ],
  });
  mocks.detail.mockImplementation(async () => state.detail);
  mocks.plan.mockResolvedValue(
    create(GetSessionPlanResponseSchema, {
      sessionPlan: {
        sessionPlanId: "plan-1",
        prescription: {
          mainExercises: [
            {
              exerciseId: "squat",
              exerciseName: "Squat",
              targetSets: 3,
              targetReps: 8,
              targetWeight: 20,
              restSetSec: 60,
              restExerciseSec: 120,
            },
          ],
        },
      },
    }),
  );
  mocks.readDraft.mockImplementation(async () => state.draft);
  mocks.keepDraft.mockImplementation(async (_userId: string, draft: SetDraft) => {
    state.draft = draft;
  });
  mocks.removeDraft.mockImplementation(async () => {
    state.draft = undefined;
  });
  mocks.write.mockImplementation(async ({ set, expectedVersion }) => {
    const saved = create(WorkoutSetDetailSchema, {
      ...set,
      id: "set-1",
      version: expectedVersion + 1n,
    });
    state.detail = create(GetWorkoutSessionDetailResponseSchema, {
      ...state.detail,
      sets: [
        ...state.detail.sets.filter(
          (item) => item.setNumber !== saved.setNumber || item.exerciseId !== saved.exerciseId,
        ),
        saved,
      ],
    });
    return create(LogWorkoutSetVersionedResponseSchema, {
      setLogId: "set-1",
      version: saved.version,
    });
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("mobile manual workout UI with synthetic contract data", () => {
  it("seeds edits from the saved set and writes its captured version", async () => {
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Edit set 1"));
    expect(screen.getByLabelText("Actual repetitions")).toHaveValue("9");
    fireEvent.change(screen.getByLabelText("Actual repetitions"), { target: { value: "12" } });
    fireEvent.click(screen.getByText("Save set changes"));
    await screen.findByText("12 reps · 20 kg · RPE 7");
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        set: expect.objectContaining({ actualReps: 12, setNumber: 1 }),
        expectedVersion: 4n,
      }),
      expect.anything(),
    );
    expect(state.draft).toBeUndefined();
  });
  it("keeps an edit draft and its version without sending a mutation", async () => {
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Edit set 1"));
    fireEvent.change(screen.getByLabelText("Actual repetitions"), { target: { value: "11" } });
    fireEvent.click(screen.getByText("Keep draft on this device"));
    await screen.findByText("Draft kept on this device. It has not been sent to the server.");
    expect(state.draft).toMatchObject({
      state: "draft",
      expectedVersion: 4n,
      request: { actualReps: 11 },
    });
    expect(mocks.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Discard local draft"));
    expect(mocks.removeDraft).not.toHaveBeenCalled();
    await act(async () => {
      const buttons = mocks.alert.mock.lastCall![2];
      await buttons.find((button: { text: string }) => button.text === "Discard draft").onPress();
    });
    await screen.findByText("Record set");
    expect(mocks.removeDraft).toHaveBeenCalledTimes(1);
    expect(state.detail.sets[0]!.actualReps).toBe(9);
  });
  it("preserves entered values and blocks a concurrent version from being overwritten", async () => {
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Edit set 1"));
    fireEvent.change(screen.getByLabelText("Actual repetitions"), { target: { value: "12" } });
    state.detail = create(GetWorkoutSessionDetailResponseSchema, {
      ...state.detail,
      sets: [{ ...state.detail.sets[0]!, actualReps: 10, version: 5n }],
    });
    fireEvent.click(screen.getByText("Save set changes"));
    await screen.findByText("This set changed on the server. Reload it before editing.");
    expect(mocks.write).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Actual repetitions")).toHaveValue("12");
  });
  it("locks an uncertain edit and offers reconciliation without automatic replay", async () => {
    mocks.write.mockRejectedValueOnce(new ConnectError("offline", Code.Unavailable));
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Edit set 1"));
    fireEvent.change(screen.getByLabelText("Actual repetitions"), { target: { value: "12" } });
    fireEvent.click(screen.getByText("Save set changes"));
    await screen.findByText("Check server for this set");
    expect(state.draft?.expectedVersion).toBe(4n);
    expect(screen.queryByText("Save set changes")).not.toBeInTheDocument();
    expect(mocks.write).toHaveBeenCalledTimes(1);
  });
  it("does not offer a manual edit for AI sets", async () => {
    state.detail.sets[0]!.formScore = 95;
    mount(<SessionScreen />);
    await screen.findByText("Record set");
    expect(screen.queryByText("Edit set 1")).not.toBeInTheDocument();
  });
});

describe("rest reminder", () => {
  it("uses a deadline when the app resumes instead of counting delayed timer ticks", () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const dismiss = vi.fn();
    mount(<RestTimer deadline={70_000} onDismiss={dismiss} />);
    expect(screen.getByText("1:00 rest remaining")).toBeInTheDocument();
    act(() => {
      vi.setSystemTime(75_000);
      mocks.onAppState!("active");
    });
    expect(screen.getByText("Rest finished. Continue when you feel ready.")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Continue training"));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
  it("rounds up partial seconds and never returns negative rest", () => {
    expect(remainingRest(10_100, 10_000)).toBe(1);
    expect(remainingRest(9_000, 10_000)).toBe(0);
  });
});
