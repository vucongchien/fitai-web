"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpDown,
  Building2,
  Heart,
  Megaphone,
  MessageSquare,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import {
  fetchAdminBrandEngagementStats,
  type BrandEngagementSortBy,
} from "@/features/admin/api/admin-brand-stats-service";
import { Button } from "@/shared/ui/button";

import { AdminStatsPagination, BrandStatsDateRange } from "./brand-stats-date-range";
import { UserAvatar } from "./user-avatar";

const BRAND_SORT_OPTIONS: readonly { label: string; value: BrandEngagementSortBy }[] = [
  { label: "Most Reactions", value: "total_reactions" },
  { label: "Most Comments", value: "total_comments" },
  { label: "Most Sponsored Posts", value: "total_sponsored_posts" },
  { label: "Most Followers", value: "followers" },
];

export interface BrandEngagementStatsPanelProps {
  onSelectBrand: (brand: { id: string; name: string }) => void;
}

export function BrandEngagementStatsPanel({ onSelectBrand }: BrandEngagementStatsPanelProps) {
  const t = useTranslations("common.adminRest");
  const format = useFormatter();
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<BrandEngagementSortBy>("total_reactions");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const isInvalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-brand-engagement-stats", appliedQuery, fromDate, toDate, sortBy, page],
    queryFn: () =>
      fetchAdminBrandEngagementStats({
        query: appliedQuery,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        sortBy,
        page,
        pageSize,
      }),
    enabled: !isInvalidDateRange,
  });

  const items = data?.items ?? [];
  const totalBrands = data?.totalBrands ?? 0;

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAppliedQuery(searchInput.trim());
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setAppliedQuery("");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md"
          >
            <div className="relative flex-1">
              <Search className="size-3.5 text-[var(--color-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t("searchBrandPlaceholder")}
                aria-label={t("searchBrandAria")}
                className="w-full pl-8 pr-8 py-1.5 text-xs rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] focus:border-[var(--color-action)] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label={t("clearSearch")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text)] cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <Button type="submit" variant="secondary" className="text-xs px-3 py-1.5">
              {t("search")}
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
              <ArrowUpDown className="size-3.5" />
              <span className="sr-only">{t("sortBrands")}</span>
              <select
                aria-label={t("sortBrands")}
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as BrandEngagementSortBy);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text)] focus:border-[var(--color-action)] focus:outline-none"
              >
                {BRAND_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isInvalidDateRange}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-input)] text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] border border-transparent hover:border-[var(--color-border)] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <RotateCcw className="size-3" />
              <span>{t("refresh")}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--color-border)]">
          <BrandStatsDateRange
            fromDate={fromDate}
            toDate={toDate}
            onChange={(range) => {
              setFromDate(range.fromDate);
              setToDate(range.toDate);
              setPage(1);
            }}
          />

          <div className="text-xs text-[var(--color-text-muted)]">
            <span className="font-bold text-[var(--color-text)]">{totalBrands}</span>{" "}
            {t("tracked")}
          </div>
        </div>

        {isInvalidDateRange && (
          <p className="text-xs font-medium text-[var(--color-danger)]">
            {t("invalidDateRange")}
          </p>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-[var(--color-text-muted)]">
            <div className="size-6 border-2 border-[var(--color-action)] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <span>{t("loadingBrandEngagement")}</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs font-medium text-[var(--color-effort)]">
              {t("failedBrandEngagement")}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void refetch()}
              className="text-xs"
            >
              {t("tryAgain")}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-xs text-[var(--color-text-muted)] space-y-1">
            <Building2 className="size-8 mx-auto text-[var(--color-text-dim)] mb-2" />
            <p className="font-bold text-sm text-[var(--color-text)]">{t("noBrandStatsFound")}</p>
            <p>{t("adjustSearchOrDate")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <th className="py-3 px-4">{t("brand")}</th>
                  <th className="py-3 px-4">{t("campaigns")}</th>
                  <th className="py-3 px-4">{t("reactions")}</th>
                  <th className="py-3 px-4">{t("comments")}</th>
                  <th className="py-3 px-4 text-right">{t("details")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {items.map((brand) => (
                  <tr
                    key={brand.brandId}
                    className="hover:bg-[var(--color-surface-subtle)]/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="size-9 rounded-full overflow-hidden bg-[var(--color-action-soft)] text-[var(--color-action)] font-bold flex items-center justify-center shrink-0 border border-[var(--color-border)]">
                          <UserAvatar alt={brand.brandName} size={36} src={brand.avatarUrl} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[var(--color-text)] truncate">
                            {brand.brandName}
                          </div>
                          <div className="text-[11px] text-[var(--color-text-muted)] flex items-center gap-1">
                            <Users className="size-3" />
                            <span>
                              {format.number(brand.followerCount)} {t("followers")}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[var(--color-text)] inline-flex items-center gap-1">
                          <Megaphone className="size-3.5 text-[var(--color-action)]" />
                          {format.number(brand.totalSponsoredPosts)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            brand.activeSponsoredPosts > 0
                              ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                              : "bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] border-[var(--color-border)]"
                          }`}
                        >
                          {brand.activeSponsoredPosts} {t("active")}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-bold text-sm text-[var(--color-text)] flex items-center gap-1">
                        <Heart className="size-3.5 text-rose-500" />
                        <span>{format.number(brand.totalReactions)}</span>
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)]">
                        {brand.avgReactionsPerPost.toFixed(1)} {t("avgPerPost")}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-bold text-sm text-[var(--color-text)] flex items-center gap-1">
                        <MessageSquare className="size-3.5 text-[var(--color-action)]" />
                        <span>{format.number(brand.totalComments)}</span>
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)]">
                        {brand.avgCommentsPerPost.toFixed(1)} {t("avgPerPost")}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => onSelectBrand({ id: brand.brandId, name: brand.brandName })}
                        className="px-2.5 py-1 text-xs font-semibold gap-1"
                      >
                        <span>{t("viewPosts")}</span>
                        <ArrowRight className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminStatsPagination
          page={page}
          pageSize={pageSize}
          total={totalBrands}
          itemLabel="brands"
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
