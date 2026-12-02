"use client";

import { Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import type { ExerciseResult } from "@/features/workout/model/workout.types";
import { searchExercises } from "@/features/workout/server/workout-actions";

interface ExerciseSearchSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddExercise: (exercise: ExerciseResult) => void;
}

export function ExerciseSearchSheet({ isOpen, onClose, onAddExercise }: ExerciseSearchSheetProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <ExerciseSearchSheetContent
      key="exercise-search-sheet-open"
      onClose={onClose}
      onAddExercise={onAddExercise}
    />
  );
}

function ExerciseSearchSheetContent({
  onClose,
  onAddExercise,
}: Omit<ExerciseSearchSheetProps, "isOpen">) {
  const t = useTranslations("live");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExerciseResult[]>([]);
  const [isPending, startTransition] = useTransition();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const containerRef = (node: HTMLDivElement | null) => {
    if (!node) return;

    startTransition(async () => {
      const data = await searchExercises("");
      setResults(data);
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      startTransition(async () => {
        const data = await searchExercises(val);
        setResults(data);
      });
    }, 250);
  };

  return (
    <div ref={containerRef} className="bottom-search-sheet-container">
      <div aria-hidden="true" className="bottom-search-sheet__backdrop" onClick={onClose} />
      <div
        aria-label={t("adhoc.searchSheet.title")}
        aria-modal="true"
        className="bottom-search-sheet"
        role="dialog"
      >
        <div className="bottom-search-sheet__handle" />
        <div className="bottom-search-sheet__header">
          <h2>{t("adhoc.searchSheet.title")}</h2>
          <button
            aria-label={t("adhoc.searchSheet.closeAria")}
            className="bottom-search-sheet__close"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <div className="bottom-search-sheet__input-wrap">
          <Search className="bottom-search-sheet__search-icon" size={17} />
          <input
            aria-label={t("adhoc.searchSheet.inputAria")}
            autoFocus
            className="bottom-search-sheet__input"
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={t("adhoc.searchSheet.placeholder")}
            type="text"
            value={query}
          />
        </div>

        <div aria-busy={isPending} className="bottom-search-sheet__list">
          {isPending ? (
            <p aria-live="polite" className="bottom-search-sheet__empty">
              {t("adhoc.searchSheet.searching")}
            </p>
          ) : results.length === 0 ? (
            <p className="bottom-search-sheet__empty">{t("adhoc.searchSheet.empty")}</p>
          ) : (
            results.map((item) => (
              <div className="bottom-search-sheet__item" key={item.id}>
                <div className="bottom-search-sheet__item-info">
                  <strong>{item.name}</strong>
                  <span>
                    {item.prescription} · {t("adhoc.builder.restSuffix", { rest: item.rest })}
                  </span>
                </div>
                <button
                  aria-label={t("adhoc.searchSheet.addAria", { name: item.name })}
                  className="ui-button ui-button--secondary ui-button--medium"
                  onClick={() => {
                    onAddExercise(item);
                    onClose();
                  }}
                  type="button"
                >
                  <Plus size={15} />
                  {t("adhoc.searchSheet.add")}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
