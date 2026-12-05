"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useState } from "react";

import {
  fetchCoachingModelUsage,
  fetchNutritionModelUsage,
} from "@/features/admin/api/model-usage";
import {
  type ModelUsageRow,
  summarizeModelUsage,
  usageFeatureLabel,
  type UsageModule,
  usageModules,
} from "@/features/admin/model/model-usage";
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

export function ModelUsageView({ initialModule = "coaching" }: { initialModule?: UsageModule }) {
  const [module, setModule] = useState<UsageModule>(initialModule);
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const moduleLabel = usageModules[module];
  const fetchUsage = module === "nutrition" ? fetchNutritionModelUsage : fetchCoachingModelUsage;
  const report = useQuery<readonly ModelUsageRow[]>({
    queryKey: ["admin", "model-usage", module, rangeDays],
    queryFn: async () => (await fetchUsage(rangeDays)).rows,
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
            Lượt gọi model và token theo ngày, giờ Việt Nam.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-xs font-medium text-[var(--color-text-muted)]">
            Nhóm AI
            <select
              className={selectClass}
              value={module}
              onChange={(event) =>
                setModule(event.currentTarget.value === "nutrition" ? "nutrition" : "coaching")
              }
            >
              {Object.entries(usageModules).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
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
          Đang tải số liệu {moduleLabel}…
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
              : `Không tải được số liệu ${moduleLabel}.`}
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
        (report.data.length > 0 ? (
          <UsageReport
            key={`${module}/${rangeDays}`}
            rows={report.data}
            moduleLabel={moduleLabel}
          />
        ) : (
          <p className={`${panelClass} p-5 text-sm text-[var(--color-text-muted)]`}>
            Chưa ghi nhận lượt gọi {moduleLabel} trong kỳ này.
          </p>
        ))}
    </div>
  );
}

function UsageReport({
  rows,
  moduleLabel,
}: {
  rows: readonly ModelUsageRow[];
  moduleLabel: string;
}) {
  const [model, setModel] = useState("");
  const [feature, setFeature] = useState("");
  const models = [...new Set(rows.map((row) => row.model))].toSorted((a, b) => a.localeCompare(b));
  const features = [...new Set(rows.map((row) => row.feature))].toSorted((a, b) =>
    a.localeCompare(b),
  );
  const selectedModel = models.includes(model) ? model : "";
  const selectedFeature = features.includes(feature) ? feature : "";
  const visible = rows.filter(
    (row) =>
      (!selectedModel || row.model === selectedModel) &&
      (!selectedFeature || row.feature === selectedFeature),
  );
  const totals = summarizeModelUsage(visible);

  return (
    <section className={panelClass} aria-labelledby="model-usage-heading">
      <div className="space-y-4 p-4 md:p-5">
        <h2 id="model-usage-heading" className="text-base font-semibold">
          Mức sử dụng {moduleLabel}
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
                  {usageFeatureLabel(value)}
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
          aria-labelledby="model-usage-caption"
          tabIndex={0}
          className="overflow-x-auto border-t border-[var(--color-border)]"
        >
          <table className="w-full text-left text-sm">
            <caption id="model-usage-caption" className="sr-only">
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
                  <td className="min-w-28 px-4 py-3">{usageFeatureLabel(row.feature)}</td>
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
