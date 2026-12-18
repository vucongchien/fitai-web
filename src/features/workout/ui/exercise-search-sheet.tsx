"use client";

import { Loader2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";

import {
  countActiveFilters,
  EMPTY_FILTERS,
  EMPTY_PAGE,
  exerciseMetaCodes,
  FILTER_FACETS,
  filterExercises,
  sortExercises,
} from "@/features/exercise/domain/exercise";
import type {
  ExerciseFilters,
  ExercisePage,
  FilterFacet,
} from "@/features/exercise/domain/exercise";
import { ExerciseSearchPager } from "@/features/exercise/model/exercise-search-pager";
import { searchExercisesServerAction } from "@/features/exercise/server/catalog-actions";
import { FilterPanel } from "@/features/exercise/ui/filter-panel";
import { LoadMoreFooter } from "@/features/exercise/ui/load-more-footer";
import { toExerciseResult } from "@/features/workout/model/adhoc-types";
import type { ExerciseResult } from "@/features/workout/model/workout.types";

interface ExerciseSearchSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddExercise: (exercise: ExerciseResult) => void;
  /** First page rendered on the server; later pages load as the list scrolls. */
  initialPage?: ExercisePage;
}

interface ActiveChip {
  id: string;
  label: string;
  facet: FilterFacet | "aiOnly";
  value: number;
}

function isFilterEmpty(filters: ExerciseFilters): boolean {
  return filters.q.trim() === "" && countActiveFilters(filters) === 0;
}

export function ExerciseSearchSheet({
  isOpen,
  onClose,
  onAddExercise,
  initialPage = EMPTY_PAGE,
}: ExerciseSearchSheetProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <ExerciseSearchSheetContent
      initialPage={initialPage}
      key="exercise-search-sheet-open"
      onAddExercise={onAddExercise}
      onClose={onClose}
    />
  );
}

function ExerciseSearchSheetContent({
  onClose,
  onAddExercise,
  initialPage,
}: Omit<ExerciseSearchSheetProps, "isOpen"> & { initialPage: ExercisePage }) {
  const t = useTranslations("live.adhocUi");
  const tCommon = useTranslations("common");
  const hasInitialPage = initialPage.items.length > 0;
  const [pager] = useState(
    () =>
      new ExerciseSearchPager(
        searchExercisesServerAction,
        hasInitialPage ? { filters: EMPTY_FILTERS, page: initialPage } : undefined,
      ),
  );
  const search = useSyncExternalStore(pager.subscribe, pager.getSnapshot, pager.getSnapshot);
  const { filters } = search;
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const lifecycleRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) {
        return;
      }

      // Asks the pager, not a flag: a StrictMode remount cancels the first fetch and must retry it.
      const { hasLoaded, isLoading } = pager.getSnapshot();
      if (!hasLoaded && !isLoading) {
        pager.search(EMPTY_FILTERS);
      }

      // Closing the sheet drops any pending search so it cannot land after unmount.
      return () => pager.cancel();
    },
    [pager],
  );

  const escapeKeyRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) {
        return;
      }

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          if (isFilterOpen) {
            setIsFilterOpen(false);
          } else {
            onClose();
          }
        }
      };
      globalThis.addEventListener("keydown", handleKeyDown);
      return () => {
        globalThis.removeEventListener("keydown", handleKeyDown);
      };
    },
    [isFilterOpen, onClose],
  );

  const listRef = useRef<HTMLDivElement>(null);

  const applyFilters = useCallback(
    (next: ExerciseFilters, debounceMs: number) => {
      // New results start at the top; a kept offset would also trip the auto-load at once.
      if (listRef.current) {
        listRef.current.scrollTop = 0;
      }
      if (isFilterEmpty(next) && hasInitialPage) {
        pager.show(next, initialPage);
        return;
      }
      pager.search(next, { debounceMs });
    },
    [hasInitialPage, initialPage, pager],
  );

  const handleQueryChange = (val: string) => {
    applyFilters({ ...filters, q: val }, 250);
  };

  const handleClearQuery = () => {
    applyFilters({ ...filters, q: "" }, 0);
  };

  const handleClearFacets = () => {
    applyFilters({ ...EMPTY_FILTERS, q: filters.q }, 0);
  };

  const handleRemoveChip = (facet: ActiveChip["facet"], value: number) => {
    if (facet === "aiOnly") {
      applyFilters({ ...filters, aiOnly: false }, 0);
      return;
    }
    applyFilters(
      {
        ...filters,
        [facet]: (filters[facet] as number[]).filter((entry) => entry !== value),
      },
      0,
    );
  };

  // Narrows the loaded rows at once while typing; the server search catches up after the debounce.
  const results = useMemo(
    () => sortExercises(filterExercises(search.items, filters), "relevance"),
    [search.items, filters],
  );
  const isSyncing = search.isLoading;

  const activeCount = countActiveFilters(filters);

  const activeChips = useMemo(() => {
    const chips: ActiveChip[] = [];
    for (const facet of Object.keys(FILTER_FACETS) as FilterFacet[]) {
      for (const value of filters[facet]) {
        const option = FILTER_FACETS[facet].options.find((entry) => entry.value === value);
        if (option) {
          chips.push({
            id: `${facet}-${value}`,
            label: tCommon(`taxonomy.${option.code}`),
            facet,
            value,
          });
        }
      }
    }
    if (filters.aiOnly) {
      chips.push({ id: "ai-only", label: "AI Feedback", facet: "aiOnly", value: 1 });
    }
    return chips;
  }, [filters, tCommon]);

  const showInitialLoading = isSyncing && search.items.length === 0;

  return (
    <div ref={lifecycleRef} className="bottom-search-sheet-container">
      <div aria-hidden="true" className="bottom-search-sheet__backdrop" onClick={onClose} />
      <div
        aria-label={t("addMovement")}
        aria-modal="true"
        className="bottom-search-sheet"
        ref={escapeKeyRef}
        role="dialog"
      >
        <div className="bottom-search-sheet__handle" />
        <div className="bottom-search-sheet__header">
          <h2>{t("addMovement")}</h2>
          <button
            aria-label={t("closeSheet")}
            className="bottom-search-sheet__close"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <div className="bottom-search-sheet__controls">
          <div className="bottom-search-sheet__input-wrap">
            <Search className="bottom-search-sheet__search-icon" size={17} />
            <input
              aria-label={t("searchLibrary")}
              autoFocus
              className="bottom-search-sheet__input"
              inputMode="search"
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder={t("searchPlaceholder")}
              type="search"
              value={filters.q}
            />
            {isSyncing ? (
              <Loader2
                aria-hidden="true"
                className="bottom-search-sheet__status-icon animate-spin"
                size={16}
              />
            ) : filters.q ? (
              <button
                aria-label={tCommon("exerciseSearch.clearSearch")}
                className="bottom-search-sheet__clear"
                onClick={handleClearQuery}
                type="button"
              >
                <X aria-hidden="true" size={15} />
              </button>
            ) : null}
          </div>

          <button
            aria-expanded={isFilterOpen}
            aria-label={activeCount === 0 ? "Filters" : `Filters, ${activeCount} active`}
            className="icon-button shrink-0"
            data-active={activeCount > 0 || undefined}
            onClick={() => setIsFilterOpen(true)}
            type="button"
          >
            <SlidersHorizontal aria-hidden="true" size={18} strokeWidth={2} />
            {activeCount > 0 ? <span className="icon-button__badge">{activeCount}</span> : null}
          </button>
        </div>

        {activeChips.length > 0 ? (
          <div className="bottom-search-sheet__chips">
            {activeChips.map((chip) => (
              <button
                aria-label={`Remove ${chip.label} filter`}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--color-surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-action)] cursor-pointer"
                key={chip.id}
                onClick={() => handleRemoveChip(chip.facet, chip.value)}
                type="button"
              >
                <span>{chip.label}</span>
                <X aria-hidden="true" className="text-[var(--color-text-muted)]" size={12} />
              </button>
            ))}
            <button
              className="text-button text-xs font-semibold text-[var(--color-action)] px-1"
              onClick={handleClearFacets}
              type="button"
            >
              {tCommon("exerciseSearch.resetFilters")}
            </button>
          </div>
        ) : null}

        <div aria-busy={isSyncing} className="bottom-search-sheet__list" ref={listRef}>
          {showInitialLoading ? (
            <p aria-live="polite" className="bottom-search-sheet__empty">
              {t("searching")}
            </p>
          ) : results.length === 0 ? (
            <p className="bottom-search-sheet__empty">{t("noMatches")}</p>
          ) : (
            results.map((item) => {
              const meta = exerciseMetaCodes(item)
                .map((code) => tCommon(`taxonomy.${code}`))
                .join(" · ");
              return (
                <div className="bottom-search-sheet__item" key={item.id}>
                  <div className="bottom-search-sheet__item-info">
                    <strong>{item.name}</strong>
                    <span>
                      {meta || `3 × 10 · ${item.defaultRestSeconds || 90} sec ${t("rest")}`}
                    </span>
                  </div>
                  <button
                    aria-label={`Add ${item.name}`}
                    className="ui-button ui-button--secondary ui-button--medium shrink-0"
                    onClick={() => {
                      onAddExercise(toExerciseResult(item));
                      onClose();
                    }}
                    type="button"
                  >
                    <Plus size={15} />
                    {t("add")}
                  </button>
                </div>
              );
            })
          )}
          {showInitialLoading ? null : (
            <LoadMoreFooter
              hasMore={search.hasMore}
              isLoadingMore={search.isLoadingMore}
              onLoadMore={pager.loadMore}
              shown={search.items.length}
              total={search.total}
            />
          )}
        </div>
      </div>

      <FilterPanel
        filters={filters}
        onChange={(next) => applyFilters(next, 0)}
        onClear={handleClearFacets}
        onClose={() => setIsFilterOpen(false)}
        open={isFilterOpen}
        resultCount={isSyncing ? results.length : search.total}
      />
    </div>
  );
}
