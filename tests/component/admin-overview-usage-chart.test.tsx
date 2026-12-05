import { create } from "@bufbuild/protobuf";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { getOverviewUsage } from "@/features/admin/model/overview";
import { OverviewUsageChart } from "@/features/admin/ui/overview-usage-chart";
import { CoachingModelUsageRowSchema } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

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
  render(<OverviewUsageChart {...usage} />);

  const total = screen.getByRole("button", { name: /Tổng token.*44/ });
  const plan = screen.getByRole("button", { name: /Tạo giáo án.*44/ });
  expect(total).toHaveAttribute("aria-pressed", "true");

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
