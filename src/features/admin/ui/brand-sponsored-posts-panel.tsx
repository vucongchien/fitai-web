"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpDown,
  Clock,
  ExternalLink,
  Heart,
  Megaphone,
  MessageSquare,
  RotateCcw,
  Tag,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import {
  fetchAdminBrandSponsoredPostStats,
  type SponsoredPostSortBy,
} from "@/features/admin/api/admin-brand-stats-service";
import { Button } from "@/shared/ui/button";

import { SponsoredPostsSummaryCards } from "./brand-sponsored-summary-cards";
import { AdminStatsPagination, BrandStatsDateRange } from "./brand-stats-date-range";

const POST_SORT_OPTIONS: readonly { label: string; value: SponsoredPostSortBy }[] = [
  { label: "Newest First", value: "created_at" },
  { label: "Most Reactions", value: "reaction_count" },
  { label: "Most Comments", value: "comment_count" },
];

function formatDateTime(iso: string, format: ReturnType<typeof useFormatter>): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return format.dateTime(date, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function SponsoredCoverThumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="size-11 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border)] flex items-center justify-center shrink-0 text-[var(--color-text-muted)]">
        <Megaphone className="size-4" />
      </div>
    );
  }

  return (
    <div className="relative size-11 rounded-lg overflow-hidden bg-[var(--color-surface-subtle)] border border-[var(--color-border)] shrink-0">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="44px"
        className="object-cover"
        onError={() => setFailed(true)}
      />
    </div>
  );
}

export interface BrandSponsoredPostsPanelProps {
  selectedBrand: { id: string; name: string } | null;
  onSelectBrand: (brand: { id: string; name: string } | null) => void;
}

export function BrandSponsoredPostsPanel({
  selectedBrand,
  onSelectBrand,
}: BrandSponsoredPostsPanelProps) {
  const t = useTranslations("common.adminRest");
  const format = useFormatter();
  const [runningOnly, setRunningOnly] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<SponsoredPostSortBy>("created_at");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const isInvalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);
  const brandId = selectedBrand?.id ?? "";

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [
      "admin-brand-sponsored-post-stats",
      brandId,
      runningOnly,
      fromDate,
      toDate,
      sortBy,
      page,
    ],
    queryFn: () =>
      fetchAdminBrandSponsoredPostStats({
        brandId: brandId || undefined,
        runningOnly,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        sortBy,
        page,
        pageSize,
      }),
    enabled: !isInvalidDateRange,
  });

  const summary = data?.summary ?? { totalPosts: 0, totalReactions: 0, totalComments: 0 };
  const items = data?.items ?? [];
  const totalItems = data?.totalItems ?? 0;

  return (
    <div className="space-y-4">
      <SponsoredPostsSummaryCards summary={summary} />

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-[var(--color-surface-subtle)] p-1 rounded-lg border border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => {
                  setRunningOnly(false);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  !runningOnly
                    ? "bg-[var(--color-surface)] text-[var(--color-text)] shadow-xs"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                }`}
              >
                {t("allPosts")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunningOnly(true);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  runningOnly
                    ? "bg-[var(--color-surface)] text-[var(--color-text)] shadow-xs"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                }`}
              >
                {t("runningOnly")}
              </button>
            </div>

            {selectedBrand && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--color-action-soft)] text-[var(--color-action)] border border-[color-mix(in_srgb,var(--color-action)_25%,transparent)]">
                <span>
                  {t("brandLabel")} {selectedBrand.name}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectBrand(null)}
                  aria-label={t("clearBrandFilter")}
                  className="hover:opacity-75 cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
              <ArrowUpDown className="size-3.5" />
              <span className="sr-only">{t("sortSponsoredPosts")}</span>
              <select
                aria-label={t("sortSponsoredPosts")}
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as SponsoredPostSortBy);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text)] focus:border-[var(--color-action)] focus:outline-none"
              >
                {POST_SORT_OPTIONS.map((opt) => (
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

        <div className="pt-2 border-t border-[var(--color-border)]">
          <BrandStatsDateRange
            fromDate={fromDate}
            toDate={toDate}
            onChange={(range) => {
              setFromDate(range.fromDate);
              setToDate(range.toDate);
              setPage(1);
            }}
          />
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
            <span>{t("loadingSponsoredStats")}</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs font-medium text-[var(--color-effort)]">
              {t("failedSponsoredStats")}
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
            <Megaphone className="size-8 mx-auto text-[var(--color-text-dim)] mb-2" />
            <p className="font-bold text-sm text-[var(--color-text)]">
              {t("noSponsoredPostsFound")}
            </p>
            <p>{t("noCampaignsMatchFilters")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <th className="py-3 px-4">{t("campaign")}</th>
                  <th className="py-3 px-4">{t("brand")}</th>
                  <th className="py-3 px-4">{t("statusSchedule")}</th>
                  <th className="py-3 px-4">{t("reactions")}</th>
                  <th className="py-3 px-4">{t("comments")}</th>
                  <th className="py-3 px-4 text-right">{t("post")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {items.map((post) => (
                  <tr
                    key={post.feedItemId}
                    className="hover:bg-[var(--color-surface-subtle)]/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <SponsoredCoverThumb src={post.coverImageUrl} alt={post.title} />
                        <div className="min-w-0 max-w-xs">
                          <div className="font-bold text-sm text-[var(--color-text)] truncate">
                            {post.title}
                          </div>
                          {post.promoCode && (
                            <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[var(--color-action-soft)] text-[var(--color-action)]">
                              <Tag className="size-2.5" />
                              {post.promoCode}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectBrand({ id: post.brandId, name: post.brandName })}
                        className="font-semibold text-[var(--color-text)] hover:text-[var(--color-action)] hover:underline cursor-pointer text-left"
                      >
                        {post.brandName}
                      </button>
                    </td>

                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        {post.running ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            {t("running")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] border border-[var(--color-border)]">
                            {t("ended")}
                          </span>
                        )}
                        <div className="text-[11px] text-[var(--color-text-muted)] flex items-center gap-1">
                          <Clock className="size-3 shrink-0" />
                          <span>
                            {t("created")} {formatDateTime(post.createdAt, format)}
                          </span>
                        </div>
                        {post.endsAt && (
                          <div className="text-[10px] text-[var(--color-text-dim)]">
                            {t("ends")} {formatDateTime(post.endsAt, format)}
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-bold text-sm text-[var(--color-text)] inline-flex items-center gap-1">
                        <Heart className="size-3.5 text-rose-500" />
                        {format.number(post.reactionCount)}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-bold text-sm text-[var(--color-text)] inline-flex items-center gap-1">
                        <MessageSquare className="size-3.5 text-[var(--color-action)]" />
                        {format.number(post.commentCount)}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/community/posts/${post.feedItemId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-xs font-semibold text-[var(--color-text)] transition-colors"
                      >
                        <span>{t("open")}</span>
                        <ExternalLink className="size-3" />
                      </Link>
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
          total={totalItems}
          itemLabel="posts"
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
