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
  const t = useTranslations("live");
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
      <button
        aria-label={t("adhoc.editModal.closeScrim")}
        className="exercise-edit-modal__scrim"
        onClick={onClose}
        type="button"
      />
      <div
        aria-label={t("adhoc.editModal.title", { name: exercise.name })}
        aria-modal="true"
        className="exercise-edit-modal"
        role="dialog"
      >
        <div className="exercise-edit-modal__header">
          <h2>{t("adhoc.editModal.title", { name: exercise.name })}</h2>
          <button
            aria-label={t("adhoc.editModal.closeAria")}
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
              <span>{t("adhoc.editModal.sets")}</span>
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
              <span>{t("adhoc.editModal.reps")}</span>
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
                <span>{t("adhoc.editModal.weightKg")}</span>
                <input
                  className="edit-field__input"
                  min={0}
                  onChange={(e) => setWeightKg(Math.max(0, Number(e.target.value) || 0))}
                  onInvalid={(e) => e.preventDefault()}
                  placeholder={t("adhoc.editModal.weightPlaceholder")}
                  type="number"
                  value={weightKg ?? ""}
                />
              </label>
            )}
          </div>

          <label className="edit-field">
            <span>{t("adhoc.editModal.restPeriod")}</span>
            <select
              className="edit-field__input edit-field__select"
              onChange={(e) => setRest(e.target.value)}
              value={rest}
            >
              {[30, 45, 60, 75, 90, 120].map((sec) => (
                <option key={sec} value={`${sec} sec`}>
                  {t("adhoc.editModal.restSecondsOption", { seconds: sec })}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="exercise-edit-modal__footer">
          <button
            className="ui-button ui-button--secondary ui-button--medium"
            onClick={onClose}
            type="button"
          >
            {t("adhoc.editModal.cancel")}
          </button>
          <button
            className="ui-button ui-button--primary ui-button--medium"
            onClick={handleSave}
            type="button"
          >
            {t("adhoc.editModal.saveChanges")}
          </button>
        </div>
      </div>
    </div>
  );
}
