"use client";

import { timestampDate } from "@bufbuild/protobuf/wkt";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import {
  fetchAdminUserPersonalRecords,
  fetchAdminUserWorkoutHistory,
} from "@/features/admin/api/admin-user-training-service";
import { fetchAdminWorkoutCoinLedger } from "@/features/admin/api/admin-workout-coins-service";
import type { UserAdminFilters } from "@/features/admin/domain/admin-types";
import { memberHref } from "@/features/admin/model/member-navigation";
import { Button } from "@/shared/ui/button";
import { toast } from "@/shared/ui/toast";

function TrainingTable({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: { id: string; cells: ReactNode[] }[];
}) {
  return (
    <div className="@container overflow-hidden rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <table aria-label={title} role="table" className="block w-full text-sm @min-[38rem]:table">
        <thead role="rowgroup" className="bg-[var(--color-surface-subtle)] @max-[38rem]:sr-only">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column}
                role="columnheader"
                scope="col"
                className="px-4 py-3 text-left text-xs font-semibold whitespace-nowrap text-[var(--color-text-muted)]"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className="block divide-y divide-[var(--color-border)] @min-[38rem]:table-row-group"
        >
          {rows.map(({ id, cells }) => (
            <tr key={id} role="row" className="grid grid-cols-2 gap-3 p-4 @min-[38rem]:table-row">
              {cells.map((cell, index) => (
                <td
                  key={columns[index]}
                  role="cell"
                  className="min-w-0 align-middle first:font-semibold @min-[38rem]:px-4 @min-[38rem]:py-3"
                >
                  <span
                    aria-hidden="true"
                    className="mb-1 block text-xs font-normal text-[var(--color-text-muted)] @min-[38rem]:hidden"
                  >
                    {columns[index]}
                  </span>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TrainingLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const tCommon = useTranslations("common");
  return (
    <div
      role="alert"
      className="space-y-2 rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
    >
      <p>{message}</p>
      <Button type="button" variant="secondary" onClick={onRetry}>
        {tCommon("retry")}
      </Button>
    </div>
  );
}

async function copyWorkoutId(sessionId: string, t: (key: string) => string) {
  try {
    await navigator.clipboard.writeText(sessionId);
    toast.success(t("copiedSessionId"));
  } catch {
    toast.error(t("copySessionIdFailed"));
  }
}

export function UserWorkoutHistoryPanel({
  userId,
  filters,
}: {
  userId: string;
  filters: UserAdminFilters;
}) {
  const t = useTranslations("common.adminUsers");
  const locale = useLocale();
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const history = useInfiniteQuery({
    queryKey: ["admin-user-workout-history", userId],
    queryFn: ({ pageParam }) => fetchAdminUserWorkoutHistory(userId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextOffset,
    retry: false,
  });
  const ledger = useInfiniteQuery({
    queryKey: ["admin-workout-coin-ledger", userId],
    queryFn: ({ pageParam }) => fetchAdminWorkoutCoinLedger(userId, pageParam),
    initialPageParam: "",
    getNextPageParam: (lastPage, _pages, _cursor, cursors) =>
      lastPage.nextCursor && !cursors.includes(lastPage.nextCursor)
        ? lastPage.nextCursor
        : undefined,
    enabled: Boolean(
      history.data?.pages.some((page) => page.sessions.some((session) => session.sessionId)),
    ),
    retry: false,
  });

  if (history.isPending) {
    return <p role="status">{t("loadingHistory")}</p>;
  }
  if (!history.data) {
    return (
      <TrainingLoadError
        message="Không tải được lịch sử tập."
        onRetry={() => void history.refetch()}
      />
    );
  }

  const sessions = new Map(
    history.data.pages.flatMap((page) =>
      page.sessions.map((session) => [session.sessionId, session]),
    ),
  );
  if (sessions.size === 0) {
    return <p>{t("noWorkouts")}</p>;
  }

  const creditList = ledger.data?.pages.flatMap((page) => page.credits) ?? [];
  const creditsBySession = new Map(
    creditList.toReversed().map((credit) => [credit.transaction.referenceId, credit]),
  );
  const hasUnmatchedSessions = [...sessions.keys()].some(
    (sessionId) => sessionId && !creditsBySession.has(sessionId),
  );
  const hasUnscannedLedger = Boolean(ledger.data?.pages.at(-1)?.nextCursor);

  function renderWorkoutCoins(sessionId: string) {
    if (!sessionId) return "—";
    const credit = creditsBySession.get(sessionId);
    if (credit) {
      const href = memberHref(filters, userId, "wallet", {
        transactionId: credit.transaction.id,
        cursor: credit.cursor,
      });
      return (
        <Link
          href={href}
          prefetch={false}
          onNavigate={(event) => {
            event.preventDefault();
            window.history.pushState(null, "", href);
          }}
          className="inline-flex min-h-9 items-center rounded-[var(--radius-input)] font-semibold whitespace-nowrap text-[var(--color-action)] hover:underline"
        >
          +{numberFormat.format(credit.transaction.amount)} {t("fcUnit")}
        </Link>
      );
    }
    if (ledger.isFetching || ledger.isPending) return "Đang tải…";
    if (ledger.isError) return "Lỗi tải ví";
    return hasUnscannedLedger ? "Chưa thấy trong phần đã tải" : "Chưa thấy giao dịch";
  }

  return (
    <div className="space-y-3 text-sm">
      <TrainingTable
        title={t("historyTitle")}
        columns={["Ngày tập", "Số set", "Tổng khối lượng", "Điểm form", "FitCoins", "Mã buổi tập"]}
        rows={Array.from(sessions.values(), (session) => ({
          id: session.sessionId,
          cells: [
            session.date ? dateFormat.format(timestampDate(session.date)) : "—",
            numberFormat.format(session.totalSets),
            `${numberFormat.format(session.totalVolume)} kg`,
            session.averageFormScore === undefined
              ? "—"
              : numberFormat.format(session.averageFormScore),
            renderWorkoutCoins(session.sessionId),
            session.sessionId ? (
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="font-mono text-xs wrap-anywhere">{session.sessionId}</span>
                <button
                  type="button"
                  aria-label={t("copySessionId")}
                  title={t("copySessionId")}
                  className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-[var(--radius-input)] text-[var(--color-action)] hover:bg-[var(--color-action-soft)]"
                  onClick={() => void copyWorkoutId(session.sessionId, t)}
                >
                  <Copy aria-hidden="true" className="size-4" />
                </button>
              </div>
            ) : (
              "—"
            ),
          ],
        }))}
      />
      {hasUnmatchedSessions && ledger.isError && (
        <TrainingLoadError
          message="Không tải được dữ liệu FitCoins cho một số buổi tập."
          onRetry={() =>
            ledger.isFetchNextPageError ? void ledger.fetchNextPage() : void ledger.refetch()
          }
        />
      )}
      {hasUnmatchedSessions && ledger.hasNextPage && !ledger.isError && (
        <Button
          type="button"
          variant="secondary"
          loading={ledger.isFetching}
          onClick={() => void ledger.fetchNextPage()}
        >
          {t("loadOlderTx")}
        </Button>
      )}
      {history.isFetchNextPageError ? (
        <TrainingLoadError
          message="Không tải được các buổi tập tiếp theo."
          onRetry={() => void history.fetchNextPage()}
        />
      ) : history.hasNextPage ? (
        <Button
          type="button"
          variant="secondary"
          loading={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          {history.isFetchingNextPage ? "Đang tải…" : "Xem thêm"}
        </Button>
      ) : null}
    </div>
  );
}

export function UserPersonalRecordsPanel({ userId }: { userId: string }) {
  const t = useTranslations("common.adminUsers");
  const locale = useLocale();
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const records = useQuery({
    queryKey: ["admin-user-personal-records", userId],
    queryFn: () => fetchAdminUserPersonalRecords(userId),
    retry: false,
  });

  if (records.isPending) {
    return <p role="status">{t("loadingRecords")}</p>;
  }
  if (!records.data) {
    return (
      <TrainingLoadError message="Không tải được kỷ lục." onRetry={() => void records.refetch()} />
    );
  }
  if (records.data.length === 0) {
    return <p>{t("noRecords")}</p>;
  }

  return (
    <TrainingTable
      title={t("recordsTitle")}
      columns={["Bài tập", "Mức tạ × số rep", "1RM", "Ngày đạt"]}
      rows={records.data.map(({ record, exerciseName, achievedAt }) => ({
        id: record.exerciseId,
        cells: [
          <span className="wrap-anywhere">{exerciseName}</span>,
          `${numberFormat.format(record.weight)} kg × ${numberFormat.format(record.reps)} rep`,
          `${numberFormat.format(record.oneRepMax)} kg`,
          achievedAt === null ? "—" : dateFormat.format(achievedAt),
        ],
      }))}
    />
  );
}
