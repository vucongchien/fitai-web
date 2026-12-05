import { create } from "@bufbuild/protobuf";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchCoachingModelUsage } from "@/features/admin/api/coaching-model-usage";
import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { CoachingModelUsageView } from "@/features/admin/ui/coaching-model-usage-view";
import { AdminGetCoachingModelUsageResponseSchema } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

vi.mock("@/features/admin/api/coaching-model-usage", () => ({ fetchCoachingModelUsage: vi.fn() }));

const usage = vi.mocked(fetchCoachingModelUsage);

function showUsage() {
  render(
    <AdminQueryProvider>
      <CoachingModelUsageView />
    </AdminQueryProvider>,
  );
}

describe("coaching model usage", () => {
  beforeEach(() => {
    usage.mockReset();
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
    expect(screen.getByText("2 / 4 lượt có dữ liệu token")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "groq" } });
    expect(within(table).queryByText("gemini")).not.toBeInTheDocument();
    expect(screen.getByText("0 / 1 lượt có dữ liệu token")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Tính năng"), { target: { value: "INITIATE_4_WEEK" } });
    expect(screen.getByText("Không có dữ liệu khớp bộ lọc.")).toBeInTheDocument();
  });

  it("shows loading and a retry on RPC failure, then reloads in the selected range", async () => {
    usage.mockRejectedValueOnce(new Error("unavailable"));
    usage.mockResolvedValue(create(AdminGetCoachingModelUsageResponseSchema));
    showUsage();
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải");
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được");
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(
      await screen.findByText("Chưa ghi nhận lượt gọi Coaching trong kỳ này."),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Khoảng ngày"), { target: { value: "30" } });
    expect(
      await screen.findByText("Chưa ghi nhận lượt gọi Coaching trong kỳ này."),
    ).toBeInTheDocument();
    expect(usage.mock.calls.map(([range]) => range)).toEqual([7, 7, 30]);
  });
});
