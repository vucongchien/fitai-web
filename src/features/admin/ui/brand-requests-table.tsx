"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Filter,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import {
  approveBrandRequest,
  fetchBrandRequests,
  rejectBrandRequest,
  type AdminBrandRequestItem,
  type AdminBrandRequestStatus,
} from "@/features/admin/api/admin-brand-service";
import { Button } from "@/shared/ui/button";

export function BrandRequestsTable() {
  const t = useTranslations("common.adminRest");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<AdminBrandRequestStatus>("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [rejectingItem, setRejectingItem] = useState<AdminBrandRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-brand-requests", statusFilter, page],
    queryFn: () => fetchBrandRequests({ status: statusFilter, page, pageSize }),
  });

  const approveMutation = useMutation({
    mutationFn: (requestId: string) => approveBrandRequest(requestId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-brand-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason: string }) =>
      rejectBrandRequest(requestId, reason),
    onSuccess: () => {
      setRejectingItem(null);
      setRejectReason("");
      void queryClient.invalidateQueries({ queryKey: ["admin-brand-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  const handleApprove = async (id: string) => {
    await approveMutation.mutateAsync(id);
  };

  const handleConfirmReject = async () => {
    if (!rejectingItem) return;
    await rejectMutation.mutateAsync({
      requestId: rejectingItem.id,
      reason: rejectReason || "The application does not meet the FITAI partner requirements",
    });
  };

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pendingCount = items.filter((i) => i.status === "pending").length;

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-action)]">
            <Filter className="size-3.5" />
            <span>{t("filterRequests")}</span>
          </div>

          <div className="flex items-center gap-1 bg-[var(--color-surface-subtle)] p-1 rounded-lg border border-[var(--color-border)]">
            {(
              [
                { label: "All", value: "all" },
                { label: "Pending", value: "pending" },
                { label: "Approved", value: "approved" },
                { label: "Rejected", value: "rejected" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  statusFilter === tab.value
                    ? "bg-[var(--color-surface)] text-[var(--color-text)] shadow-xs"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                }`}
              >
                {tab.label}
                {tab.value === "pending" && pendingCount > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400">
                    {pendingCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-input)] text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] border border-transparent hover:border-[var(--color-border)] transition-colors cursor-pointer"
        >
          <RotateCcw className="size-3" />
          <span>{t("refresh")}</span>
        </button>
      </div>

      {/* Table Card */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-[var(--color-text-muted)]">
            <div className="size-6 border-2 border-[var(--color-action)] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <span>{t("loadingOnboardingRequests")}</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-xs text-[var(--color-effort)]">
            {t("failedOnboardingRequests")}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-xs text-[var(--color-text-muted)] space-y-1">
            <p className="font-bold text-sm text-[var(--color-text)]">{t("noRequestsFound")}</p>
            <p>{t("noRequestsMatchFilter")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <th className="py-3 px-4">{t("brandInformation")}</th>
                  <th className="py-3 px-4">{t("contactLocation")}</th>
                  <th className="py-3 px-4">{t("reviewStatus")}</th>
                  <th className="py-3 px-4 text-right">{t("actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {items.map((req) => (
                  <tr
                    key={req.id}
                    className="hover:bg-[var(--color-surface-subtle)]/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold text-sm text-[var(--color-text)]">
                        {req.brandName}
                      </div>
                      <p className="text-xs text-[var(--color-text-muted)] mt-0.5 max-w-sm line-clamp-2">
                        {req.description || "No description provided."}
                      </p>
                      {req.createdAt ? (
                        <div className="text-[10px] text-[var(--color-text-muted)] mt-1 flex items-center gap-1">
                          <Clock className="size-3 text-[var(--color-text-dim)]" />
                          <span>
                            {t("submitted")}{" "}
                            {format.dateTime(new Date(req.createdAt), {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      ) : null}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-[var(--color-text)]">
                        {req.contactPhone || "No phone number"}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)] truncate max-w-xs">
                        {req.address || "No address"}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      {req.status === "pending" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                          <Clock className="size-3" />
                          <span>{t("pending")}</span>
                        </span>
                      )}
                      {req.status === "approved" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          <CheckCircle2 className="size-3" />
                          <span>{t("approved")}</span>
                        </span>
                      )}
                      {req.status === "rejected" && (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                            <XCircle className="size-3" />
                            <span>{t("rejected")}</span>
                          </span>
                          {req.rejectionReason && (
                            <p className="text-[10px] text-rose-600/80 mt-1 italic max-w-xs">
                              {t("reason")} {req.rejectionReason}
                            </p>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      {req.status === "pending" ? (
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button
                            type="button"
                            variant="primary"
                            loading={approveMutation.isPending}
                            onClick={() => void handleApprove(req.id)}
                            className="px-2.5 py-1 text-xs font-bold gap-1"
                          >
                            <Check className="size-3.5" />
                            <span>{t("approve")}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setRejectingItem(req)}
                            className="px-2.5 py-1 text-xs font-bold gap-1 text-[var(--color-effort)] hover:bg-[var(--color-effort-soft)]"
                          >
                            <X className="size-3.5" />
                            <span>{t("reject")}</span>
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--color-text-dim)]">
                          {t("reviewed")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Toolbar */}
        {items.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs text-[var(--color-text-muted)]">
            <div>
              {t("showing")}{" "}
              <span className="font-bold text-[var(--color-text)]">
                {(page - 1) * pageSize + 1}
              </span>{" "}
              {t("to")}{" "}
              <span className="font-bold text-[var(--color-text)]">
                {Math.min(page * pageSize, total)}
              </span>{" "}
              {t("of")} <span className="font-bold text-[var(--color-text)]">{total}</span>{" "}
              {t("requests")}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(1)}
                className="p-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title={t("firstPage")}
              >
                <ChevronsLeft className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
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
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title={t("nextPage")}
              >
                <ChevronRight className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(totalPages)}
                className="p-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title={t("lastPage")}
              >
                <ChevronsRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {rejectingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-scrim)] backdrop-blur-xs">
          <div className="w-full max-w-md bg-[var(--color-surface)] rounded-[var(--radius-card)] shadow-xl border border-[var(--color-border)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-[var(--color-text)] text-sm">
                {t("rejectApplication")} {rejectingItem.brandName}
              </h3>
              <button
                type="button"
                onClick={() => setRejectingItem(null)}
                className="size-7 rounded-full hover:bg-[var(--color-surface-subtle)] flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--color-text)]">
                {t("rejectReasonLabel")}
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t("rejectReasonPlaceholder")}
                className="w-full p-2.5 text-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] focus:border-[var(--color-action)] focus:outline-none focus:ring-2 focus:ring-[var(--color-action-soft)] text-[var(--color-text)] placeholder:text-[var(--color-text-dim)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRejectingItem(null)}
                className="text-xs"
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={rejectMutation.isPending}
                onClick={() => void handleConfirmReject()}
                className="text-xs font-bold"
              >
                {t("confirmRejection")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
