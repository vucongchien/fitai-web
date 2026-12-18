"use client";

import { AlertCircle, Dumbbell, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore } from "react";

import { countActiveFilters, EMPTY_FILTERS } from "@/features/exercise/domain/exercise";
import type { ExerciseFilters } from "@/features/exercise/domain/exercise";
import {
  type ExerciseSearchState,
  ExerciseSearchPager,
  INITIAL_SEARCH_STATE,
} from "@/features/exercise/model/exercise-search-pager";
import { searchExercisesServerAction } from "@/features/exercise/server/catalog-actions";
import { ExerciseCard } from "@/features/exercise/ui/exercise-card";
import { FilterPanel } from "@/features/exercise/ui/filter-panel";
import { LoadMoreFooter } from "@/features/exercise/ui/load-more-footer";
import { MuscleGroup } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

import { muscleGroupCode } from "../../exercise/taxonomy";

const QUICK_MUSCLES: MuscleGroup[] = [
  MuscleGroup.CHEST,
  MuscleGroup.LATS,
  MuscleGroup.QUADRICEPS,
  MuscleGroup.SHOULDERS,
  MuscleGroup.BICEPS,
  MuscleGroup.ABDOMINALS,
];

const SEARCH_DEBOUNCE_MS = 200;

/** The side panel's search outlives the pane, so reopening keeps the results and pages. */
class QuickSearchStore {
  private pager = new ExerciseSearchPager((filters, offset) =>
    searchExercisesServerAction(filters, offset),
  );

  subscribe = (listener: () => void) => {
    const unsubscribe = this.pager.subscribe(listener);
    const state = this.pager.getSnapshot();
    if (!state.hasLoaded && !state.isLoading && typeof globalThis.window !== "undefined") {
      this.pager.search(state.filters);
    }
    return unsubscribe;
  };

  getSnapshot = () => this.pager.getSnapshot();
  getServerSnapshot = () => INITIAL_SEARCH_STATE;

  search = (filters: ExerciseFilters, options?: { debounceMs?: number }) =>
    this.pager.search(filters, options);
  loadMore = () => this.pager.loadMore();
  reset = () => this.pager.reset();
}

export const quickSearchStore = new QuickSearchStore();

function QuickSearchResults({
  searchState,
  onRetry,
}: {
  searchState: ExerciseSearchState;
  onRetry: () => void;
}) {
  const t = useTranslations("common");

  if (searchState.items.length > 0) {
    return (
      <>
        {searchState.items.map((exercise) => (
          <div key={exercise.id} className="py-2.5 first:pt-0 last:pb-0">
            <ExerciseCard exercise={exercise} />
          </div>
        ))}
        <LoadMoreFooter
          hasMore={searchState.hasMore}
          isLoadingMore={searchState.isLoadingMore}
          onLoadMore={quickSearchStore.loadMore}
          shown={searchState.items.length}
          showCount={false}
          total={searchState.total}
        />
      </>
    );
  }

  if (searchState.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center text-neutral-400">
        <Loader2 className="animate-spin text-neutral-300 mb-2.5" size={32} />
        <p className="text-sm font-medium text-neutral-600">{t("sidePanel.loadingMovements")}</p>
      </div>
    );
  }

  if (searchState.error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center text-neutral-400">
        <AlertCircle className="text-neutral-300 mb-2.5" size={36} />
        <p className="text-sm font-medium text-neutral-700">{t("sidePanel.loadError")}</p>
        <button
          className="mt-3 text-xs font-semibold text-[var(--color-action)] hover:underline cursor-pointer"
          onClick={onRetry}
          type="button"
        >
          {t("errors.tryAgain")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center text-neutral-400">
      <Dumbbell className="text-neutral-300 mb-2.5" size={36} />
      <p className="text-sm font-medium text-neutral-700">{t("sidePanel.noMovements")}</p>
      <p className="text-xs text-neutral-400 mt-1">{t("sidePanel.noMovementsHint")}</p>
    </div>
  );
}

export function QuickSearchPane() {
  const t = useTranslations("common");
  const tSearch = useTranslations("workout.search");
  const [panelOpen, setPanelOpen] = useState(false);

  const searchState = useSyncExternalStore(
    quickSearchStore.subscribe,
    quickSearchStore.getSnapshot,
    quickSearchStore.getServerSnapshot,
  );

  const { filters, total, isLoading, hasLoaded } = searchState;

  const resultsRef = useRef<HTMLDivElement>(null);
  // New results start at the top; a kept offset would also trip the auto-load at once.
  const runSearch: typeof quickSearchStore.search = (next, options) => {
    if (resultsRef.current) {
      resultsRef.current.scrollTop = 0;
    }
    quickSearchStore.search(next, options);
  };

  const activeCount = countActiveFilters(filters);

  return (
    <div className="flex flex-col h-full bg-white">
      {/* 1. Mobile-Matched Search Bar with Filter Button */}
      <div className="flex items-center gap-2 p-4 border-b border-neutral-100 bg-white">
        <label className="search-field flex-1">
          <Search aria-hidden="true" size={18} strokeWidth={2} />
          <input
            autoFocus
            aria-label={tSearch("searchAria")}
            className="w-full text-sm"
            inputMode="search"
            onChange={(e) =>
              runSearch({ ...filters, q: e.target.value }, { debounceMs: SEARCH_DEBOUNCE_MS })
            }
            placeholder={t("sidePanel.searchPlaceholder")}
            type="search"
            value={filters.q}
          />
          {isLoading ? (
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" size={16} />
          ) : filters.q ? (
            <button
              aria-label={tSearch("clearSearchAria")}
              className="search-field__clear cursor-pointer"
              onClick={() => runSearch({ ...filters, q: "" })}
              type="button"
            >
              <X aria-hidden="true" size={16} />
            </button>
          ) : null}
        </label>

        <button
          aria-expanded={panelOpen}
          aria-label={
            activeCount === 0
              ? tSearch("filtersAria")
              : tSearch("filtersActiveAria", { count: activeCount })
          }
          className="icon-button shrink-0 cursor-pointer"
          data-active={activeCount > 0 || undefined}
          onClick={() => setPanelOpen(true)}
          type="button"
        >
          <SlidersHorizontal aria-hidden="true" size={18} strokeWidth={2} />
          {activeCount > 0 && <span className="icon-button__badge">{activeCount}</span>}
        </button>
      </div>

      {/* 2. Quick Body Area Chips using native .chip design tokens */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 py-2.5 border-b border-neutral-100 bg-white">
        <button
          aria-pressed={filters.muscles.length === 0}
          className="chip cursor-pointer"
          data-active={filters.muscles.length === 0 || undefined}
          onClick={() => runSearch({ ...filters, muscles: [] })}
          type="button"
        >
          {t("sidePanel.allMuscles")}
        </button>
        {QUICK_MUSCLES.map((muscle) => {
          const active = filters.muscles.includes(muscle);
          return (
            <button
              key={muscle}
              aria-pressed={active}
              className="chip cursor-pointer"
              data-active={active || undefined}
              onClick={() => runSearch({ ...filters, muscles: [muscle] })}
              type="button"
            >
              {t(`taxonomy.${muscleGroupCode(muscle)}`)}
            </button>
          );
        })}
      </div>

      {/* 3. Search Metadata bar */}
      <div className="px-4 py-2 flex items-center justify-between text-xs text-neutral-500 border-b border-neutral-100 bg-neutral-50/50">
        <span>
          {isLoading && !hasLoaded
            ? t("sidePanel.loadingMovements")
            : t("sidePanel.movementsCount", { count: total })}
        </span>
        {activeCount > 0 && (
          <button
            className="text-xs font-semibold text-[var(--color-action)] hover:underline cursor-pointer"
            onClick={() => runSearch(EMPTY_FILTERS)}
            type="button"
          >
            {t("sidePanel.resetFilters", { count: activeCount })}
          </button>
        )}
      </div>

      {/* 4. Exercise Card Results using standard ExerciseCard component */}
      <div
        className="flex-1 overflow-y-auto px-4 py-3 divide-y divide-neutral-100"
        ref={resultsRef}
      >
        <QuickSearchResults searchState={searchState} onRetry={() => runSearch(filters)} />
      </div>

      {/* 5. Mobile-style FilterPanel Sheet */}
      <FilterPanel
        filters={filters}
        onChange={(nextFilters) => runSearch(nextFilters)}
        onClear={() => runSearch({ ...EMPTY_FILTERS, q: filters.q })}
        onClose={() => setPanelOpen(false)}
        open={panelOpen}
        resultCount={total}
      />
    </div>
  );
}
