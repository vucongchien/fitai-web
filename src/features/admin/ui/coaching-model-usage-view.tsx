"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useState } from "react";

import { fetchCoachingModelUsage } from "@/features/admin/api/coaching-model-usage";
import {
  coachingFeatureLabel,
  summarizeCoachingUsage,
} from "@/features/admin/model/coaching-usage-summary";
import type { CoachingModelUsageRow } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { Button } from "@/shared/ui/button";

const selectClass =
  "min-h-10 w-full rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]";
const panelClass =
  "rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]";
const formatNumber = new Intl.NumberFormat("vi-VN");
const formatDate = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeZone: "UTC" });
function tokenLabel(tokens: bigint, callsWithUsage: bigint) {
  return callsWithUsage > 0n ? formatNumber.format(tokens) : "—";
}

export function CoachingModelUsageView() {
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const report = useQuery({
    queryKey: ["admin", "coaching-model-usage", rangeDays],
    queryFn: () => fetchCoachingModelUsage(rangeDays),
    retry: false,
    staleTime: 30_000,
  });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--color-text)] md:text-3xl">
            AI &amp; Token
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Lượt gọi model và token thực tế của Coaching theo ngày, giờ Việt Nam.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-xs font-medium text-[var(--color-text-muted)]">
            Khoảng ngày
            <select
              className={selectClass}
              value={rangeDays}
              onChange={(event) => setRangeDays(event.currentTarget.value === "30" ? 30 : 7)}
            >
              <option value={7}>7 ngày</option>
              <option value={30}>30 ngày</option>
            </select>
          </label>
          {report.data && !report.isError && (
            <Button
              type="button"
              variant="secondary"
              loading={report.isFetching}
              onClick={() => void report.refetch()}
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Tải lại
            </Button>
          )}
        </div>
      </header>

      {report.isPending && (
        <div role="status" className={`${panelClass} p-5 text-sm text-[var(--color-text-muted)]`}>
          Đang tải số liệu Coaching…
        </div>
      )}
      {report.isError && (
        <div
          role="alert"
          className={`${panelClass} flex flex-wrap items-center justify-between gap-3 p-4`}
        >
          <p className="text-sm text-[var(--color-danger)]">
            {report.data
              ? "Không làm mới được số liệu. Đang hiển thị kết quả lần gần nhất."
              : "Không tải được số liệu Coaching."}
          </p>
          <Button
            type="button"
            variant="secondary"
            loading={report.isFetching}
            onClick={() => void report.refetch()}
          >
            Thử lại
          </Button>
        </div>
      )}
      {report.data &&
        (report.data.rows.length > 0 ? (
          <UsageReport key={rangeDays} rows={report.data.rows} />
        ) : (
          <p className={`${panelClass} p-5 text-sm text-[var(--color-text-muted)]`}>
            Chưa ghi nhận lượt gọi Coaching trong kỳ này.
          </p>
        ))}
    </div>
  );
}

function UsageReport({ rows }: { rows: CoachingModelUsageRow[] }) {
  const [model, setModel] = useState("");
  const [feature, setFeature] = useState("");
  const models = [...new Set(rows.map((row) => row.model))].toSorted();
  const features = [...new Set(rows.map((row) => row.feature))].toSorted();
  const selectedModel = models.includes(model) ? model : "";
  const selectedFeature = features.includes(feature) ? feature : "";
  const visible = rows.filter(
    (row) =>
      (!selectedModel || row.model === selectedModel) &&
      (!selectedFeature || row.feature === selectedFeature),
  );
  const totals = summarizeCoachingUsage(visible);

  return (
    <section className={panelClass} aria-labelledby="coaching-usage-heading">
      <div className="space-y-4 p-4 md:p-5">
        <h2 id="coaching-usage-heading" className="text-base font-semibold">
          Mức sử dụng Coaching
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-medium text-[var(--color-text-muted)]">
            Model
            <select
              className={selectClass}
              value={selectedModel}
              onChange={(event) => setModel(event.currentTarget.value)}
            >
              <option value="">Tất cả model</option>
              {models.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-[var(--color-text-muted)]">
            Tính năng
            <select
              className={selectClass}
              value={selectedFeature}
              onChange={(event) => setFeature(event.currentTarget.value)}
            >
              <option value="">Tất cả tính năng</option>
              {features.map((value) => (
                <option key={value} value={value}>
                  {coachingFeatureLabel(value)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {visible.length > 0 && (
          <>
            <dl className="grid grid-cols-3 gap-3 border-y border-[var(--color-border)] py-3">
              {[
                ["Lượt gọi", formatNumber.format(totals.calls)],
                ["Token vào", tokenLabel(totals.input, totals.measured)],
                ["Token ra", tokenLabel(totals.output, totals.measured)],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
                  <dd className="mt-0.5 break-words text-lg font-semibold tabular-nums md:text-xl">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-xs tabular-nums text-[var(--color-text-muted)]">
              {formatNumber.format(totals.measured)} / {formatNumber.format(totals.calls)} lượt có
              dữ liệu token
            </p>
          </>
        )}
      </div>

      {visible.length > 0 ? (
        <div
          role="region"
          aria-labelledby="coaching-usage-caption"
          tabIndex={0}
          className="overflow-x-auto border-t border-[var(--color-border)]"
        >
          <table className="w-full text-left text-sm">
            <caption id="coaching-usage-caption" className="sr-only">
              Số liệu theo ngày, model và tính năng
            </caption>
            <thead className="bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Ngày
                </th>
                <th scope="col" className="px-4 py-3">
                  Model
                </th>
                <th scope="col" className="px-4 py-3">
                  Tính năng
                </th>
                <th scope="col" className="whitespace-nowrap px-4 py-3 text-right">
                  Lượt gọi
                </th>
                <th scope="col" className="whitespace-nowrap px-4 py-3 text-right">
                  Token vào
                </th>
                <th scope="col" className="whitespace-nowrap px-4 py-3 text-right">
                  Token ra
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] tabular-nums">
              {visible.map((row) => (
                <tr key={`${row.day}/${row.model}/${row.feature}`}>
                  <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium">
                    {formatDate.format(new Date(`${row.day}T00:00:00Z`))}
                  </th>
                  <td className="px-4 py-3">{row.model}</td>
                  <td className="min-w-28 px-4 py-3">{coachingFeatureLabel(row.feature)}</td>
                  <td className="px-4 py-3 text-right">{formatNumber.format(row.calls)}</td>
                  <td className="px-4 py-3 text-right">
                    {tokenLabel(row.inputTokens, row.callsWithUsage)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {tokenLabel(row.outputTokens, row.callsWithUsage)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="border-t border-[var(--color-border)] p-4 text-sm text-[var(--color-text-muted)]">
          Không có dữ liệu khớp bộ lọc.
        </p>
      )}
    </section>
  );
}
