"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  Coins,
  History,
  Loader2,
  RefreshCw,
  Sliders,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import {
  adminAdjustUserCoins,
  fetchUserTransactions,
  fetchUserWallet,
} from "@/features/admin/api/admin-gamification-service";
import { AdjustCoinsSheet } from "@/features/admin/ui/adjust-coins-sheet";
import { Button } from "@/shared/ui/button";

interface UserWalletPanelProps {
  userId: string;
}

function WalletReadError({
  message,
  retryLabel,
  isRetrying,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
    >
      <p className="text-[var(--color-danger)]">{message}</p>
      <Button
        type="button"
        variant="secondary"
        aria-label={retryLabel}
        loading={isRetrying}
        onClick={onRetry}
      >
        {isRetrying ? "Đang thử lại…" : "Thử lại"}
      </Button>
    </div>
  );
}

export function UserWalletPanel({ userId }: UserWalletPanelProps) {
  const t = useTranslations("common.adminUsers");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const wallet = useQuery({
    queryKey: ["user-wallet", userId],
    queryFn: async () => {
      const data = await fetchUserWallet(userId);
      if (!data) throw new Error("Không tải được số dư FitCoins.");
      return data;
    },
    enabled: !!userId,
    retry: false,
  });

  const ledger = useQuery({
    queryKey: ["user-transactions", userId],
    queryFn: async () => {
      const data = await fetchUserTransactions(userId, 50);
      if (!data) throw new Error("Không tải được lịch sử giao dịch FitCoins.");
      return data;
    },
    enabled: !!userId,
    retry: false,
  });
  const canAdjust = wallet.isSuccess && !wallet.isFetching;

  const adjustMutation = useMutation({
    mutationFn: adminAdjustUserCoins,
    onSuccess: (res) => {
      setFeedbackMsg({
        type: "success",
        text: `Đã điều chỉnh thành công! Số dư mới: ${res.balanceAfter.toLocaleString(locale)} {t("fitCoins")}`,
      });
      setIsAdjustOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["user-wallet", userId] });
      void queryClient.invalidateQueries({ queryKey: ["user-transactions", userId] });
    },
    onError: (err: any) => {
      setFeedbackMsg({
        type: "error",
        text: err?.message || "Lỗi khi thực hiện điều chỉnh số dư",
      });
    },
  });

  const handleAdjustSubmit = (amount: number, reason: string, note?: string) => {
    if (!canAdjust) {
      setFeedbackMsg({ type: "error", text: "Hãy tải lại số dư trước khi điều chỉnh." });
      return;
    }
    setFeedbackMsg(null);
    adjustMutation.mutate({
      targetUserId: userId,
      amount,
      reason,
      note,
    });
  };

  const handleRefreshAll = () => {
    void wallet.refetch();
    void ledger.refetch();
  };

  const renderReasonBadge = (reason: string) => {
    switch (reason) {
      case "COMPENSATION":
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200/60">
            {t("reasonComp")}
          </span>
        );
      case "EVENT_REWARD":
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">
            {t("reasonEvent")}
          </span>
        );
      case "FRAUD_REVOCATION":
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/60">
            {t("reasonFraud")}
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--color-action-soft)] text-[var(--color-action)] border border-[var(--color-border)]">
            {reason || "ADMIN_ADJUST"}
          </span>
        );
    }
  };

  return (
    <div className="space-y-3">
      {/* {t("fitCoins")} Hero Stat Card */}
      <div className="p-3.5 rounded-xl border border-amber-200/70 bg-amber-50/50">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Coins className="size-4 text-amber-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              {t("walletTitle")}
            </span>
          </div>
          <button
            type="button"
            title={t("refreshLedger")}
            aria-label={t("refreshLedgerAria")}
            disabled={wallet.isFetching || ledger.isFetching}
            onClick={handleRefreshAll}
            className="size-6 rounded-md bg-white border border-neutral-200/80 hover:bg-neutral-50 text-neutral-600 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-default disabled:opacity-50"
          >
            <RefreshCw className="size-3" />
          </button>
        </div>

        {wallet.isError ? (
          <WalletReadError
            message="Không tải được số dư FitCoins."
            retryLabel="Thử lại số dư FitCoins"
            isRetrying={wallet.isFetching}
            onRetry={() => void wallet.refetch()}
          />
        ) : wallet.data ? (
          <div className="flex items-baseline justify-between gap-2 pt-0.5">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-neutral-900 tracking-tight font-sans">
                  {wallet.data.balance.toLocaleString(locale)}
                </span>
                <span className="text-xs font-semibold text-amber-800">{t("fitCoins")}</span>
              </div>
              {wallet.data.updatedAt && (
                <p className="text-[10px] text-neutral-400 pt-0.5">
                  {t("updatedAt")}{" "}
                  {new Date(wallet.data.updatedAt).toLocaleTimeString(locale, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  · {new Date(wallet.data.updatedAt).toLocaleDateString(locale)}
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={!canAdjust}
              onClick={() => {
                setFeedbackMsg(null);
                setIsAdjustOpen((prev) => !prev);
              }}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-xs disabled:cursor-default disabled:opacity-50"
            >
              <Sliders className="size-3 text-neutral-300" />
              <span>{isAdjustOpen ? "Đóng form" : "Điều chỉnh"}</span>
            </button>
          </div>
        ) : (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]"
          >
            <Loader2 aria-hidden="true" className="size-4 animate-spin text-amber-500" />
            {t("loadingBalance")}
          </p>
        )}
      </div>

      {/* Feedback Toast Alert */}
      {feedbackMsg && (
        <div
          className={`p-2.5 rounded-lg text-xs font-semibold flex items-center justify-between border ${
            feedbackMsg.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200/80"
              : "bg-rose-50 text-rose-800 border-rose-200/80"
          }`}
        >
          <span>{feedbackMsg.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="size-4 text-current opacity-70 hover:opacity-100 cursor-pointer ml-2"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible Adjustment Sheet Component */}
      <AdjustCoinsSheet
        isOpen={isAdjustOpen}
        onClose={() => setIsAdjustOpen(false)}
        onSubmit={handleAdjustSubmit}
        isPending={adjustMutation.isPending}
      />

      {/* Activity Feed Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-1.5">
            <History className="size-3.5 text-neutral-400" />
            <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">
              {t("ledgerTitle")}
            </h4>
          </div>
          {ledger.isSuccess && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-600">
              {t("recordsCount", { count: ledger.data.entries.length })}
            </span>
          )}
        </div>

        {ledger.isError ? (
          <WalletReadError
            message="Không tải được lịch sử giao dịch FitCoins."
            retryLabel="Thử lại lịch sử giao dịch FitCoins"
            isRetrying={ledger.isFetching}
            onRetry={() => void ledger.refetch()}
          />
        ) : !ledger.data ? (
          <div
            role="status"
            className="p-8 text-center text-xs text-neutral-400 flex items-center justify-center gap-2 bg-neutral-50/50 rounded-xl border border-neutral-200/60"
          >
            <Loader2 aria-hidden="true" className="size-4 animate-spin text-amber-500" />
            <span>{t("loadingLedger")}</span>
          </div>
        ) : ledger.data.entries.length === 0 ? (
          <div className="p-6 text-center space-y-1 bg-neutral-50/50 rounded-xl border border-neutral-200/60">
            <Coins className="size-5 text-amber-400 mx-auto" />
            <p className="text-xs font-semibold text-neutral-700">{t("noTxTitle")}</p>
            <p className="text-[11px] text-neutral-400">{t("noTxBody")}</p>
          </div>
        ) : (
          <div className="max-h-[260px] overflow-y-auto space-y-1.5 pr-0.5">
            {ledger.data.entries.map((tx) => {
              const isPositive = tx.amount > 0;
              return (
                <div
                  key={tx.id}
                  className="p-2.5 rounded-xl border border-neutral-200/60 bg-white hover:bg-neutral-50 transition-colors flex items-center justify-between gap-2.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`size-6 rounded-md flex items-center justify-center shrink-0 ${
                        isPositive ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {isPositive ? (
                        <ArrowUpRight className="size-3.5" />
                      ) : (
                        <ArrowDownRight className="size-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {renderReasonBadge(tx.reason)}
                        {tx.note && (
                          <span
                            className="text-[11px] text-neutral-500 truncate max-w-[130px]"
                            title={tx.note}
                          >
                            {tx.note}
                          </span>
                        )}
                      </div>
                      {tx.createdAt && (
                        <p className="text-[10px] text-neutral-400 pt-0.5 font-mono">
                          {new Date(tx.createdAt).toLocaleTimeString(locale, {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          · {new Date(tx.createdAt).toLocaleDateString(locale)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`font-semibold font-mono text-xs ${
                        isPositive ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {isPositive
                        ? `+${tx.amount.toLocaleString(locale)}`
                        : tx.amount.toLocaleString(locale)}{" "}
                      {t("coinsUnit")}
                    </div>
                    <div className="text-[10px] text-neutral-400 font-mono">
                      {t("afterBalance")} {tx.balanceAfter.toLocaleString(locale)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
