"use client";

import { Check, Clock, Dumbbell, Minus, Plus, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { CSSProperties } from "react";

import { getFatigueLevel } from "@/features/workout/domain/pose-metrics";
import type { LiveExercise } from "@/features/workout/model/live-session.types";
import { Button } from "@/shared/ui/button";

import styles from "./set-confirm-dialog.module.css";

export interface SetConfirmData {
  actualReps: number;
  actualSeconds: number;
  weightKg: number;
  rpe?: number;
}

interface SetConfirmProps {
  exercise: LiveExercise;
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

export function initialFatiguePercent(targetRpe: number): number {
  if (!(targetRpe > 0)) return 70;
  return Math.min(100, Math.max(10, Math.round((targetRpe * 10) / 5) * 5));
}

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
  value: number;
  unit: string;
  step: number;
  min: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className={styles.stepper}>
      <button
        aria-label={`Decrease ${unit}`}
        onClick={() => onChange(Math.max(min, value - step))}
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
        value={value}
        onChange={(event) => {
          const number = Number(event.currentTarget.value);
          onChange(step < 1 ? number : Math.trunc(number));
        }}
      />
      <button aria-label={`Increase ${unit}`} onClick={() => onChange(value + step)} type="button">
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
  currentSet,
  totalSets,
  aiCountedReps = 0,
  secondsElapsed,
  onConfirm,
  onClose,
}: SetConfirmProps) {
  const t = useTranslations("live.setConfirm");
  const id = useId();
  const timed = exercise.durationSeconds > 0;
  const [capturedReps] = useState(aiCountedReps);
  const [reps, setReps] = useState(capturedReps > 0 ? capturedReps : exercise.targetReps || 10);
  const [seconds, setSeconds] = useState(secondsElapsed ?? exercise.durationSeconds);
  const [weightKg, setWeightKg] = useState(exercise.targetWeightKg || 0);
  const ratesEffort = exercise.phase === "main";
  const [fatiguePercent, setFatiguePercent] = useState(() =>
    initialFatiguePercent(exercise.targetRpe),
  );
  const { label } = getFatigueLevel(fatiguePercent);
  const adjustQuantity = timed ? setSeconds : setReps;
  const quantity = timed ? seconds : reps;
  const quantityMin = timed ? 0 : 1;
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
          event.currentTarget.closest("dialog")?.close("saved");
          onConfirm({
            actualReps: Math.max(1, reps),
            actualSeconds: Math.max(1, seconds),
            weightKg: Math.max(0, weightKg),
            ...(ratesEffort ? { rpe: fatiguePercent / 10 } : {}),
          });
        }}
      >
        <header className={styles.heading}>
          <div>
            <p>
              {t("setCounter", { current: currentSet, total: totalSets })}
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
            {timed ? "Actual Duration (seconds)" : "Actual Completed Reps"}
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
            min={quantityMin}
            onChange={adjustQuantity}
          />
          <div className={styles.shortcuts}>
            {(timed ? [-10, -5, 5, 10] : [-5, -1, 1, 5]).map((delta) => (
              <button
                key={delta}
                onClick={() => adjustQuantity(Math.max(quantityMin, quantity + delta))}
                type="button"
              >
                {delta > 0 ? "+" : ""}
                {delta}
                {timed ? "s" : ""}
              </button>
            ))}
          </div>
        </section>

        {!timed ? (
          <div className={styles.weight}>
            <label htmlFor={`${id}-weight`}>{t("weightLabel")}</label>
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
                {fatiguePercent}% · {label}
              </output>
            </div>
            <input
              className={styles.range}
              id={`${id}-effort`}
              min={10}
              max={100}
              step={5}
              type="range"
              value={fatiguePercent}
              style={{ "--fill": `${((fatiguePercent - 10) / 90) * 100}%` } as CSSProperties}
              onChange={(event) => setFatiguePercent(Number(event.currentTarget.value))}
            />
            <div className={styles.shortcuts}>
              {effortPresets.map((preset) => (
                <button
                  aria-pressed={fatiguePercent === preset.value}
                  key={preset.value}
                  onClick={() => setFatiguePercent(preset.value)}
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
          <Button type="submit">
            <Check aria-hidden="true" size={18} />
            {t("confirmSave")}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
