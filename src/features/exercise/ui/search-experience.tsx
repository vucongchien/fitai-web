"use client";
import { ArrowLeft, Loader2, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";

import {
  countActiveFilters,
  EMPTY_FILTERS,
  FILTER_FACETS,
  filterExercises,
  parseFilterParams,
  sortExercises,
  toFilterSearchString,
} from "@/features/exercise/domain/exercise";
import type {
  ExerciseFilters,
  ExercisePage,
  FilterFacet,
} from "@/features/exercise/domain/exercise";
import { ExerciseSearchPager } from "@/features/exercise/model/exercise-search-pager";
import { searchExercisesServerAction } from "@/features/exercise/server/catalog-actions";
import { ExerciseCard } from "@/features/exercise/ui/exercise-card";
import { FilterPanel } from "@/features/exercise/ui/filter-panel";
import { LoadMoreFooter } from "@/features/exercise/ui/load-more-footer";
import { EmptyState } from "@/shared/ui/empty-state";
import { NAV_BACK } from "@/shared/ui/transition-types";

/** Typing filters the loaded results at once; the server search runs after this pause. */
const QUERY_DEBOUNCE_MS = 300;

interface SearchExperienceProps {
  /** First page for the URL's filters, rendered on the server. */
  initialPage: ExercisePage;
}

interface ActiveChip {
  id: string;
  label: string;
  facet: FilterFacet | "aiOnly";
  value: number;
}

export function SearchExperience({ initialPage }: SearchExperienceProps) {
  const t = useTranslations("common.exerciseSearch");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isSearching, startTransition] = useTransition();

  const searchParamsString = searchParams.toString();

  const filters = useMemo(
    () => parseFilterParams(new URLSearchParams(searchParamsString)),
    [searchParamsString],
  );
  const [panelOpen, setPanelOpen] = useState(false);

  // A new server page (new URL filters) starts a fresh pager, dropping pages appended to the old one.
  const [paging, setPaging] = useState(() => ({
    page: initialPage,
    pager: new ExerciseSearchPager(searchExercisesServerAction, { filters, page: initialPage }),
  }));
  let { pager } = paging;
  if (paging.page !== initialPage) {
    pager = new ExerciseSearchPager(searchExercisesServerAction, { filters, page: initialPage });
    setPaging({ page: initialPage, pager });
  }
  const catalog = useSyncExternalStore(pager.subscribe, pager.getSnapshot, pager.getSnapshot);
  const rawExercises = catalog.items;

  // The input owns what the user types, so keystrokes never wait on a server round trip.
  const [query, setQueryState] = useState(filters.q);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Ref-callback cleanup: a pending search must not navigate back here after the page unmounts.
  const cancelPendingSearchOnUnmount = useCallback(
    () => () => clearTimeout(debounceRef.current),
    [],
  );
  const currentFilters = useMemo(() => ({ ...filters, q: query }), [filters, query]);

  const syncUrl = useCallback(
    (next: ExerciseFilters) => {
      const qs = toFilterSearchString(next);
      const target = qs ? `${pathname}?${qs}` : pathname;
      // New results start at the top; a kept offset would also trip the auto-load at once.
      globalThis.scrollTo({ top: 0 });
      startTransition(() => {
        router.replace(target, { scroll: false });
      });
    },
    [pathname, router],
  );

  const updateFilters = useCallback(
    (next: ExerciseFilters) => {
      clearTimeout(debounceRef.current);
      setQueryState(next.q);
      syncUrl(next);
    },
    [syncUrl],
  );

  const setQuery = useCallback(
    (q: string) => {
      setQueryState(q);
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        syncUrl({ ...filters, q });
      }, QUERY_DEBOUNCE_MS);
    },
    [filters, syncUrl],
  );

  const clearQuery = useCallback(() => setQuery(""), [setQuery]);

  /** Drops every facet but keeps what the user typed. */
  const clearFacets = useCallback(() => {
    updateFilters({ ...EMPTY_FILTERS, q: query });
  }, [query, updateFilters]);

  const resetSearch = useCallback(() => {
    updateFilters(EMPTY_FILTERS);
  }, [updateFilters]);

  const openPanel = useCallback(() => setPanelOpen(true), []);
  const closePanel = useCallback(() => setPanelOpen(false), []);

  const results = useMemo(
    () => sortExercises(filterExercises(rawExercises, currentFilters), "relevance"),
    [rawExercises, currentFilters],
  );

  const activeCount = countActiveFilters(filters);

  const activeChips = useMemo(() => {
    const chips: ActiveChip[] = [];
    for (const facet of Object.keys(FILTER_FACETS) as FilterFacet[]) {
      for (const value of filters[facet]) {
        const option = FILTER_FACETS[facet].options.find((entry) => entry.value === value);
        chips.push({ id: `${facet}-${value}`, label: option?.label ?? "", facet, value });
      }
    }
    if (filters.aiOnly) {
      chips.push({ id: "ai-only", label: "AI Feedback", facet: "aiOnly", value: 1 });
    }
    return chips;
  }, [filters]);

  const removeChip = useCallback(
    (facet: ActiveChip["facet"], value: number) => {
      if (facet === "aiOnly") {
        updateFilters({ ...currentFilters, aiOnly: false });
        return;
      }
      updateFilters({
        ...currentFilters,
        [facet]: (currentFilters[facet] as number[]).filter((entry) => entry !== value),
      });
    },
    [currentFilters, updateFilters],
  );

  return (
    <div className="focused-page search-focus" ref={cancelPendingSearchOnUnmount}>
      <header className="focused-header search-header">
        <Link
          aria-label={tCommon("back")}
          className="focused-header__back"
          href="/home"
          transitionTypes={NAV_BACK}
        >
          <ArrowLeft aria-hidden="true" size={20} />
        </Link>

        <label className="search-field">
          <Search aria-hidden="true" size={18} strokeWidth={2} />
          <input
            autoFocus
            type="search"
            inputMode="search"
            placeholder={t("placeholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("title")}
          />
          {isSearching ? (
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" size={16} />
          ) : query ? (
            <button
              aria-label={t("clearSearch")}
              className="search-field__clear"
              onClick={clearQuery}
              type="button"
            >
              <X aria-hidden="true" size={16} />
            </button>
          ) : null}
        </label>

        <button
          aria-expanded={panelOpen}
          aria-label={activeCount === 0 ? "Filters" : `Filters, ${activeCount} active`}
          className="icon-button"
          data-active={activeCount > 0 || undefined}
          onClick={openPanel}
          type="button"
        >
          <SlidersHorizontal aria-hidden="true" size={18} strokeWidth={2} />
          {activeCount > 0 ? <span className="icon-button__badge">{activeCount}</span> : null}
        </button>
      </header>

      <main className="focused-main">
        <div className="search-meta">
          <span>{t("movementsCount", { shown: results.length, total: catalog.total })}</span>
          {activeCount > 0 ? (
            <button
              className="text-button text-xs font-semibold text-[var(--color-action)]"
              onClick={clearFacets}
              type="button"
            >
              {t("resetFilters")}
            </button>
          ) : null}
        </div>

        {activeChips.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 pb-2">
            {activeChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--color-surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-action)]"
                onClick={() => removeChip(chip.facet, chip.value)}
              >
                <span>{chip.label}</span>
                <X size={12} className="text-[var(--color-text-muted)]" />
              </button>
            ))}
          </div>
        ) : null}

        {results.length === 0 ? (
          <div className="search-empty-flow flex flex-col gap-6 py-4">
            <EmptyState
              icon={SearchX}
              title={t("noMatches")}
              description="Try removing a filter or broadening your search options."
              action={
                <button className="secondary-button" onClick={resetSearch} type="button">
                  {t("resetSearch")}
                </button>
              }
            />

            {rawExercises.length > 0 ? (
              <section className="search-recommendations border-t border-[var(--color-border)] pt-4">
                <h3 className="text-sm font-bold mb-3 text-[var(--color-text)]">
                  {t("suggestedMovements")}
                </h3>
                <ol className="ex-grid">
                  {rawExercises.slice(0, 8).map((exercise) => (
                    <li key={`rec-${exercise.id}`}>
                      <ExerciseCard exercise={exercise} />
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
          </div>
        ) : (
          <>
            <ol className="ex-grid">
              {results.map((exercise) => (
                <li key={exercise.id}>
                  <ExerciseCard exercise={exercise} />
                </li>
              ))}
            </ol>
            <LoadMoreFooter
              hasMore={catalog.hasMore}
              isLoadingMore={catalog.isLoadingMore}
              onLoadMore={pager.loadMore}
              shown={rawExercises.length}
              showCount={false}
              total={catalog.total}
            />
          </>
        )}
      </main>

      <FilterPanel
        open={panelOpen}
        filters={currentFilters}
        resultCount={query === filters.q ? catalog.total : results.length}
        onChange={updateFilters}
        onClear={clearFacets}
        onClose={closePanel}
      />
    </div>
  );
}
