"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Check, Scale, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import {
  onboardingDefaults,
  onboardingDraftSchema,
  onboardingSchema,
} from "@/features/onboarding/domain/onboarding-schema";
import type {
  OnboardingFormValues,
  OnboardingValues,
} from "@/features/onboarding/domain/onboarding-schema";
import { calculateWeeklyScheduleStats } from "@/features/onboarding/domain/workout-times-normalizer";
import { saveOnboardingStepAction } from "@/features/onboarding/server/onboarding-actions";
import { WorkoutSchedulePicker } from "@/features/onboarding/ui/components/workout-schedule-picker";
import { InjuryFields } from "@/features/profile/components/injury-fields";
import { calculateBMI } from "@/features/profile/model/profile.mapper";
import { generationStore } from "@/features/roadmap/model/generation-store";
import { startRoadmapGenerationAction } from "@/features/roadmap/server/coaching-actions";
import {
  equipmentLabel,
  EQUIPMENT_OPTIONS,
  MUSCLE_GROUP_OPTIONS,
} from "@/shared/exercise/taxonomy";
import { browserTimeZone } from "@/shared/lib/browser-timezone";
import { Button } from "@/shared/ui/button";
import { toast } from "@/shared/ui/toast";

// v5: drafts belong to one account and only fill what the server does not hold.
const draftKey = (userId: string) => `fitai-onboarding-draft-v5:${userId}`;

function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null || value === "") {
    return true;
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  return typeof value === "object" && Object.keys(value as object).length === 0;
}

/** Server values first; this browser's draft only fills fields the server lacks. */
function withDraft(serverValues: OnboardingFormValues, userId: string): OnboardingFormValues {
  if (typeof window === "undefined" || !userId) {
    return serverValues;
  }
  try {
    const stored = localStorage.getItem(draftKey(userId));
    const parsed = stored ? onboardingDraftSchema.safeParse(JSON.parse(stored)) : null;
    if (!parsed?.success) {
      return serverValues;
    }
    const merged: Record<string, unknown> = { ...serverValues };
    for (const [key, value] of Object.entries(parsed.data)) {
      if (isEmpty(merged[key]) && !isEmpty(value)) {
        merged[key] = value;
      }
    }
    return merged as OnboardingFormValues;
  } catch {
    return serverValues;
  }
}

function saveDraft(userId: string, data: Partial<OnboardingValues>) {
  if (typeof window === "undefined" || !userId) {
    return;
  }
  try {
    localStorage.setItem(draftKey(userId), JSON.stringify(data));
  } catch {
    // Ignore quota or disabled storage
  }
}

function clearDraft(userId: string) {
  try {
    localStorage.removeItem(draftKey(userId));
  } catch {
    // Ignore disabled storage
  }
}

/** An empty number box means "not entered", not NaN. */
function emptyAsUnset(value: unknown): number | undefined {
  return value === "" || value === null || value === undefined ? undefined : Number(value);
}

/** Steps with the fields they save and the missing-field codes they fill. */
export const ONBOARDING_STEPS = [
  { id: "goals", title: "Choose your primary goals", fields: ["goals"], covers: ["goal"] },
  {
    id: "training",
    title: "Your weight & experience",
    fields: ["weightKg", "experienceLevel"],
    covers: ["weight", "experience_level"],
  },
  {
    id: "body",
    title: "Body details for your menu",
    fields: ["heightCm", "dateOfBirth", "gender", "targetWeightKg", "bodyFatPercent"],
    covers: ["height", "date_of_birth", "gender"],
  },
  {
    id: "week",
    title: "Shape your week",
    fields: ["preferredWorkoutTimes"],
    covers: ["workout_times"],
  },
  {
    id: "setup",
    title: "Choose your training setup",
    fields: ["equipment", "muscleFocus"],
    covers: ["equipment"],
  },
  {
    id: "safety",
    title: "Add safety constraints",
    fields: ["injuryStatus", "injuryRegion"],
    covers: [],
  },
  { id: "coach", title: "Review & choose coach style", fields: ["coachStyle"], covers: [] },
] as const;

type StepID = (typeof ONBOARDING_STEPS)[number]["id"];

/** The steps to walk: all of them, or (resuming) only those filling a missing field. */
export function stepsToShow(resume: boolean, missing: readonly string[]) {
  if (!resume) {
    return [...ONBOARDING_STEPS];
  }
  return ONBOARDING_STEPS.filter((s) => s.covers.some((code) => missing.includes(code)));
}

const goalOptions = [
  [
    "build-muscle",
    "Build Muscle",
    "Focus on hypertrophy, muscle growth, and progressive overload.",
  ],
  ["fat-loss", "Lose Fat", "Focus on calorie burn, metabolic density, and lean body composition."],
  [
    "strength",
    "Strength",
    "Focus on maximal power output, neuromuscular adaptation, and heavier compound lifts.",
  ],
  [
    "endurance",
    "Endurance",
    "Focus on stamina, cardiovascular longevity, and high-density work capacity.",
  ],
] as const;

const GOAL_LABELS: Record<string, string> = Object.fromEntries(
  goalOptions.map(([v, label]) => [v, label]),
);

function ChoiceButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className="choice-button"
      data-active={active || undefined}
      onClick={onClick}
      type="button"
    >
      {children}
      {active ? <Check aria-hidden="true" size={18} /> : null}
    </button>
  );
}

export interface OnboardingFlowProps {
  /** The profile as stored, mapped to the form. */
  initialValues?: OnboardingFormValues;
  /** Field codes still missing (missing_for_plan + missing_for_menu). */
  missing?: string[];
  /** Resuming from "Complete profile": only the steps still needed. */
  resume?: boolean;
  /** Where to go once finished. */
  returnTo?: string;
  userId?: string;
}

export function OnboardingFlow({
  initialValues = onboardingDefaults,
  missing = [],
  resume = false,
  returnTo = "/home",
  userId = "",
}: OnboardingFlowProps) {
  const router = useRouter();
  const visibleSteps = useMemo(() => stepsToShow(resume, missing), [resume, missing]);
  const [position, setPosition] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [left, setLeft] = useState(false);
  const steps = visibleSteps.length > 0 ? visibleSteps : [...ONBOARDING_STEPS];
  const current = steps[Math.min(position, steps.length - 1)];
  const isLast = position >= steps.length - 1;
  const stepID: StepID = current.id;

  const {
    formState: { errors },
    getValues,
    register,
    setValue,
    trigger,
    watch,
  } = useForm<OnboardingValues>({
    defaultValues: withDraft(initialValues, userId),
    mode: "onChange",
    resolver: zodResolver(onboardingSchema),
  });

  // Watch chỉ đúng các field cần thiết — tránh re-render toàn bộ component
  const [
    goals,
    heightCm,
    weightKg,
    targetWeightKg,
    bodyFatPercent,
    gender,
    experienceLevel,
    preferredWorkoutTimes,
    equipment,
    muscleFocus,
    injuryStatus,
    injuryRegion,
    injuryMuscle,
    injurySide,
    injurySeverity,
    injuryNotes,
    coachStyle,
    dateOfBirth,
  ] = watch([
    "goals",
    "heightCm",
    "weightKg",
    "targetWeightKg",
    "bodyFatPercent",
    "gender",
    "experienceLevel",
    "preferredWorkoutTimes",
    "equipment",
    "muscleFocus",
    "injuryStatus",
    "injuryRegion",
    "injuryMuscle",
    "injurySide",
    "injurySeverity",
    "injuryNotes",
    "coachStyle",
    "dateOfBirth",
  ]);

  // Instant calculated BMI preview
  const bmiInfo = useMemo(() => {
    if (weightKg && heightCm) {
      return calculateBMI(Number(weightKg), Number(heightCm));
    }
    return null;
  }, [weightKg, heightCm]);

  const toggleGoal = (goalVal: OnboardingValues["goals"][number]) => {
    const currentGoals = getValues("goals") || [];
    const next = currentGoals.includes(goalVal)
      ? currentGoals.filter((g) => g !== goalVal)
      : [...currentGoals, goalVal];
    setValue("goals", next, { shouldDirty: true, shouldValidate: true });
    saveDraft(userId, { ...getValues(), goals: next });
  };

  function toggleList(field: "equipment" | "muscleFocus", item: number) {
    const currentItems: number[] = getValues(field) || [];
    const next = currentItems.includes(item)
      ? currentItems.filter((value) => value !== item)
      : [...currentItems, item];
    setValue(field, next as never, { shouldDirty: true, shouldValidate: true });
    saveDraft(userId, { ...getValues(), [field]: next });
  }

  const goBack = useCallback(() => setPosition((p) => Math.max(0, p - 1)), []);

  /** Saves `fields` (finishing onboarding when asked); false when the save failed. */
  async function save(fields: readonly string[], finish: boolean) {
    const result = await saveOnboardingStepAction(getValues(), fields, {
      finish,
      timeZone: browserTimeZone(),
    });
    if (!result.ok) {
      toast.error("We couldn't save your answers. Check your connection and try again.");
      return null;
    }
    return result;
  }

  /** Leaves onboarding: a profile ready for a plan starts one in the background. */
  async function finish(fields: readonly string[]) {
    const result = await save(fields, true);
    if (!result) {
      return;
    }
    clearDraft(userId);
    if (result.missingFields.length === 0) {
      // Already running or already planned is fine; the home card shows its state.
      const started = await startRoadmapGenerationAction();
      if (started.ok) {
        generationStore.set(started.generation);
      }
    }
    // Next keeps this instance for back navigation; never show its stale steps again.
    setLeft(true);
    router.push(returnTo, { transitionTypes: ["nav-forward"] });
    // The destination may be cached from before onboarding: read it again.
    router.refresh();
  }

  async function advance(fields: readonly string[]) {
    setIsSubmitting(true);
    try {
      if (isLast) {
        await finish(fields);
        return;
      }
      if (fields.length > 0 && !(await save(fields, false))) {
        return;
      }
      setPosition((p) => p + 1);
      window.scrollTo({ behavior: "smooth", top: 0 });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function continueFlow() {
    if (!(await trigger(current.fields as never))) {
      return;
    }
    await advance(current.fields);
  }

  async function finishLater() {
    setIsSubmitting(true);
    try {
      // Keep what this step holds when it is valid; leaving is never blocked.
      const valid = await trigger(current.fields as never);
      await finish(valid ? current.fields : []);
    } finally {
      setIsSubmitting(false);
    }
  }

  const errorMessage = Object.values(errors)[0]?.message;

  if (left) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading your answers"
        className="skeleton-box h-72 w-full rounded-[14px] bg-[var(--color-surface-subtle)]"
      />
    );
  }

  return (
    <div className="onboarding-flow" onInput={() => saveDraft(userId, getValues())}>
      <header className="onboarding-progress">
        <div className="onboarding-progress__meta">
          <span>
            Step {position + 1} of {steps.length}
          </span>
          <strong>{current.title}</strong>
          <button
            className="text-action"
            disabled={isSubmitting}
            onClick={finishLater}
            type="button"
          >
            Finish later
          </button>
        </div>
        <div
          aria-label={`${position + 1} of ${steps.length} steps complete`}
          className="onboarding-progress__rail"
        >
          <span style={{ transform: `scaleX(${(position + 1) / steps.length})` }} />
        </div>
      </header>

      <div className="onboarding-stage">
        {/* STEP 1: GOALS (Multi-select) */}
        {stepID === "goals" ? (
          <section aria-labelledby="goal-heading">
            <h1 id="goal-heading">What are your primary goals?</h1>
            <p>
              Select one or more goals. Your AI coach will optimize training volume accordingly.
            </p>
            <div className="choice-grid">
              {goalOptions.map(([value, label, description]) => {
                const isSelected = (goals || []).includes(value);
                return (
                  <ChoiceButton active={isSelected} key={value} onClick={() => toggleGoal(value)}>
                    <span>
                      <strong>{label}</strong>
                      <small>{description}</small>
                    </span>
                  </ChoiceButton>
                );
              })}
            </div>
            {errors.goals ? (
              <p className="mt-3 text-xs font-semibold text-[var(--color-effort)]" role="alert">
                {errors.goals.message}
              </p>
            ) : null}
          </section>
        ) : null}

        {/* STEP 2: BASELINE & TARGETS (DOB, BodyFat, Instant BMI) */}
        {stepID === "training" || stepID === "body" ? (
          <section aria-labelledby="baseline-heading">
            <h1 id="baseline-heading">
              {stepID === "training"
                ? "Your current weight and experience."
                : "A few details for your daily menu."}
            </h1>
            <p>
              {stepID === "training"
                ? "Your coach uses these to choose safe starting loads."
                : "Calories are computed from these. Leave anything blank to add it later."}
            </p>

            <div className="field-grid">
              {stepID === "body" ? (
                <>
                  {/* Height */}
                  <label className="form-field">
                    <span>Height</span>
                    <span className="input-with-unit">
                      <input
                        inputMode="numeric"
                        type="number"
                        onInvalid={(e) => e.preventDefault()}
                        placeholder="e.g. 170"
                        {...register("heightCm", { setValueAs: emptyAsUnset })}
                      />
                      <span>cm</span>
                    </span>
                    {errors.heightCm ? <small role="alert">{errors.heightCm.message}</small> : null}
                  </label>
                </>
              ) : null}

              {stepID === "training" ? (
                /* Current Weight */
                <label className="form-field">
                  <span>Current Weight</span>
                  <span className="input-with-unit">
                    <input
                      inputMode="decimal"
                      step="0.1"
                      type="number"
                      onInvalid={(e) => e.preventDefault()}
                      placeholder="e.g. 65"
                      {...register("weightKg", { setValueAs: emptyAsUnset })}
                    />
                    <span>kg</span>
                  </span>
                  {errors.weightKg ? <small role="alert">{errors.weightKg.message}</small> : null}
                </label>
              ) : null}

              {stepID === "body" ? (
                <>
                  {/* Target Weight */}
                  <label className="form-field">
                    <span>Target Weight</span>
                    <span className="input-with-unit">
                      <input
                        inputMode="decimal"
                        step="0.1"
                        type="number"
                        onInvalid={(e) => e.preventDefault()}
                        placeholder="e.g. 62"
                        {...register("targetWeightKg", { setValueAs: emptyAsUnset })}
                      />
                      <span>kg</span>
                    </span>
                    {errors.targetWeightKg ? (
                      <small role="alert">{errors.targetWeightKg.message}</small>
                    ) : null}
                  </label>

                  {/* Body Fat (%) */}
                  <label className="form-field">
                    <span>Body Fat (%)</span>
                    <span className="input-with-unit">
                      <input
                        inputMode="decimal"
                        step="0.1"
                        type="number"
                        placeholder="e.g. 18.5"
                        onInvalid={(e) => e.preventDefault()}
                        {...register("bodyFatPercent", { setValueAs: emptyAsUnset })}
                      />
                      <span>%</span>
                    </span>
                    {errors.bodyFatPercent ? (
                      <small role="alert">{errors.bodyFatPercent.message}</small>
                    ) : null}
                  </label>

                  {/* Date of Birth */}
                  <label className="form-field sm:col-span-2">
                    <span>Date of Birth (Ages 14-90)</span>
                    <input
                      type="date"
                      className="w-full h-11 px-3.5 text-sm rounded-xl border border-neutral-200 bg-white"
                      onInvalid={(e) => e.preventDefault()}
                      {...register("dateOfBirth")}
                    />
                    {errors.dateOfBirth ? (
                      <small role="alert">{errors.dateOfBirth.message}</small>
                    ) : null}
                  </label>
                </>
              ) : null}
            </div>

            {/* Live BMI Calculation Badge */}
            {stepID === "body" && bmiInfo && (
              <div className="mt-4 p-4 rounded-[var(--radius-card)] bg-[var(--color-action-soft)] border border-[color-mix(in_srgb,var(--color-action)_20%,transparent)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4 text-[var(--color-action)]" />
                  <span className="text-xs font-semibold text-[var(--color-text-muted)]">
                    Calculated Body Mass Index (BMI)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold font-mono text-[var(--color-action)]">
                    {bmiInfo.bmi}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-surface)] border border-[color-mix(in_srgb,var(--color-action)_30%,transparent)] text-[var(--color-action)]">
                    {bmiInfo.category}
                  </span>
                </div>
              </div>
            )}

            {/* Experience Level */}
            {stepID === "training" ? (
              <fieldset className="form-fieldset mt-4">
                <legend>Experience Level</legend>
                <div className="segmented-options">
                  {[
                    ["beginner", "Beginner"],
                    ["intermediate", "Intermediate"],
                    ["advanced", "Advanced"],
                  ].map(([value, label]) => (
                    <ChoiceButton
                      active={experienceLevel === value}
                      key={value}
                      onClick={() =>
                        setValue("experienceLevel", value as OnboardingValues["experienceLevel"], {
                          shouldValidate: true,
                        })
                      }
                    >
                      <span>{label}</span>
                    </ChoiceButton>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {/* Gender */}
            {stepID === "body" ? (
              <fieldset className="form-fieldset mt-4">
                <legend>Gender</legend>
                <div className="segmented-options">
                  {[
                    ["female", "Female"],
                    ["male", "Male"],
                  ].map(([value, label]) => (
                    <ChoiceButton
                      active={gender === value}
                      key={value}
                      onClick={() =>
                        setValue("gender", value as OnboardingValues["gender"], {
                          shouldValidate: true,
                        })
                      }
                    >
                      <span>{label}</span>
                    </ChoiceButton>
                  ))}
                </div>
                {errors.gender ? (
                  <small
                    className="mt-2 block text-[0.78rem] text-[var(--color-danger)]"
                    role="alert"
                  >
                    {errors.gender.message}
                  </small>
                ) : null}
              </fieldset>
            ) : null}
          </section>
        ) : null}

        {/* STEP 3: SHAPE YOUR WEEK (Workout Schedule Picker with Clean iOS Style) */}
        {stepID === "week" ? (
          <section aria-labelledby="week-heading" className="space-y-4">
            <div>
              <h1 id="week-heading">Shape your weekly schedule.</h1>
              <p>Select your workout hours. Unselected days remain rest days.</p>
            </div>

            <WorkoutSchedulePicker
              value={preferredWorkoutTimes}
              onChange={(map) =>
                setValue("preferredWorkoutTimes", map as Record<string, string[]>, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              error={errors.preferredWorkoutTimes?.message}
            />
          </section>
        ) : null}

        {/* STEP 4: TRAINING SETUP (Equipment & Muscle Focus) */}
        {stepID === "setup" ? (
          <section aria-labelledby="setup-heading">
            <h1 id="setup-heading">Build around what you have.</h1>
            <p>The plan will only prescribe exercises matching your equipment setup.</p>

            <fieldset className="form-fieldset">
              <legend>Available equipment</legend>
              <div className="chip-options">
                {EQUIPMENT_OPTIONS.map((eq) => (
                  <ChoiceButton
                    active={(equipment || []).includes(eq.value)}
                    key={eq.value}
                    onClick={() => toggleList("equipment", eq.value)}
                  >
                    <span>{eq.label}</span>
                  </ChoiceButton>
                ))}
              </div>
              {errors.equipment ? (
                <p className="mt-2 text-xs font-semibold text-[var(--color-danger)]" role="alert">
                  {errors.equipment.message}
                </p>
              ) : null}
            </fieldset>

            <fieldset className="form-fieldset mt-6">
              <legend>Focus areas (Optional)</legend>
              <div className="chip-options">
                {MUSCLE_GROUP_OPTIONS.map((m) => (
                  <ChoiceButton
                    active={(muscleFocus || []).includes(m.value)}
                    key={m.value}
                    onClick={() => toggleList("muscleFocus", m.value)}
                  >
                    <span>{m.label}</span>
                  </ChoiceButton>
                ))}
              </div>
            </fieldset>
          </section>
        ) : null}

        {/* STEP 5: SAFETY CONSTRAINTS */}
        {stepID === "safety" ? (
          <section aria-labelledby="safety-heading">
            <span aria-hidden="true" className="safety-symbol">
              <ShieldAlert size={25} />
            </span>
            <h1 id="safety-heading">Is anything limiting movement now?</h1>
            <p>FITAI adjusts exercise choices. It does not diagnose or replace medical advice.</p>
            <div className="choice-grid">
              {[
                ["none", "No current limitation", "Continue with planned starting range."],
                [
                  "active",
                  "Report pain or injury",
                  "Pick the painful area so AI Coach adjusts prescribed exercises.",
                ],
              ].map(([value, label, description]) => (
                <ChoiceButton
                  active={injuryStatus === value}
                  key={value}
                  onClick={() =>
                    setValue("injuryStatus", value as OnboardingValues["injuryStatus"], {
                      shouldValidate: true,
                    })
                  }
                >
                  <span>
                    <strong>{label}</strong>
                    <small>{description}</small>
                  </span>
                </ChoiceButton>
              ))}
            </div>

            {injuryStatus !== "none" && (
              <div className="mt-4 p-4 rounded-[var(--radius-card)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[var(--color-danger-soft)] space-y-3 text-left">
                <InjuryFields
                  value={{
                    region: injuryRegion,
                    muscle: injuryMuscle,
                    side: injurySide,
                    severity: injurySeverity,
                    notes: injuryNotes || "",
                  }}
                  onChange={(next) => {
                    setValue("injuryRegion", next.region, { shouldValidate: true });
                    setValue("injuryMuscle", next.muscle);
                    setValue("injurySide", next.side);
                    setValue("injurySeverity", next.severity);
                  }}
                  regionError={errors.injuryRegion?.message}
                />
                <label className="block text-xs font-semibold text-[var(--color-danger)]">
                  Notes for AI Coach
                </label>
                <input
                  value={injuryNotes || ""}
                  onChange={(e) => setValue("injuryNotes", e.target.value)}
                  placeholder="e.g. Avoid heavy overhead presses..."
                  className="w-full h-10 px-3 text-xs rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] outline-none focus:border-[var(--color-action)]"
                />
              </div>
            )}
          </section>
        ) : null}

        {/* STEP 6: COACH STYLE & REVIEW SUMMARY */}
        {stepID === "coach" ? (
          <section aria-labelledby="review-heading">
            <h1 id="review-heading">Choose your AI Coach tone.</h1>
            <p>This changes guidance tone, not the safety rules or training logic.</p>
            <div className="choice-grid">
              {[
                [
                  "motivational",
                  "Motivational",
                  "Encouraging prompts with positive reinforcement.",
                ],
                ["strict", "Strict", "Concise, direct prompts focused on immediate action."],
                ["scientific", "Scientific", "Data-focused explanations with joint mechanics."],
              ].map(([value, label, description]) => (
                <ChoiceButton
                  active={coachStyle === value}
                  key={value}
                  onClick={() =>
                    setValue("coachStyle", value as OnboardingValues["coachStyle"], {
                      shouldValidate: true,
                    })
                  }
                >
                  <span>
                    <strong>{label}</strong>
                    <small>{description}</small>
                  </span>
                </ChoiceButton>
              ))}
            </div>

            <dl className="review-list mt-6">
              <div>
                <dt>Primary Goals</dt>
                <dd>{(goals || []).map((g) => GOAL_LABELS[g] ?? g).join(" & ") || "Not set"}</dd>
              </div>
              <div>
                <dt>Date of Birth</dt>
                <dd>{dateOfBirth || "Not set"}</dd>
              </div>
              <div>
                <dt>Body Fat / Target</dt>
                <dd>
                  {bodyFatPercent ? `${bodyFatPercent}%` : "Not set"} (Target:{" "}
                  {targetWeightKg ? `${targetWeightKg} kg` : "Not set"})
                </dd>
              </div>
              {bmiInfo && (
                <div>
                  <dt>BMI</dt>
                  <dd>
                    {bmiInfo.bmi} ({bmiInfo.category})
                  </dd>
                </div>
              )}
              <div>
                <dt>Experience</dt>
                <dd className="capitalize">{experienceLevel || "Not set"}</dd>
              </div>
              <div>
                <dt>Workout Schedule</dt>
                <dd>
                  {(() => {
                    const stats = calculateWeeklyScheduleStats(
                      preferredWorkoutTimes as Record<string, string[]>,
                    );
                    if (stats.activeDaysCount === 0) {
                      return "No schedule selected";
                    }
                    return `${stats.activeDaysCount} days / week (${stats.totalSlotsCount} sessions) • ~${stats.avgDurationMinutes}m avg`;
                  })()}
                </dd>
              </div>
              <div>
                <dt>Equipment</dt>
                <dd>{(equipment || []).map(equipmentLabel).join(", ") || "Not set"}</dd>
              </div>
            </dl>
          </section>
        ) : null}
      </div>

      {errorMessage ? (
        <p className="onboarding-error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <footer className="onboarding-actions">
        <Button
          aria-label="Go to previous step"
          disabled={position === 0 || isSubmitting}
          onClick={goBack}
          size="icon"
          type="button"
          variant="secondary"
        >
          <ArrowLeft aria-hidden="true" size={19} />
        </Button>
        <Button onClick={continueFlow} disabled={isSubmitting} size="large" type="button">
          {isLast
            ? isSubmitting
              ? "Saving..."
              : "Finish"
            : isSubmitting
              ? "Saving..."
              : "Continue"}
          <ArrowRight aria-hidden="true" size={18} />
        </Button>
      </footer>
    </div>
  );
}
