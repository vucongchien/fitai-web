"use client";

import { X } from "lucide-react";

import { countActiveFilters, FILTER_FACETS } from "@/features/exercise/domain/exercise";
import type { ExerciseFilters, FilterFacet } from "@/features/exercise/domain/exercise";
import type { EnumOption } from "@/shared/lib/taxonomy";

export interface FilterPanelLabels {
  title?: string;
  closeAria?: string;
  dialogAria?: string;
  facets?: Partial<Record<FilterFacet, string>>;
  aiOnlyTitle?: string;
  aiOnlyDescription?: string;
  clearAll?: string;
  showResults?: (count: number) => string;
}

interface FilterPanelProps {
  open: boolean;
  filters: ExerciseFilters;
  resultCount: number;
  onChange: (next: ExerciseFilters) => void;
  onClear: () => void;
  onClose: () => void;
  labels?: FilterPanelLabels;
}

const FACET_ORDER: FilterFacet[] = ["muscles", "equipment", "categories", "levels"];

export function FilterPanel({
  open,
  filters,
  resultCount,
  onChange,
  onClear,
  onClose,
  labels,
}: FilterPanelProps) {
  const activeCount = countActiveFilters(filters);

  const toggle = (facet: FilterFacet, value: number) => {
    const current = filters[facet] as number[];
    const next = current.includes(value)
      ? current.filter((entry) => entry !== value)
      : [...current, value];
    onChange({ ...filters, [facet]: next });
  };

  if (!open) {
    return null;
  }

  const title = labels?.title ?? "Filters";
  const closeAria = labels?.closeAria ?? "Close filters";
  const dialogAria = labels?.dialogAria ?? "Filter exercises";
  const aiOnlyTitle = labels?.aiOnlyTitle ?? "AI form tracking only";
  const aiOnlyDescription = labels?.aiOnlyDescription ?? "Show movements the camera can score.";
  const clearAll = labels?.clearAll ?? "Clear all";
  const showResultsLabel = labels?.showResults
    ? labels.showResults(resultCount)
    : `Show ${resultCount} ${resultCount === 1 ? "result" : "results"}`;

  return (
    <div className="filter-sheet">
      <button
        aria-label={closeAria}
        className="filter-sheet__backdrop"
        onClick={onClose}
        type="button"
      />

      <dialog aria-label={dialogAria} className="filter-sheet__inner" open>
        <span aria-hidden="true" className="filter-sheet__handle" />

        <header className="filter-sheet__head">
          <h2 className="filter-sheet__title">{title}</h2>
          <button aria-label={closeAria} className="icon-button" onClick={onClose} type="button">
            <X aria-hidden="true" size={18} />
          </button>
        </header>

        <div className="filter-sheet__body">
          {FACET_ORDER.map((facet) => (
            <ChipGroup
              key={facet}
              label={labels?.facets?.[facet] ?? FILTER_FACETS[facet].label}
              options={FILTER_FACETS[facet].options}
              activeValues={filters[facet]}
              onToggle={(value) => toggle(facet, value)}
            />
          ))}

          <label aria-label={aiOnlyTitle} className="switch-row">
            <div className="switch-row__text">
              <span>{aiOnlyTitle}</span>
              <small>{aiOnlyDescription}</small>
            </div>
            <span className="switch">
              <input
                checked={filters.aiOnly}
                onChange={(event) => onChange({ ...filters, aiOnly: event.target.checked })}
                type="checkbox"
              />
              <span aria-hidden="true" className="switch__track" />
            </span>
          </label>
        </div>

        <footer className="filter-sheet__foot">
          <button
            className="text-button"
            disabled={activeCount === 0}
            onClick={onClear}
            type="button"
          >
            {clearAll}
          </button>
          <button className="primary-button" onClick={onClose} type="button">
            {showResultsLabel}
          </button>
        </footer>
      </dialog>
    </div>
  );
}

interface ChipGroupProps {
  label: string;
  options: readonly EnumOption<number>[];
  activeValues: readonly number[];
  onToggle: (value: number) => void;
}

function ChipGroup({ label, options, activeValues, onToggle }: ChipGroupProps) {
  return (
    <fieldset className="chip-set">
      <legend className="chip-set__label">{label}</legend>
      <div className="chip-set__row">
        {options.map((option) => {
          const active = activeValues.includes(option.value);
          return (
            <button
              aria-pressed={active}
              className="chip"
              data-active={active || undefined}
              key={option.value}
              onClick={() => onToggle(option.value)}
              type="button"
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
