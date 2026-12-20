import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SetDraft } from "../../apps/mobile/src/workout/manual-session";
import {
  CreateAdhocSessionPlanResponseSchema,
  GetSessionPlanResponseSchema,
  SuggestAdHocSessionResponseSchema,
} from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  GetWorkoutSessionDetailResponseSchema,
  LogWorkoutSetRequestSchema,
  LogWorkoutSetVersionedResponseSchema,
  WorkoutSetDetailSchema,
} from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import {
  BodySide,
  InjurySeverity,
  JointRegion,
} from "../../src/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import {
  GetInjuryHistoryResponseSchema,
  ReportInjuryResponseSchema,
} from "../../src/shared/api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";

const mocks = vi.hoisted(() => ({
  detail: vi.fn(),
  plan: vi.fn(),
  write: vi.fn(),
  complete: vi.fn(),
  abort: vi.fn(),
  reportInjury: vi.fn(),
  history: vi.fn(),
  suggest: vi.fn(),
  savePlan: vi.fn(),
  readRest: vi.fn(),
  writeRest: vi.fn(),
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
vi.mock("../../apps/mobile/src/workout/camera-checkpoints", () => ({
  cameraCheckpoints: {
    remove: vi.fn(async () => {}),
    clearSession: vi.fn(async () => {}),
    latestForSession: vi.fn(async () => undefined),
  },
}));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ userId: "athlete", sessionKey: "athlete:1", accountSignal: mocks.signal }),
  useClients: () => ({
    workouts: {
      getWorkoutSessionDetail: mocks.detail,
      logWorkoutSetVersioned: mocks.write,
      completeWorkoutSession: mocks.complete,
      abortWorkoutSession: mocks.abort,
    },
    coaching: {
      getSessionPlan: mocks.plan,
      suggestAdHocSession: mocks.suggest,
      createAdhocSessionPlan: mocks.savePlan,
    },
    profile: { reportInjury: mocks.reportInjury, getInjuryHistory: mocks.history },
  }),
}));
vi.mock("../../apps/mobile/src/ui/choice", () => ({
  Choice: ({ label, onPress }: { label: string; onPress(): void }) => (
    <button onClick={onPress}>{label}</button>
  ),
  Choices: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../apps/mobile/src/workout/drafts", () => ({
  workoutDrafts: {
    read: mocks.readDraft,
    write: mocks.keepDraft,
    remove: mocks.removeDraft,
    markRejected: mocks.rejectDraft,
    readRest: mocks.readRest,
    writeRest: mocks.writeRest,
  },
}));
vi.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ sessionId: "session-1" }),
  router: { replace: mocks.replace },
}));
vi.mock("react-native", async (original) => ({
  ...(await original<typeof import("react-native")>()),
  Alert: { alert: mocks.alert },
  Modal: ({ children }: { children: ReactNode }) => <div role="dialog">{children}</div>,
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

import CoachWorkout from "../../apps/mobile/src/app/adhoc-ai";
import SessionScreen from "../../apps/mobile/src/app/session/[sessionId]";
import { RestTimer, remainingRest } from "../../apps/mobile/src/workout/rest-timer";
import { TimedSetField } from "../../apps/mobile/src/workout/timed-set-field";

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
  mocks.readRest.mockResolvedValue(undefined);
  mocks.writeRest.mockResolvedValue(undefined);
  mocks.keepDraft.mockImplementation(async (_userId: string, draft: SetDraft) => {
    state.draft = draft;
  });
  mocks.removeDraft.mockImplementation(async () => {
    state.draft = undefined;
  });
  mocks.write.mockImplementation(async ({ set, expectedVersion }) => {
    const previous = state.detail.sets.find(
      (item) => item.setNumber === set.setNumber && item.exerciseId === set.exerciseId,
    );
    const saved = create(WorkoutSetDetailSchema, {
      ...set,
      id: previous?.id ?? `set-${set.exerciseId}-${set.setNumber}`,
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
      setLogId: saved.id,
      version: saved.version,
    });
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("mobile manual workout UI with synthetic contract data", () => {
  it("cancels a pain report or stops the workout with its reason and clears the saved rest", async () => {
    mocks.abort.mockImplementation(async () => {
      state.detail = create(GetWorkoutSessionDetailResponseSchema, {
        ...state.detail,
        status: "ABORTED",
      });
    });
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Report pain"));
    fireEvent.click(screen.getByText("Cancel"));
    expect(mocks.abort).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Report pain"));
    fireEvent.click(screen.getByText("Report pain and stop"));
    await screen.findByText("View session result");
    expect(mocks.abort).toHaveBeenCalledExactlyOnceWith(
      { sessionId: "session-1", reason: "pain" },
      { signal: mocks.signal },
    );
    expect(mocks.writeRest).toHaveBeenCalledWith("athlete", "session-1", undefined, mocks.signal);
    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/summary/[sessionId]",
      params: { sessionId: "session-1", pain: "none" },
    });
    expect(mocks.reportInjury).not.toHaveBeenCalled();
  });

  it("saves the chosen injury only after stopping and confirms it in the account history", async () => {
    mocks.abort.mockImplementation(async () => {
      state.detail = create(GetWorkoutSessionDetailResponseSchema, {
        ...state.detail,
        status: "ABORTED",
      });
    });
    mocks.reportInjury.mockResolvedValue(
      create(ReportInjuryResponseSchema, {
        success: true,
        injuryId: "injury-1",
      }),
    );
    mocks.history.mockResolvedValue(
      create(GetInjuryHistoryResponseSchema, {
        userId: "athlete",
        injuries: [{ injuryId: "injury-1" }],
      }),
    );
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Report pain"));
    fireEvent.click(screen.getByText("Knee"));
    fireEvent.click(screen.getByText("Left"));
    fireEvent.change(screen.getByLabelText("Injury notes (optional)"), {
      target: { value: "  Pain during squats  " },
    });
    fireEvent.click(screen.getByText("Stop and save injury"));
    await screen.findByText("View session result");
    expect(mocks.reportInjury).toHaveBeenCalledExactlyOnceWith(
      {
        region: JointRegion.KNEE,
        side: BodySide.LEFT,
        severity: InjurySeverity.MODERATE,
        notes: "Pain during squats",
      },
      expect.objectContaining({ signal: mocks.signal }),
    );
    expect(mocks.abort.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.reportInjury.mock.invocationCallOrder[0]!,
    );
    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/summary/[sessionId]",
      params: { sessionId: "session-1", pain: "saved" },
    });
  });

  it("keeps the pain report open when stopping is unconfirmed", async () => {
    mocks.abort.mockRejectedValue(new ConnectError("disconnected", Code.Unavailable));
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Report pain"));
    fireEvent.click(screen.getByText("Report pain and stop"));
    expect(await screen.findByText(/session has not ended/)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.reportInjury).not.toHaveBeenCalled();
  });

  it("restores a live rest deadline and saves the extension without resetting elapsed time", async () => {
    const deadline = Date.now() + 42_000;
    mocks.readRest.mockResolvedValue(deadline);
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Add 10 seconds"));
    expect(screen.getByText(/0:5[12] rest remaining/)).toBeInTheDocument();
    expect(mocks.writeRest).toHaveBeenCalledWith(
      "athlete",
      "session-1",
      deadline + 10_000,
      mocks.signal,
    );
    fireEvent.click(screen.getByText("Skip rest"));
    expect(screen.queryByText("Skip rest")).not.toBeInTheDocument();
    expect(mocks.writeRest).toHaveBeenLastCalledWith(
      "athlete",
      "session-1",
      undefined,
      mocks.signal,
    );
  });

  it("does not revive a rest that ended while the app was closed", async () => {
    mocks.readRest.mockResolvedValue(Date.now() - 1000);
    mount(<SessionScreen />);
    await screen.findByText("Squat · Set 2");
    await waitFor(() => expect(mocks.readRest).toHaveBeenCalled());
    expect(screen.queryByText("Add 10 seconds")).not.toBeInTheDocument();
    expect(screen.queryByText(/rest remaining/)).not.toBeInTheDocument();
  });

  it("suggests the next phase and starts the prescribed rest after confirming the final set", async () => {
    mocks.plan.mockResolvedValue(
      create(GetSessionPlanResponseSchema, {
        sessionPlan: {
          sessionPlanId: "plan-1",
          prescription: {
            warmUps: [
              {
                exerciseId: "squat",
                exerciseName: "Squat",
                targetSets: 2,
                targetReps: 8,
                restExerciseSec: 45,
              },
            ],
            mainExercises: [
              { exerciseId: "push-up", exerciseName: "Push-up", targetSets: 2, targetReps: 10 },
            ],
          },
        },
      }),
    );
    mount(<SessionScreen />);
    await screen.findByText("Squat · Set 2");
    expect(screen.getByLabelText("Actual repetitions")).toHaveValue("");
    fireEvent.click(screen.getByText("Record set"));
    expect(mocks.write).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Actual repetitions"), { target: { value: "6" } });
    fireEvent.click(screen.getByText("Record set"));
    await screen.findByText("Push-up · Set 1");
    expect(screen.getByText(/0:4[45] rest remaining/)).toBeInTheDocument();
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        set: expect.objectContaining({ exerciseId: "squat", setNumber: 2, actualReps: 6, rpe: 0 }),
      }),
      expect.anything(),
    );
  });
  it("requires a new explicit action after a server overload warning", async () => {
    mocks.complete.mockRejectedValueOnce(
      new ConnectError(
        "training load exceeds 250% of recent average; user confirmation required",
        Code.FailedPrecondition,
      ),
    );
    mocks.complete.mockImplementationOnce(async () => {
      state.detail = create(GetWorkoutSessionDetailResponseSchema, {
        ...state.detail,
        status: "COMPLETED",
      });
    });
    mount(<SessionScreen />);
    fireEvent.click(await screen.findByText("Finish workout"));
    await act(async () => {
      const choices = mocks.alert.mock.calls.at(-1)?.[2] as { onPress?: () => void }[];
      choices[1].onPress?.();
    });
    const confirm = await screen.findByText("Confirm and finish workout");
    expect(mocks.complete).toHaveBeenCalledExactlyOnceWith(
      { sessionId: "session-1", confirmOverload: undefined },
      expect.anything(),
    );
    expect(mocks.replace).not.toHaveBeenCalled();
    fireEvent.click(confirm);
    await screen.findByText("View session result");
    expect(mocks.complete).toHaveBeenLastCalledWith(
      { sessionId: "session-1", confirmOverload: true },
      expect.anything(),
    );
    expect(mocks.replace).toHaveBeenCalledOnce();
  });
  it("keeps a tracked draft without rendering an unknown form score", async () => {
    state.draft = {
      state: "draft",
      expectedVersion: 0n,
      request: create(LogWorkoutSetRequestSchema, {
        sessionId: "session-1",
        exerciseId: "squat",
        setNumber: 2,
        actualReps: 6,
        targetReps: 8,
        weight: 20,
        cameraAngle: "side",
      }),
    };
    mount(<SessionScreen />);
    const label = await screen.findByText(/Saved camera result/);
    expect(label).not.toHaveTextContent("Form");
    expect(screen.getByLabelText("Actual repetitions")).toHaveValue("6");
    expect(mocks.write).not.toHaveBeenCalled();
  });

  it("seeds edits from the saved set and writes its captured version", async () => {
    state.detail.sets[0]!.cameraAngle = "front";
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

it("extends the timed set target while preserving measured time and stops at that target", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
  function TimedSet() {
    const [value, setValue] = useState("0");
    const [running, setRunning] = useState(false);
    return (
      <>
        <TimedSetField
          targetSeconds={3}
          value={value}
          onChange={setValue}
          onRunning={setRunning}
          disabled={false}
        />
        <button disabled={running}>Save duration</button>
      </>
    );
  }
  mount(<TimedSet />);
  fireEvent.click(screen.getByText("Start / resume timer"));
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(screen.getByText(/0:01 remaining/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("Add 10 seconds to this set"));
  expect(screen.getByText(/0:11 remaining/)).toBeInTheDocument();
  expect(screen.getByLabelText("Actual duration (seconds)")).toHaveValue("2");
  act(() => {
    vi.advanceTimersByTime(12_000);
  });
  expect(screen.getByText("Target time reached.")).toBeInTheDocument();
  expect(screen.getByLabelText("Actual duration (seconds)")).toHaveValue("13");
  expect(screen.getByText("Save duration")).toBeEnabled();
});

describe("rest reminder", () => {
  it("uses a deadline when the app resumes instead of counting delayed timer ticks", () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const change = vi.fn();
    mount(<RestTimer deadline={70_000} onChange={change} />);
    expect(screen.getByText("1:00 rest remaining")).toBeInTheDocument();
    act(() => {
      vi.setSystemTime(75_000);
      mocks.onAppState!("active");
    });
    expect(screen.getByText("Rest finished. Continue when you feel ready.")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Add 10 seconds"));
    expect(change).toHaveBeenCalledWith(85_000);
    fireEvent.click(screen.getByText("Continue training"));
    expect(change).toHaveBeenLastCalledWith(undefined);
  });
  it("rounds up partial seconds and never returns negative rest", () => {
    expect(remainingRest(10_100, 10_000)).toBe(1);
    expect(remainingRest(9_000, 10_000)).toBe(0);
  });
});

describe("mobile AI workout review", () => {
  it("validates edits and saves the reordered prescription by phase", async () => {
    const prescription = {
      warmUps: [{ exerciseId: "hold", targetSets: 1, durationSeconds: 45 }],
      mainExercises: [
        { exerciseId: "squat", exerciseName: "Squat", targetSets: 3, targetReps: 8, targetRpe: 6 },
        { exerciseId: "press", exerciseName: "Press", targetSets: 3, targetReps: 10 },
      ],
    };
    mocks.suggest.mockResolvedValue(create(SuggestAdHocSessionResponseSchema, { prescription }));
    mocks.savePlan.mockResolvedValue(
      create(CreateAdhocSessionPlanResponseSchema, {
        sessionPlan: { sessionPlanId: "new-plan", userId: "athlete", prescription },
      }),
    );
    mount(<CoachWorkout />);
    fireEvent.change(screen.getByLabelText("What would you like to train?"), {
      target: { value: "Strength" },
    });
    fireEvent.click(screen.getByText("Suggest a workout"));
    fireEvent.click(await screen.findByText("Edit Squat"));
    fireEvent.change(screen.getByLabelText("Sets"), { target: { value: "11" } });
    fireEvent.click(screen.getByText("Save & review this workout"));
    expect(await screen.findByText(/Sets must be between 1 and 10/)).toBeInTheDocument();
    expect(mocks.savePlan).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Sets"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Weight (kg)"), { target: { value: "22,5" } });
    fireEvent.change(screen.getByLabelText("Rest before next exercise (seconds)"), {
      target: { value: "90" },
    });
    fireEvent.click(screen.getByText("Move Squat down"));
    fireEvent.click(screen.getByText("Save & review this workout"));
    expect(mocks.savePlan).toHaveBeenCalledExactlyOnceWith(
      {
        prescription: expect.objectContaining({
          warmUps: [expect.objectContaining({ exerciseId: "hold", durationSeconds: 45 })],
          mainExercises: [
            expect.objectContaining({ exerciseId: "press", targetReps: 10 }),
            expect.objectContaining({
              exerciseId: "squat",
              targetSets: 4,
              targetReps: 8,
              targetRpe: 6,
              targetWeight: 22.5,
              restExerciseSec: 90,
            }),
          ],
        }),
      },
      expect.anything(),
    );
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith({
        pathname: "/plan/[planId]",
        params: { planId: "new-plan" },
      }),
    );
  });
});
