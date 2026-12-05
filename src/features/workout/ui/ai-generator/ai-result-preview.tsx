"use client";

import { Check, ShieldAlert } from "lucide-react";

import type { AdhocAiRecommendationOutput } from "@/features/workout/server/workout-actions";
import { muscleGroupCodeLabel } from "@/shared/exercise/taxonomy";
import { cn } from "@/shared/lib/cn";

export interface EditableAiExercise {
  exerciseId: string;
  exerciseName: string;
  phase?: "warmup" | "main" | "cooldown";
  targetSets: number;
  targetReps: number;
  targetWeight?: number;
  durationSeconds?: number;
  restSetSec: number;
  notes?: string;
  targetRpe?: number;
}

interface AiResultPreviewProps {
  result: AdhocAiRecommendationOutput;
  exercises: EditableAiExercise[];
  durationMinutes: number;
  selectedIndices: number[];
  onToggleExercise: (index: number) => void;
  onToggleAll: () => void;
  onUpdateExercise: (index: number, patch: Partial<EditableAiExercise>) => void;
}

const exerciseIdPattern = /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/iu;

function coachStrategy(reasoning: string) {
  const [summary, details] = reasoning.split(
    new RegExp(`\\s*Injury caution:\\s*(?=${exerciseIdPattern.source})`, "iu"),
    2,
  );
  const removeIds = (text: string) =>
    text.replace(new RegExp(`${exerciseIdPattern.source}\\s*:?\\s*`, "giu"), "").trim();
  const cautions = (details ?? "")
    .split(new RegExp(`\\s*;\\s*(?=${exerciseIdPattern.source})`, "iu"))
    .map((entry) => {
      const readable = removeIds(entry);
      const cap = /^max RPE ([\d.]+) \(([^:]+): caution, keep RPE <= ([\d.]+)\)[.;]?$/iu.exec(
        readable,
      );
      if (!cap || cap[1] !== cap[3]) return readable;
      const area = cap[2].toLowerCase();
      return `${area.charAt(0).toUpperCase()}${area.slice(1)} · Max RPE ${cap[1]}`;
    })
    .filter(Boolean);
  return { summary: removeIds(summary), cautions: [...new Set(cautions)] };
}

export function AiResultPreview({
  result,
  exercises,
  durationMinutes,
  selectedIndices,
  onToggleExercise,
  onToggleAll,
  onUpdateExercise,
}: AiResultPreviewProps) {
  const allSelected = selectedIndices.length === exercises.length;
  const { summary, cautions } = coachStrategy(result.reasoning);
  const muscles = [...new Set(result.muscleGroups?.map(muscleGroupCodeLabel))];

  return (
    <div className="space-y-3">
      <section className="space-y-3 rounded-[var(--radius-surface)] border border-[var(--color-action)]/20 bg-[var(--color-action-soft)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[var(--color-action-ink)]">Coach Strategy</h3>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[var(--color-action-ink)]">
            {result.estimatedRpe ? (
              <span className="rounded-full bg-[var(--color-surface)] px-2.5 py-1">
                RPE ~{result.estimatedRpe}
              </span>
            ) : null}
            <span className="rounded-full bg-[var(--color-surface)] px-2.5 py-1">
              ~{durationMinutes} min
            </span>
          </div>
        </div>
        {summary ? (
          <p className="wrap-break-word text-sm leading-relaxed text-[var(--color-action-ink)]">
            {summary}
          </p>
        ) : null}
        {muscles.length > 0 && (
          <ul aria-label="Target muscles" className="flex flex-wrap gap-1.5">
            {muscles.map((muscle) => (
              <li
                className="rounded-full border border-[var(--color-action)]/25 px-2.5 py-1 text-xs font-medium text-[var(--color-action-ink)]"
                key={muscle}
              >
                {muscle}
              </li>
            ))}
          </ul>
        )}
        {cautions.length > 0 && (
          <div className="flex gap-2.5 rounded-[var(--radius-input)] border border-[var(--ref-warning-text)]/25 bg-[var(--color-surface)] px-3 py-2.5 text-[var(--ref-warning-text)]">
            <ShieldAlert aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
            <div className="min-w-0 text-xs leading-relaxed">
              <h4 className="font-bold">Injury caution</h4>
              <ul className="wrap-break-word">
                {cautions.map((caution) => (
                  <li key={caution}>{caution}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[var(--color-text-muted)]">
            Exercises ({selectedIndices.length}/{exercises.length} selected)
          </h3>
          <button
            className="text-xs! font-semibold! text-[var(--color-action)] hover:underline cursor-pointer"
            onClick={onToggleAll}
            type="button"
          >
            {allSelected ? "Deselect all" : "Select all"}
          </button>
        </div>

        <div className="space-y-1.5">
          {exercises.map((ex, idx) => {
            const isSelected = selectedIndices.includes(idx);
            return (
              <div
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border p-2.5 transition-colors",
                  isSelected
                    ? "border-[var(--color-action)]/40 bg-[var(--color-surface)]"
                    : "border-[var(--color-action)]/20 bg-[var(--color-surface)]",
                )}
                key={`${ex.exerciseId}-${idx}`}
              >
                <button
                  aria-label={`Toggle ${ex.exerciseName}`}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-input)] border! transition-colors cursor-pointer",
                    isSelected
                      ? "border-[var(--color-action)]! bg-[var(--color-action)] text-white"
                      : "border-[var(--color-action)]/45! bg-[var(--color-surface)]",
                  )}
                  onClick={() => onToggleExercise(idx)}
                  type="button"
                >
                  {isSelected && <Check size={11} strokeWidth={3} aria-hidden="true" />}
                </button>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <strong className="wrap-break-word text-sm font-semibold text-[var(--color-text)]">
                      {ex.exerciseName}
                    </strong>
                    {ex.phase && ex.phase !== "main" && (
                      <span className="shrink-0 rounded-md bg-[var(--color-action-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--color-text-muted)]">
                        {ex.phase === "warmup" ? "Warm-up" : "Cool-down"}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                    <label className="inline-flex items-center gap-1">
                      <span>Sets</span>
                      <input
                        aria-label={`${ex.exerciseName} sets`}
                        className="w-11 rounded-md border border-[var(--color-border)] bg-[var(--color-action-soft)] px-1.5 py-0.5 text-center text-xs font-semibold text-[var(--color-text)] outline-none! focus:border-[var(--color-action)]"
                        max={20}
                        min={1}
                        onChange={(e) =>
                          onUpdateExercise(idx, {
                            targetSets: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        type="number"
                        value={ex.targetSets}
                      />
                    </label>

                    {(ex.durationSeconds ?? 0) > 0 ? (
                      <label className="inline-flex items-center gap-1">
                        <span>Duration</span>
                        <input
                          aria-label={`${ex.exerciseName} duration seconds`}
                          className="w-14 rounded-md border border-[var(--color-border)] bg-[var(--color-action-soft)] px-1.5 py-0.5 text-center text-xs font-semibold text-[var(--color-text)] outline-none! focus:border-[var(--color-action)]"
                          max={600}
                          min={5}
                          onChange={(e) =>
                            onUpdateExercise(idx, {
                              durationSeconds: Math.max(5, Number(e.target.value) || 30),
                            })
                          }
                          step={5}
                          type="number"
                          value={ex.durationSeconds}
                        />
                        <span>s</span>
                      </label>
                    ) : (
                      <label className="inline-flex items-center gap-1">
                        <span>Reps</span>
                        <input
                          aria-label={`${ex.exerciseName} reps`}
                          className="w-12 rounded-md border border-[var(--color-border)] bg-[var(--color-action-soft)] px-1.5 py-0.5 text-center text-xs font-semibold text-[var(--color-text)] outline-none! focus:border-[var(--color-action)]"
                          max={100}
                          min={1}
                          onChange={(e) =>
                            onUpdateExercise(idx, {
                              targetReps: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          type="number"
                          value={ex.targetReps}
                        />
                      </label>
                    )}

                    <label className="inline-flex items-center gap-1">
                      <span>Rest</span>
                      <input
                        aria-label={`${ex.exerciseName} rest seconds`}
                        className="w-14 rounded-md border border-[var(--color-border)] bg-[var(--color-action-soft)] px-1.5 py-0.5 text-center text-xs font-semibold text-[var(--color-text)] outline-none! focus:border-[var(--color-action)]"
                        max={300}
                        min={10}
                        onChange={(e) =>
                          onUpdateExercise(idx, {
                            restSetSec: Math.max(10, Number(e.target.value) || 30),
                          })
                        }
                        step={5}
                        type="number"
                        value={ex.restSetSec}
                      />
                      <span>s</span>
                    </label>
                  </div>

                  {ex.notes && (
                    <p className="text-xs leading-snug text-[var(--color-text-muted)]">
                      {ex.notes}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
