"use client";

import { Check, Clock, Dumbbell, Minus, Plus, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { CSSProperties } from "react";

import { getFatigueLevel } from "@/features/workout/domain/pose-metrics";
import { isTimedExercise } from "@/features/workout/domain/session-guards";
import type { LiveExercise, MotionSpec } from "@/features/workout/model/live-session.types";
import { Button } from "@/shared/ui/button";

import styles from "./set-confirm-dialog.module.css";

export interface SetConfirmData {
  actualReps?: number;
  actualSeconds?: number;
  weightKg: number;
  rpe?: number;
}

interface SetConfirmProps {
  exercise: LiveExercise;
  spec?: Partial<MotionSpec> | null;
  currentSet: number;
  totalSets: number;
  aiCountedReps?: number;
  secondsElapsed?: number;
  onConfirm: (data: SetConfirmData) => void;
  onClose: () => void;
}

const effortPresets = [
  { label: "Light", value: 40 },
  { label: "Moderate", value: 60 },
  { label: "High", value: 80 },
  { label: "Max", value: 100 },
] as const;

function showDialog(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open) return;
  dialog.showModal();
}

function dismissDialog(event: { currentTarget: HTMLButtonElement }) {
  event.currentTarget.closest("dialog")?.close();
}

function Stepper({
  id,
  value,
  unit,
  step,
  min,
  onChange,
}: {
  id: string;
  value: number | null;
  unit: string;
  step: number;
  min: number;
  onChange: (value: number | null) => void;
}) {
  return (
    <div className={styles.stepper}>
      <button
        aria-label={`Decrease ${unit}`}
        disabled={value === null || value <= min}
        onClick={() => value !== null && onChange(Math.max(min, value - step))}
        type="button"
      >
        <Minus aria-hidden="true" size={18} />
      </button>
      <input
        id={id}
        inputMode={step < 1 ? "decimal" : "numeric"}
        min={min}
        step={step < 1 ? step : 1}
        type="number"
        value={value ?? ""}
        onChange={(event) => {
          const number = event.currentTarget.valueAsNumber;
          onChange(Number.isFinite(number) ? number : null);
        }}
      />
      <button
        aria-label={`Increase ${unit}`}
        onClick={() => onChange((value ?? 0) + step)}
        type="button"
      >
        <Plus aria-hidden="true" size={18} />
      </button>
    </div>
  );
}

export function SetConfirmDialog(props: SetConfirmProps) {
  return (
    <SetConfirmDialogContent key={`${props.exercise.exerciseId}-${props.currentSet}`} {...props} />
  );
}

function SetConfirmDialogContent({
  exercise,
  spec,
  currentSet,
  totalSets,
  aiCountedReps = 0,
  secondsElapsed,
  onConfirm,
  onClose,
}: SetConfirmProps) {
  const t = useTranslations("live.setConfirm");
  const id = useId();
  const timed = isTimedExercise(exercise, spec);
  const [capturedReps] = useState(aiCountedReps);
  const measured = timed ? secondsElapsed : capturedReps;
  const [quantity, adjustQuantity] = useState<number | null>(
    measured && measured > 0 ? measured : null,
  );
  const [weightKg, setWeightKg] = useState<number | null>(null);
  const needsWeight = exercise.isWeighted || exercise.targetWeightKg > 0;
  const canSave =
    quantity !== null &&
    Number.isInteger(quantity) &&
    quantity > 0 &&
    (weightKg === null ? !needsWeight : weightKg >= 0);
  const ratesEffort = exercise.phase === "main";
  const [fatiguePercent, setFatiguePercent] = useState(0);
  const QuantityIcon = timed ? Clock : Dumbbell;

  return (
    <dialog
      aria-labelledby={`${id}-title`}
      className={styles.dialog}
      closedby="any"
      onClose={(event) => {
        if (event.currentTarget.returnValue !== "saved") onClose();
      }}
      ref={showDialog}
    >
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSave || quantity === null) return;
          event.currentTarget.closest("dialog")?.close("saved");
          onConfirm({
            ...(timed ? { actualSeconds: quantity } : { actualReps: quantity }),
            weightKg: weightKg ?? 0,
            ...(ratesEffort && fatiguePercent > 0 ? { rpe: fatiguePercent / 10 } : {}),
          });
        }}
      >
        <header className={styles.heading}>
          <div>
            <p>
              {totalSets > 0
                ? t("setCounter", { current: currentSet, total: totalSets })
                : t("currentSet", { current: currentSet })}
            </p>
            <h1 id={`${id}-title`}>{exercise.name}</h1>
          </div>
          <button
            aria-label={t("closeDialog")}
            autoFocus
            className={styles.dismiss}
            onClick={dismissDialog}
            type="button"
          >
            <X aria-hidden="true" size={20} />
          </button>
        </header>

        <section className={styles.quantity} data-timed={timed || undefined}>
          <label className={styles.fieldLabel} htmlFor={`${id}-quantity`}>
            <QuantityIcon aria-hidden="true" size={18} />
            {timed ? t("actualSeconds") : t("actualReps")}
          </label>
          {capturedReps > 0 && !timed ? (
            <p className={styles.aiCount}>
              <Sparkles aria-hidden="true" size={14} /> {t("aiCounted", { count: capturedReps })}
            </p>
          ) : null}
          <Stepper
            id={`${id}-quantity`}
            value={quantity}
            unit={timed ? "seconds" : "reps"}
            step={timed ? 5 : 1}
            min={1}
            onChange={adjustQuantity}
          />
          <div className={styles.shortcuts}>
            {(timed ? [-10, -5, 5, 10] : [-5, -1, 1, 5]).map((delta) => (
              <button
                key={delta}
                disabled={delta < 0 && (quantity === null || quantity <= 1)}
                onClick={() => adjustQuantity(Math.max(1, (quantity ?? 0) + delta))}
                type="button"
              >
                {delta > 0 ? "+" : ""}
                {delta}
                {timed ? "s" : ""}
              </button>
            ))}
          </div>
        </section>

        {!timed || needsWeight ? (
          <div className={styles.weight}>
            <label htmlFor={`${id}-weight`}>
              {needsWeight ? t("weightRequired") : t("weightLabel")}
            </label>
            <Stepper
              id={`${id}-weight`}
              value={weightKg}
              unit="weight"
              step={0.5}
              min={0}
              onChange={setWeightKg}
            />
          </div>
        ) : null}

        {ratesEffort ? (
          <section className={styles.effort}>
            <div className={styles.effortHeading}>
              <label htmlFor={`${id}-effort`}>{t("rpeLabel")}</label>
              <output htmlFor={`${id}-effort`}>
                {fatiguePercent > 0 ? (
                  <>
                    {fatiguePercent}% · {getFatigueLevel(fatiguePercent).label}
                  </>
                ) : (
                  t("unrated")
                )}
              </output>
            </div>
            <input
              className={styles.range}
              id={`${id}-effort`}
              min={0}
              max={100}
              step={5}
              type="range"
              value={fatiguePercent}
              style={{ "--fill": `${fatiguePercent}%` } as CSSProperties}
              aria-valuetext={fatiguePercent === 0 ? t("unrated") : undefined}
              onChange={(event) => {
                const value = event.currentTarget.valueAsNumber;
                setFatiguePercent(value === 5 ? (fatiguePercent === 0 ? 10 : 0) : value);
              }}
            />
            <div className={styles.shortcuts}>
              {effortPresets.map((preset) => (
                <button
                  aria-pressed={fatiguePercent === preset.value}
                  key={preset.value}
                  onClick={() =>
                    setFatiguePercent(fatiguePercent === preset.value ? 0 : preset.value)
                  }
                  type="button"
                >
                  {preset.label} <small>{preset.value}%</small>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <footer className={styles.actions}>
          <Button
            className={styles.retry}
            onClick={dismissDialog}
            type="button"
            variant="secondary"
          >
            {t("retrySet")}
          </Button>
          <Button type="submit" disabled={!canSave}>
            <Check aria-hidden="true" size={18} />
            {t("confirmSave")}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
