import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AdhocScreen from "../../apps/mobile/src/app/adhoc";
import { Injuries } from "../../apps/mobile/src/profile/injuries";
import { CreateAdhocSessionPlanResponseSchema } from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  SearchExercisesResponseSchema,
  ExerciseMeasurementType,
} from "../../src/shared/api/gen/contracts/supporting/exercise/v1/message/exercise_messages_pb";
import {
  JointRegion,
  BodySide,
  InjurySeverity,
} from "../../src/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import {
  GetInjuryHistoryResponseSchema,
  ReportInjuryResponseSchema,
  RecoverInjuryResponseSchema,
} from "../../src/shared/api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";

const mocks = vi.hoisted(() => ({
  catalog: vi.fn(),
  plan: vi.fn(),
  history: vi.fn(),
  report: vi.fn(),
  recover: vi.fn(),
  replace: vi.fn(),
  alert: vi.fn(),
  reloaded: vi.fn(),
  account: new AbortController(),
}));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({
    userId: "athlete",
    sessionKey: "athlete:1",
    accountSignal: mocks.account.signal,
  }),
  useClients: () => ({
    exercises: { searchExercises: mocks.catalog },
    coaching: { createAdhocSessionPlan: mocks.plan },
    profile: {
      getInjuryHistory: mocks.history,
      reportInjury: mocks.report,
      recoverInjury: mocks.recover,
    },
  }),
}));
vi.mock("expo-router", () => ({ router: { replace: mocks.replace } }));
vi.mock("react-native", () => ({
  View: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Alert: { alert: mocks.alert },
}));
vi.mock("../../apps/mobile/src/ui/primitives", () => ({
  Body: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  Loading: ({ label }: { label: string }) => <p>{label}</p>,
  ErrorMessage: ({ children }: { children: ReactNode }) => <p role="alert">{children}</p>,
  styles: {},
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
        aria-label={label}
        value={value}
        disabled={editable === false}
        onChange={(event) => onChangeText(event.target.value)}
      />
    </label>
  ),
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
}));
vi.mock("../../apps/mobile/src/ui/list-screen", () => ({
  ListScreen: ({
    title,
    children,
    data,
    renderItem,
    ListEmptyComponent,
  }: {
    title: string;
    children: ReactNode;
    data: unknown[];
    renderItem(value: { item: unknown }): ReactNode;
    ListEmptyComponent: ReactNode;
  }) => (
    <section>
      <h1>{title}</h1>
      {children}
      {data.length
        ? data.map((item, index) => <div key={index}>{renderItem({ item })}</div>)
        : ListEmptyComponent}
    </section>
  ),
}));
vi.mock("../../apps/mobile/src/ui/choice", () => ({
  Choices: ({ title, children }: { title: string; children: ReactNode }) => (
    <fieldset>
      <legend>{title}</legend>
      {children}
    </fieldset>
  ),
  Choice: ({
    label,
    selected,
    role = "checkbox",
    onPress,
  }: {
    label: string;
    selected: boolean;
    role?: string;
    onPress(): void;
  }) => (
    <button role={role} aria-checked={selected} onClick={onPress}>
      {label}
    </button>
  ),
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.account = new AbortController();
  mocks.catalog.mockResolvedValue(
    create(SearchExercisesResponseSchema, {
      totalCount: 1,
      exercises: [{ id: "press", name: "Press", measurementType: ExerciseMeasurementType.REPS }],
    }),
  );
  mocks.plan.mockResolvedValue(
    create(CreateAdhocSessionPlanResponseSchema, {
      sessionPlan: {
        userId: "athlete",
        sessionPlanId: "new-plan",
        prescription: { mainExercises: [{ exerciseId: "press" }] },
      },
    }),
  );
  mocks.history.mockResolvedValue(create(GetInjuryHistoryResponseSchema, { userId: "athlete" }));
  mocks.report.mockResolvedValue(
    create(ReportInjuryResponseSchema, { success: true, injuryId: "injury" }),
  );
  mocks.recover.mockResolvedValue(create(RecoverInjuryResponseSchema, { success: true }));
});
afterEach(cleanup);
function show(child: ReactNode) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      {child}
    </QueryClientProvider>,
  );
}
async function reportForm() {
  show(<Injuries onReloaded={mocks.reloaded} />);
  const button = await screen.findByText("Report an injury");
  await waitFor(() => expect(button).not.toBeDisabled());
  fireEvent.click(button);
  fireEvent.click(screen.getByRole("radio", { name: "Shoulder" }));
  fireEvent.change(screen.getByLabelText("Injury notes"), {
    target: { value: "Keep this report" },
  });
}
const injury = {
  injuryId: "injury",
  region: JointRegion.SHOULDER,
  side: BodySide.BOTH,
  severity: InjurySeverity.MILD,
  notes: "Keep this report",
};

describe("workout builder flow", () => {
  it("opens only a confirmed owned plan", async () => {
    show(<AdhocScreen />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Press" }));
    fireEvent.click(screen.getByText("Review workout"));
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith({
        pathname: "/plan/[planId]",
        params: { planId: "new-plan" },
      }),
    );
    expect(mocks.plan.mock.calls[0][0]).toEqual({ exerciseIds: ["press"] });
  });
  it("locks on a foreign or missing plan acknowledgment", async () => {
    mocks.plan.mockResolvedValue(
      create(CreateAdhocSessionPlanResponseSchema, {
        sessionPlan: { userId: "other", sessionPlanId: "foreign" },
      }),
    );
    show(<AdhocScreen />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Press" }));
    fireEvent.click(screen.getByText("Review workout"));
    await screen.findByRole("alert");
    expect(screen.getByText("Review workout")).toBeDisabled();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.plan).toHaveBeenCalledTimes(1);
  });
  it("retains choices and does not replay a lost creation response", async () => {
    mocks.plan.mockRejectedValue(new ConnectError("Lost", Code.Unavailable));
    show(<AdhocScreen />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Press" }));
    fireEvent.click(screen.getByText("Review workout"));
    await screen.findByRole("alert");
    expect(screen.getByRole("checkbox", { name: "Press" })).toBeChecked();
    expect(mocks.plan).toHaveBeenCalledTimes(1);
  });
});

describe("injury history flow", () => {
  it("confirms the saved injury by reading the account history", async () => {
    await reportForm();
    mocks.history.mockResolvedValue(
      create(GetInjuryHistoryResponseSchema, { userId: "athlete", injuries: [injury] }),
    );
    fireEvent.click(screen.getByText("Save injury report"));
    expect(await screen.findByText("Your injury history has been updated.")).toBeInTheDocument();
    expect(mocks.report.mock.calls[0][0]).toEqual({
      region: JointRegion.SHOULDER,
      side: BodySide.BOTH,
      severity: InjurySeverity.MILD,
      notes: "Keep this report",
    });
    expect(screen.queryByLabelText("Injury notes")).not.toBeInTheDocument();
  });
  it("keeps an uncertain report and preserves it after a failed reload", async () => {
    mocks.report.mockRejectedValue(new ConnectError("Lost", Code.Unavailable));
    await reportForm();
    fireEvent.click(screen.getByText("Save injury report"));
    await screen.findByRole("alert");
    mocks.history.mockRejectedValue(new ConnectError("Offline", Code.Unavailable));
    fireEvent.click(screen.getByText("Reload history & discard unsent report"));
    await waitFor(() =>
      expect(screen.getByText("Your injury history could not be loaded.")).toBeInTheDocument(),
    );
    expect(screen.getByLabelText("Injury notes")).toHaveValue("Keep this report");
    expect(mocks.reloaded).not.toHaveBeenCalled();
    expect(mocks.report).toHaveBeenCalledTimes(1);
  });
  it("does not expose foreign-account history or enable writes", async () => {
    mocks.history.mockResolvedValue(
      create(GetInjuryHistoryResponseSchema, { userId: "other", injuries: [injury] }),
    );
    show(<Injuries onReloaded={mocks.reloaded} />);
    await screen.findByRole("alert");
    expect(screen.queryByText("Keep this report")).not.toBeInTheDocument();
    expect(screen.getByText("Report an injury")).toBeDisabled();
  });
  it("requires recovery confirmation and persisted read-back", async () => {
    mocks.history.mockResolvedValue(
      create(GetInjuryHistoryResponseSchema, { userId: "athlete", injuries: [injury] }),
    );
    show(<Injuries onReloaded={mocks.reloaded} />);
    fireEvent.click(await screen.findByText("Mark recovered"));
    expect(mocks.recover).not.toHaveBeenCalled();
    mocks.history.mockResolvedValue(
      create(GetInjuryHistoryResponseSchema, {
        userId: "athlete",
        injuries: [{ ...injury, isRecovered: true, recoveredAt: "2026-12-02" }],
      }),
    );
    await act(async () =>
      mocks.alert.mock.calls[0][2]
        .find((button: { text: string }) => button.text === "Mark recovered")
        .onPress(),
    );
    expect(await screen.findByText("Your injury history has been updated.")).toBeInTheDocument();
    expect(screen.queryByText("Mark recovered")).not.toBeInTheDocument();
    expect(mocks.recover).toHaveBeenCalledTimes(1);
  });
});
