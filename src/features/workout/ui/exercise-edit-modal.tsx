"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { AdhocExercise } from "@/features/workout/model/adhoc-types";

interface ExerciseEditModalProps {
  exercise: AdhocExercise;
  onClose: () => void;
  onSave: (updated: { sets: number; reps: number; rest: string; weightKg?: number }) => void;
}

export function ExerciseEditModal({ exercise, onClose, onSave }: ExerciseEditModalProps) {
  const t = useTranslations("live.adhocUi");
  const isWeighted = exercise.weightKg !== undefined;

  const [sets, setSets] = useState(exercise.sets || 3);
  const [reps, setReps] = useState(exercise.reps || 10);
  const [weightKg, setWeightKg] = useState<number | undefined>(exercise.weightKg);
  const [rest, setRest] = useState(exercise.rest || "60 sec");

  // React 19 Ref Cleanup: Escape key listener bound to modal lifecycle
  const backdropRef = (node: HTMLDivElement | null) => {
    if (!node) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  };

  const handleSave = () => {
    onSave({
      sets,
      reps,
      rest,
      weightKg: isWeighted ? weightKg : undefined,
    });
  };

  return (
    <div ref={backdropRef} className="exercise-edit-modal-backdrop">
      {/*
        The dimmed area is a real button, not a div with onClick: it is the only
        pointer affordance for dismissing, so it needs to be reachable and
        operable from the keyboard too. Escape is handled above; this covers the
        click path without a stopPropagation wrapper around the dialog.
      */}
      <button
        aria-label={t("closeEditor")}
        className="exercise-edit-modal__scrim"
        onClick={onClose}
        type="button"
      />
      <div
        aria-label={`{t("configure")} ${exercise.name}`}
        aria-modal="true"
        className="exercise-edit-modal"
        role="dialog"
      >
        <div className="exercise-edit-modal__header">
          <h2>{t("configure")} {exercise.name}</h2>
          <button
            aria-label={t("closeModal")}
            className="exercise-edit-modal__close"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <div className="exercise-edit-modal__body">
          <div className={`edit-form-grid ${isWeighted ? "edit-form-grid--3col" : ""}`}>
            <label className="edit-field">
              <span>{t("sets")}</span>
              <input
                className="edit-field__input"
                max={15}
                min={1}
                onChange={(e) => setSets(Math.max(1, Number(e.target.value) || 1))}
                onInvalid={(e) => e.preventDefault()}
                type="number"
                value={sets}
              />
            </label>

            <label className="edit-field">
              <span>{t("reps")}</span>
              <input
                className="edit-field__input"
                max={100}
                min={1}
                onChange={(e) => setReps(Math.max(1, Number(e.target.value) || 1))}
                onInvalid={(e) => e.preventDefault()}
                type="number"
                value={reps}
              />
            </label>

            {isWeighted && (
              <label className="edit-field">
                <span>{t("weightKg")}</span>
                <input
                  className="edit-field__input"
                  min={0}
                  onChange={(e) => setWeightKg(Math.max(0, Number(e.target.value) || 0))}
                  onInvalid={(e) => e.preventDefault()}
                  placeholder="e.g. 14"
                  type="number"
                  value={weightKg ?? ""}
                />
              </label>
            )}
          </div>

          <label className="edit-field">
            <span>{t("restPeriod")}</span>
            <select
              className="edit-field__input edit-field__select"
              onChange={(e) => setRest(e.target.value)}
              value={rest}
            >
              <option value="30 sec">{t("sec", { s: 30 })}</option>
              <option value="45 sec">{t("sec", { s: 45 })}</option>
              <option value="60 sec">{t("sec", { s: 60 })}</option>
              <option value="75 sec">{t("sec", { s: 75 })}</option>
              <option value="90 sec">{t("sec", { s: 90 })}</option>
              <option value="120 sec">{t("sec", { s: 120 })}</option>
            </select>
          </label>
        </div>

        <div className="exercise-edit-modal__footer">
          <button
            className="ui-button ui-button--secondary ui-button--medium"
            onClick={onClose}
            type="button"
          >
            {t("cancel")}
          </button>
          <button
            className="ui-button ui-button--primary ui-button--medium"
            onClick={handleSave}
            type="button"
          >
            {t("saveChanges")}
          </button>
        </div>
      </div>
    </div>
  );
}
