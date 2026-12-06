"use client";

import { Calendar, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from "lucide-react";
import { useTranslations } from "next-intl";

function toDateInputValue(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getPresetRange(days: number): { fromDate: string; toDate: string } {
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
  return {
    fromDate: toDateInputValue(start),
    toDate: toDateInputValue(end),
  };
}

export interface BrandStatsDateRangeProps {
  fromDate: string;
  toDate: string;
  onChange: (range: { fromDate: string; toDate: string }) => void;
}

export function BrandStatsDateRange({ fromDate, toDate, onChange }: BrandStatsDateRangeProps) {
  const t = useTranslations("common.adminRest");
  const hasRange = Boolean(fromDate || toDate);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 bg-[var(--color-surface-subtle)] p-1 rounded-lg border border-[var(--color-border)]">
        {[
          { label: "All", days: 0 },
          { label: "7D", days: 7 },
          { label: "30D", days: 30 },
          { label: "90D", days: 90 },
        ].map((preset) => {
          const isAllActive = preset.days === 0 && !hasRange;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                onChange(
                  preset.days === 0 ? { fromDate: "", toDate: "" } : getPresetRange(preset.days),
                )
              }
              className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                isAllActive
                  ? "bg-[var(--color-surface)] text-[var(--color-text)] shadow-xs"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 text-xs">
        <Calendar className="size-3.5 text-[var(--color-text-muted)] shrink-0" />
        <input
          type="date"
          aria-label={t("fromDate")}
          value={fromDate}
          onChange={(e) => onChange({ fromDate: e.target.value, toDate })}
          className="px-2 py-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text)] focus:border-[var(--color-action)] focus:outline-none"
        />
        <span className="text-[var(--color-text-muted)]">{t("to")}</span>
        <input
          type="date"
          aria-label={t("toDate")}
          value={toDate}
          onChange={(e) => onChange({ fromDate, toDate: e.target.value })}
          className="px-2 py-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text)] focus:border-[var(--color-action)] focus:outline-none"
        />
        {hasRange && (
          <button
            type="button"
            onClick={() => onChange({ fromDate: "", toDate: "" })}
            title={t("clearDateRange")}
            aria-label={t("clearDateRange")}
            className="p-1 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

export interface AdminStatsPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  itemLabel: string;
  onPageChange: (nextPage: number) => void;
}

export function AdminStatsPagination({
  page,
  pageSize,
  total,
  itemLabel,
  onPageChange,
}: AdminStatsPaginationProps) {
  const t = useTranslations("common.adminRest");
  if (total <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-muted)]">
      <div>
        {t("showing")} <span className="font-bold text-[var(--color-text)]">{start}</span>{" "}
        {t("to")} <span className="font-bold text-[var(--color-text)]">{end}</span> {t("of")}{" "}
        <span className="font-bold text-[var(--color-text)]">{total}</span> {itemLabel}
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(1)}
          className="p-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          title={t("firstPage")}
        >
          <ChevronsLeft className="size-3.5" />
        </button>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="p-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          title={t("previousPage")}
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <span className="px-2 font-semibold text-[var(--color-text)]">
          {t("page")} {page} {t("of")} {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className="p-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          title={t("nextPage")}
        >
          <ChevronRight className="size-3.5" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          className="p-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          title={t("lastPage")}
        >
          <ChevronsRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
