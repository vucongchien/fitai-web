import { create } from "@bufbuild/protobuf";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchCoachingModelUsage,
  fetchNutritionModelUsage,
} from "@/features/admin/api/model-usage";
import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { ModelUsageView } from "@/features/admin/ui/model-usage-view";
import { AdminGetCoachingModelUsageResponseSchema } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { AdminGetNutritionModelUsageResponseSchema } from "@/shared/api/gen/contracts/core/nutrition/v1/message/nutrition_messages_pb";

import { IntlTestProvider } from "../support/intl";

vi.mock("@/features/admin/api/model-usage", () => ({
  fetchCoachingModelUsage: vi.fn(),
  fetchNutritionModelUsage: vi.fn(),
}));

const usage = vi.mocked(fetchCoachingModelUsage);
const nutrition = vi.mocked(fetchNutritionModelUsage);

function showUsage() {
  render(
    <IntlTestProvider>
      <AdminQueryProvider>
        <ModelUsageView />
      </AdminQueryProvider>
    </IntlTestProvider>,
  );
}

describe("admin model usage", () => {
  beforeEach(() => {
    usage.mockReset();
    nutrition.mockReset();
  });

  it("shows measured counts, lets the admin filter by model and handles unreported token counts", async () => {
    usage.mockResolvedValue(
      create(AdminGetCoachingModelUsageResponseSchema, {
        rows: [
          {
            day: "2026-12-05",
            model: "gemini",
            feature: "INITIATE_4_WEEK",
            calls: 3n,
            callsWithUsage: 2n,
            inputTokens: 308n,
            outputTokens: 18n,
          },
          {
            day: "2026-12-04",
            model: "groq",
            feature: "SUGGEST_AD_HOC_SESSION",
            calls: 1n,
            callsWithUsage: 0n,
          },
        ],
      }),
    );

    showUsage();
    const table = await screen.findByRole("table");
    expect(usage).toHaveBeenCalledWith(7);
    expect(within(table).getByText("308")).toBeInTheDocument();
    expect(within(table).getByText("18")).toBeInTheDocument();
    expect(within(table).getAllByText("—")).toHaveLength(2);
    expect(screen.getByText("2 / 4 calls with token data")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "groq" } });
    expect(within(table).queryByText("gemini")).not.toBeInTheDocument();
    expect(screen.getByText("0 / 1 calls with token data")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Feature"), { target: { value: "INITIATE_4_WEEK" } });
    expect(screen.getByText("No data matching filter.")).toBeInTheDocument();
  });

  it("shows loading and a retry on RPC failure, then reloads in the selected range", async () => {
    usage.mockRejectedValueOnce(new Error("unavailable"));
    usage.mockResolvedValue(create(AdminGetCoachingModelUsageResponseSchema));
    showUsage();
    expect(screen.getByRole("status")).toHaveTextContent("Loading metrics");
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByText("No calls recorded Coaching in this period."),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Date Range"), { target: { value: "30" } });
    expect(
      await screen.findByText("No calls recorded Coaching in this period."),
    ).toBeInTheDocument();
    expect(usage.mock.calls.map(([range]) => range)).toEqual([7, 7, 30]);
  });

  it("loads and retries Nutrition separately, then shows provider counts per feature", async () => {
    usage.mockResolvedValue(create(AdminGetCoachingModelUsageResponseSchema));
    nutrition.mockRejectedValueOnce(new Error("unavailable"));
    nutrition.mockResolvedValue(
      create(AdminGetNutritionModelUsageResponseSchema, {
        rows: [
          {
            day: "2026-12-05",
            model: "gemini",
            feature: "DAILY_4_MEALS",
            calls: 3n,
            callsWithUsage: 2n,
            inputTokens: 64n,
            outputTokens: 12n,
          },
        ],
      }),
    );
    showUsage();
    fireEvent.change(screen.getByLabelText("AI Group"), { target: { value: "nutrition" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được số liệu Dinh dưỡng");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    const table = await screen.findByRole("table");
    expect(within(table).getByText("Tạo thực đơn")).toBeInTheDocument();
    expect(within(table).getByText("64")).toBeInTheDocument();
    expect(within(table).getByText("12")).toBeInTheDocument();
    expect(screen.getByText("2 / 3 calls with token data")).toBeInTheDocument();
    expect(nutrition.mock.calls).toEqual([[7], [7]]);
    expect(usage).toHaveBeenCalledTimes(1);
  });
});
