"use client";

import { timestampDate } from "@bufbuild/protobuf/wkt";
import { useQuery } from "@tanstack/react-query";
import { Coins } from "lucide-react";

import { fetchAdminWorkoutCoinTransaction } from "@/features/admin/api/admin-workout-coins-service";
import type { MemberCoinSelection } from "@/features/admin/model/member-navigation";
import { Button } from "@/shared/ui/button";

const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });
const numberFormat = new Intl.NumberFormat("vi-VN");

export function WorkoutCoinTransaction({
  userId,
  selection,
  onClose,
}: {
  userId: string;
  selection: MemberCoinSelection;
  onClose: () => void;
}) {
  const { transactionId, cursor } = selection;
  const transaction = useQuery({
    queryKey: ["admin-workout-coin-transaction", userId, transactionId, cursor],
    queryFn: () => fetchAdminWorkoutCoinTransaction(userId, transactionId, cursor),
    retry: false,
  });
  const entry = transaction.data;

  return (
    <section className="space-y-3 rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Coins aria-hidden="true" className="size-4 text-[var(--color-action)]" />
          FitCoins từ buổi tập
        </h2>
        <Button type="button" variant="quiet" onClick={onClose}>
          Đóng chi tiết
        </Button>
      </div>
      {transaction.isPending && <p role="status">Đang tải giao dịch…</p>}
      {transaction.isError && (
        <div role="alert" className="space-y-2 text-sm">
          <p>Không tải được giao dịch FitCoins.</p>
          <Button type="button" variant="secondary" onClick={() => void transaction.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      {entry === null && (
        <p className="text-sm text-[var(--color-text-muted)]">
          Không tìm thấy giao dịch trong trang sổ cái đã lưu.
        </p>
      )}
      {entry && (
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Số xu nhận", `+${numberFormat.format(entry.amount)} FC`],
            ["Mã giao dịch", entry.id],
            ["Mã buổi tập", entry.referenceId],
            ["Lý do", "Thưởng hoàn thành buổi tập"],
            ["Thời điểm", entry.createdAt ? dateTime.format(timestampDate(entry.createdAt)) : "—"],
            ["Số dư sau giao dịch", `${numberFormat.format(entry.balanceAfter)} FC`],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
              <dd className="mt-1 font-medium wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
