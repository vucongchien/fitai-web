import { create } from "@bufbuild/protobuf";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { getOverviewDailyUsage, getOverviewUsage } from "@/features/admin/model/overview";
import { AdminOverview } from "@/features/admin/ui/admin-overview";
import { OverviewUsageChart } from "@/features/admin/ui/overview-usage-chart";
import { CoachingModelUsageRowSchema } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { NutritionModelUsageRowSchema } from "@/shared/api/gen/contracts/core/nutrition/v1/message/nutrition_messages_pb";

import { renderWithIntl } from "../support/intl";

it("toggles the total and feature lines independently", () => {
  const usage = getOverviewUsage(
    [
      create(CoachingModelUsageRowSchema, {
        day: "2026-12-05",
        feature: "INITIATE_4_WEEK",
        calls: 1n,
        callsWithUsage: 1n,
        inputTokens: 40n,
        outputTokens: 4n,
      }),
    ],
    new Date("2026-12-05T00:00:00Z"),
  );
  const emptyNutrition = getOverviewDailyUsage([], new Date("2026-12-05T00:00:00Z"));
  renderWithIntl(<OverviewUsageChart coaching={usage} nutrition={emptyNutrition} />);

  const total = screen.getByRole("button", { name: /Total Coaching tokens.*44/ });
  const plan = screen.getByRole("button", { name: /Tạo giáo án.*44/ });
  expect(total).toHaveAttribute("aria-pressed", "true");
  expect(screen.getAllByRole("button", { pressed: true })).toEqual([total, plan]);

  fireEvent.click(plan);
  expect(plan).toHaveAttribute("aria-pressed", "false");
  expect(total).toHaveAttribute("aria-pressed", "true");

  for (const line of screen.getAllByRole("button", { pressed: true })) {
    fireEvent.click(line);
  }
  expect(screen.getByText("Chọn một đường để xem biểu đồ.")).toBeInTheDocument();

  fireEvent.click(total);
  expect(screen.getAllByRole("button", { pressed: true })).toEqual([total]);
  expect(screen.queryByText("Chọn một đường để xem biểu đồ.")).not.toBeInTheDocument();
});

it("retains real Nutrition totals and its chart line when Coaching fails to load", () => {
  const nutrition = getOverviewDailyUsage(
    [
      create(NutritionModelUsageRowSchema, {
        day: "2026-12-05",
        feature: "DAILY_4_MEALS",
        calls: 3n,
        callsWithUsage: 2n,
        inputTokens: 64n,
        outputTokens: 12n,
      }),
    ],
    new Date("2026-12-05T00:00:00Z"),
  );
  renderWithIntl(
    <AdminOverview members={{ total: 10, locked: 1 }} usage={null} nutritionUsage={nutrition} />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Không tải được mức sử dụng Coaching");
  expect(screen.getByRole("link", { name: /Total Nutrition tokens 76/ })).toHaveAttribute(
    "href",
    "/admin/ai-usage?module=nutrition",
  );
  expect(screen.getByRole("link", { name: /AI Nutrition calls 3/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Dinh dưỡng.*76/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Total Coaching tokens/ })).not.toBeInTheDocument();
});
