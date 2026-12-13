"use client";

import { Loader2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState } from "react";

import {
  countActiveFilters,
  EMPTY_FILTERS,
  exerciseMetaCodes,
  FILTER_FACETS,
  filterExercises,
  sortExercises,
} from "@/features/exercise/domain/exercise";
import type {
  ExerciseFilters,
  ExerciseSummary,
  FilterFacet,
} from "@/features/exercise/domain/exercise";
import { searchExercisesServerAction } from "@/features/exercise/server/catalog-actions";
import { FilterPanel } from "@/features/exercise/ui/filter-panel";
import { toExerciseResult } from "@/features/workout/model/adhoc-types";
import type { ExerciseResult } from "@/features/workout/model/workout.types";

interface ExerciseSearchSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddExercise: (exercise: ExerciseResult) => void;
  initialExercises?: ExerciseSummary[];
}

interface ActiveChip {
  id: string;
  label: string;
  facet: FilterFacet | "aiOnly";
  value: number;
}

const EMPTY_CATALOG: ExerciseSummary[] = [];

function isFilterEmpty(filters: ExerciseFilters): boolean {
  return filters.q.trim() === "" && countActiveFilters(filters) === 0;
}

export function ExerciseSearchSheet({
  isOpen,
  onClose,
  onAddExercise,
  initialExercises = EMPTY_CATALOG,
}: ExerciseSearchSheetProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <ExerciseSearchSheetContent
      initialExercises={initialExercises}
      key="exercise-search-sheet-open"
      onAddExercise={onAddExercise}
      onClose={onClose}
    />
  );
}

function ExerciseSearchSheetContent({
  onClose,
  onAddExercise,
  initialExercises,
}: Omit<ExerciseSearchSheetProps, "isOpen"> & { initialExercises: ExerciseSummary[] }) {
  const t = useTranslations("live.adhocUi");
  const tCommon = useTranslations("common");
  const [pool, setPool] = useState<ExerciseSummary[]>(initialExercises);
  const [filters, setFilters] = useState<ExerciseFilters>(EMPTY_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didInitialFetchRef = useRef(initialExercises.length > 0);
  const requestSeqRef = useRef(0);

  const runSearch = useCallback(async (nextFilters: ExerciseFilters) => {
    const seq = ++requestSeqRef.current;
    setIsSyncing(true);
    try {
      const data = await searchExercisesServerAction(nextFilters);
      if (requestSeqRef.current === seq) {
        setPool(data);
        setIsSyncing(false);
      }
    } catch {
      if (requestSeqRef.current === seq) {
        setIsSyncing(false);
      }
    }
  }, []);

  const lifecycleRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) {
        return;
      }

      if (!didInitialFetchRef.current) {
        didInitialFetchRef.current = true;
        void runSearch(EMPTY_FILTERS);
      }

      return () => {
        requestSeqRef.current += 1;
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
      };
    },
    [runSearch],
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

  const applyFilters = useCallback(
    (next: ExerciseFilters, debounceMs: number) => {
      setFilters(next);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      if (isFilterEmpty(next) && initialExercises.length > 0) {
        requestSeqRef.current += 1;
        setPool(initialExercises);
        setIsSyncing(false);
        return;
      }

      if (debounceMs > 0) {
        timerRef.current = setTimeout(() => {
          void runSearch(next);
        }, debounceMs);
      } else {
        void runSearch(next);
      }
    },
    [initialExercises, runSearch],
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

  const results = useMemo(
    () => sortExercises(filterExercises(pool, filters), "relevance"),
    [pool, filters],
  );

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

  const showInitialLoading = isSyncing && pool.length === 0;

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

        <div aria-busy={isSyncing} className="bottom-search-sheet__list">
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
        </div>
      </div>

      <FilterPanel
        filters={filters}
        onChange={(next) => applyFilters(next, 0)}
        onClear={handleClearFacets}
        onClose={() => setIsFilterOpen(false)}
        open={isFilterOpen}
        resultCount={results.length}
      />
    </div>
  );
}
