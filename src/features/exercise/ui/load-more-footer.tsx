"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback } from "react";

interface LoadMoreFooterProps {
  shown: number;
  total: number;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  /** Off where the page already shows the count elsewhere. */
  showCount?: boolean;
  className?: string;
}

/** Pre-loads the next page this far before the list end scrolls into view. */
const PREFETCH_MARGIN = "320px";

// Auto-loads the next page near the list end; the button covers browsers without IntersectionObserver.
export function LoadMoreFooter({
  shown,
  total,
  hasMore,
  isLoadingMore,
  onLoadMore,
  showCount = true,
  className,
}: LoadMoreFooterProps) {
  const t = useTranslations("common");

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !hasMore || typeof IntersectionObserver === "undefined") {
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            onLoadMore();
          }
        },
        { rootMargin: PREFETCH_MARGIN },
      );
      observer.observe(node);
      return () => observer.disconnect();
    },
    [hasMore, onLoadMore],
  );

  if (total === 0 || (!showCount && !hasMore)) {
    return null;
  }

  return (
    <div className={className ?? "flex flex-col items-center gap-2 py-4"}>
      {showCount ? (
        <span className="text-xs text-[var(--color-text-muted)]">
          {t("exerciseSearch.movementsCount", { shown, total })}
        </span>
      ) : null}
      {hasMore ? (
        <>
          <div aria-hidden="true" ref={sentinelRef} />
          <button
            className="secondary-button"
            disabled={isLoadingMore}
            onClick={onLoadMore}
            type="button"
          >
            {isLoadingMore ? (
              <Loader2 aria-hidden="true" className="animate-spin" size={16} />
            ) : null}
            {t("actions.loadMore")}
          </button>
        </>
      ) : null}
    </div>
  );
}
