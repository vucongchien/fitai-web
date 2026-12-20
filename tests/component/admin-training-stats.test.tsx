import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchAdminTrainingStats } from "@/features/admin/api/admin-user-training-service";
import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { TrainingStatsView } from "@/features/admin/ui/training-stats-view";
import {
  AdminGetTrainingStatsResponseSchema,
  TrainingDayStatsSchema,
} from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

import adminTraining from "../../messages/en/adminTraining.json";
import { openSelect } from "../support/select-field";

vi.mock("@/features/admin/api/admin-user-training-service", () => ({
  fetchAdminTrainingStats: vi.fn(),
}));
vi.mock("@/features/admin/ui/training-stats-charts", () => ({
  TrainingStatsCharts: () => <p>Daily charts</p>,
}));

type Day = { completed?: bigint; aborted?: bigint; anomalous?: bigint; inProgress?: bigint };

function statsResult(
  rangeDays: number,
  last: Day,
  top: [string, bigint][],
  names: [string, string][] | null,
) {
  const days = Array.from({ length: rangeDays }, (_, index) =>
    create(TrainingDayStatsSchema, {
      date: new Date(Date.UTC(2026, 11, 4 - rangeDays + 1 + index)).toISOString().slice(0, 10),
      ...(index === rangeDays - 1 ? last : {}),
    }),
  );
  return {
    stats: create(AdminGetTrainingStatsResponseSchema, {
      days,
      topExercises: top.map(([exerciseId, workoutCount]) => ({ exerciseId, workoutCount })),
      generatedAt: timestampFromDate(new Date("2026-12-04T03:00:00Z")),
    }),
    exerciseNames: names && new Map(names),
  };
}

function renderView() {
  return render(
    <NextIntlClientProvider locale="en" messages={{ adminTraining }} timeZone="Asia/Ho_Chi_Minh">
      <AdminQueryProvider>
        <TrainingStatsView />
      </AdminQueryProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("TrainingStatsView", () => {
  it("shows loading, then period completion and ranked exercises with catalog links", async () => {
    vi.mocked(fetchAdminTrainingStats).mockResolvedValue(
      statsResult(
        7,
        { completed: 3n, aborted: 1n, inProgress: 2n },
        [
          ["squat", 4n],
          ["press", 2n],
          ["deleted-exercise", 1n],
        ],
        [
          ["squat", "Squat"],
          ["press", "Bench Press"],
        ],
      ),
    );
    renderView();

    expect(screen.getByRole("status").textContent).toContain("Loading training statistics");
    expect(await screen.findByText("Daily charts")).toBeTruthy();
    expect(fetchAdminTrainingStats).toHaveBeenCalledWith(7);

    const completion = screen.getByRole("region", { name: "Completion rate" });
    expect(within(completion).getByText("Period completion rate").nextSibling?.textContent).toBe(
      "75%",
    );
    expect(within(completion).getByText("Sessions in period").nextSibling?.textContent).toBe("6");

    const top = screen.getByRole("region", { name: "Top exercises by plays" });
    expect(within(top).getByRole("link", { name: "Squat" }).getAttribute("href")).toBe(
      "/admin/exercises/squat",
    );
    expect(within(top).getByText("4 plays")).toBeTruthy();
    expect(within(top).getByText("1 play")).toBeTruthy();
    expect(within(top).getByText("deleted-exercise")).toBeTruthy();
    expect(within(top).queryByRole("link", { name: "deleted-exercise" })).toBeNull();
    expect(screen.getByText(/Updated .* \(Vietnam time\)/)).toBeTruthy();
  });

  it("reports a failed first load instead of empty statistics and recovers on retry", async () => {
    vi.mocked(fetchAdminTrainingStats)
      .mockRejectedValueOnce(new Error("Database unavailable"))
      .mockResolvedValueOnce(
        statsResult(7, { completed: 1n }, [["squat", 1n]], [["squat", "Squat"]]),
      );
    renderView();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not load training statistics.");
    expect(screen.queryByText("No workout sessions started in this period.")).toBeNull();

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Squat" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the counts and offers a retry when exercise names cannot be read", async () => {
    vi.mocked(fetchAdminTrainingStats)
      .mockResolvedValueOnce(statsResult(7, { completed: 1n }, [["squat", 2n]], null))
      .mockResolvedValueOnce(
        statsResult(7, { completed: 1n }, [["squat", 2n]], [["squat", "Squat"]]),
      );
    renderView();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not load exercise names.");
    const top = screen.getByRole("region", { name: "Top exercises by plays" });
    expect(within(top).getByText("squat")).toBeTruthy();
    expect(within(top).getByText("2 plays")).toBeTruthy();

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Squat" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows empty states when the period has no sessions or sets", async () => {
    vi.mocked(fetchAdminTrainingStats).mockResolvedValue(statsResult(7, {}, [], []));
    renderView();

    expect(await screen.findByText("No workout sessions started in this period.")).toBeTruthy();
    expect(screen.getByText("No exercise sets were logged in this period.")).toBeTruthy();
    expect(screen.queryByText("Daily charts")).toBeNull();
  });

  it("loads the 30-day period when the admin switches range", async () => {
    vi.mocked(fetchAdminTrainingStats).mockImplementation(async (rangeDays) =>
      statsResult(rangeDays, { completed: 1n }, [], []),
    );
    renderView();
    await screen.findByText("Daily charts");

    fireEvent.click(screen.getByRole("radio", { name: "30 days" }));

    await waitFor(() => expect(fetchAdminTrainingStats).toHaveBeenLastCalledWith(30));
    await screen.findByRole("button", { name: /^Sessions for the selected day:/ });
    const menu = openSelect("Sessions for the selected day");
    await waitFor(() =>
      expect(menu.getAllByRole("menuitemradio", { hidden: true })).toHaveLength(30),
    );
  });
});
