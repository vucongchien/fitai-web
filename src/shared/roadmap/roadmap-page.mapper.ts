import type {
  Roadmap,
  SessionPlan,
  WeekPlan,
} from "../api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  RoadmapPhase,
  SessionKind,
  SessionPlanSource,
  SessionPlanStatus,
} from "../api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import type { GetInjuryHistoryResponse } from "../api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";
import { dayKeyFromCalendarDate, type DayKey } from "../calendar/day-key";
import { muscleGroupCodeLabel, parseMuscleGroupCode } from "../exercise/taxonomy";
import { describeInjury } from "../profile/injury";
import type {
  ContextItem,
  PrintExerciseItem,
  RoadmapPageData,
  SchedulePageData,
  ScheduleWeek,
  SessionPlanPageData,
  SessionStatus,
  SessionSummary,
  WeekState,
  WeekSummary,
} from "./roadmap-page.types";

export function formatDate(
  dateProto?: { day: number; month: number; year: number },
  locale = "en-US",
): {
  dayStr: string;
  dateStr: string;
} {
  if (!dateProto?.year || !dateProto.month || !dateProto.day) {
    return { dayStr: "", dateStr: "" };
  }
  const date = new Date(dateProto.year, dateProto.month - 1, dateProto.day);
  const dayStr = date.toLocaleDateString(locale, { weekday: "short" });
  const dateStr = date.toLocaleDateString(locale, { month: "short", day: "numeric" });
  return { dayStr, dateStr };
}

export function formatWeekDateRange(
  startDateProto?: {
    day: number;
    month: number;
    year: number;
  },
  locale = "en-US",
): string {
  if (!startDateProto || !startDateProto.year) {
    return "";
  }
  const startFormatted = formatDate(startDateProto, locale);
  const startObj = new Date(startDateProto.year, startDateProto.month - 1, startDateProto.day);
  const endObj = new Date(startObj);
  endObj.setDate(endObj.getDate() + 6);

  const endFormatted = formatDate(
    {
      day: endObj.getDate(),
      month: endObj.getMonth() + 1,
      year: endObj.getFullYear(),
    },
    locale,
  );

  return `${startFormatted.dateStr}–${endFormatted.dateStr}`;
}

export function mapPhaseToLabel(phase: RoadmapPhase): string {
  switch (phase) {
    case RoadmapPhase.ACCUMULATION: {
      return "Accumulation";
    }
    case RoadmapPhase.OVERLOAD: {
      return "Overload";
    }
    case RoadmapPhase.PEAK: {
      return "Peak";
    }
    case RoadmapPhase.DELOAD: {
      return "Recovery";
    }
    default: {
      return "Foundation";
    }
  }
}

export function isAdHocSession(session: Pick<SessionPlan, "source">): boolean {
  return session.source === SessionPlanSource.USER_ADHOC;
}

/** True unless the athlete started the session outside the plan: ad-hoc or a solo match. */
export function isCoachScheduled(session: Pick<SessionPlan, "source">): boolean {
  return !isAdHocSession(session) && session.source !== SessionPlanSource.SOLO_MATCH;
}

function localDayKey(now = new Date()): DayKey {
  return dayKeyFromCalendarDate({
    day: now.getDate(),
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  })!;
}

/** The earliest open coach session dated today or later; a missed day never stays "next". */
export function findNextSessionId(weekPlans: readonly WeekPlan[], todayKey: DayKey): string | null {
  const candidates = weekPlans.flatMap((wp) =>
    (wp.dayPlans ?? []).flatMap((dp) => {
      const key = dayKeyFromCalendarDate(dp.scheduledDate);
      if (!key || key < todayKey) {
        return [];
      }
      return (dp.sessionPlans ?? [])
        .filter(
          (sp) =>
            isCoachScheduled(sp) &&
            sp.status === SessionPlanStatus.PENDING &&
            (sp.targetMuscleGroups?.length ?? 0) > 0,
        )
        .map((sp) => ({ id: sp.sessionPlanId, key }));
    }),
  );
  const earliest = candidates.toSorted((a, b) => a.key.localeCompare(b.key))[0];
  return earliest?.id ?? null;
}

/** The coach's reasoning; an ad-hoc session only carries an internal note there. */
function sessionReasoning(session: Pick<SessionPlan, "source" | "reasoning">): string {
  return isAdHocSession(session) ? "" : session.reasoning?.trim() || "";
}

function isWeekComplete(week: WeekPlan): boolean {
  if (!week.dayPlans || week.dayPlans.length === 0) {
    return false;
  }
  return week.dayPlans.every((dp) =>
    (dp.sessionPlans || []).every(
      (sp) =>
        !isCoachScheduled(sp) ||
        sp.status === SessionPlanStatus.COMPLETED ||
        sp.status === SessionPlanStatus.SKIPPED ||
        sp.status === SessionPlanStatus.ABORTED,
    ),
  );
}

export function mapSessionStatus(status: SessionPlanStatus, isNext: boolean): SessionStatus {
  switch (status) {
    case SessionPlanStatus.COMPLETED: {
      return "complete";
    }
    case SessionPlanStatus.SKIPPED: {
      return "skipped";
    }
    case SessionPlanStatus.ABORTED: {
      // Stopped mid-workout (pain, out of time): it was started, not skipped.
      return "stopped";
    }
    case SessionPlanStatus.PENDING: {
      return isNext ? "next" : "planned";
    }
    default: {
      return "rest";
    }
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Session targets are MuscleGroup short codes (e.g. `CHEST`); other tokens are legacy labels. */
export function formatMuscleLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }
  if (parseMuscleGroupCode(trimmed) !== null) {
    return muscleGroupCodeLabel(trimmed);
  }
  if (trimmed.toLowerCase() === "warmup_cooldown") {
    return "Warm-Up & Cool-Down";
  }
  if (UUID_PATTERN.test(trimmed)) {
    return "Workout Session";
  }
  return trimmed.replaceAll("_", " & ").replace(/([a-z])([A-Z])/g, "$1 $2");
}

function resolveTargetMuscles(rawMuscles: string[] | undefined): string[] {
  if (!rawMuscles || rawMuscles.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const resolved: string[] = [];
  for (const raw of rawMuscles) {
    const label = formatMuscleLabel(raw);
    if (label && !seen.has(label)) {
      seen.add(label);
      resolved.push(label);
    }
  }
  return resolved;
}

function mapPrescriptionExercises(prescription?: SessionPlan["prescription"]): PrintExerciseItem[] {
  if (!prescription) {
    return [];
  }
  const mapGroup = (
    items: NonNullable<SessionPlan["prescription"]>["mainExercises"] | undefined,
    phase: PrintExerciseItem["phase"],
  ): PrintExerciseItem[] =>
    (items || []).map((ex) => ({
      phase,
      name: ex.exerciseName,
      sets: ex.targetSets,
      reps: ex.targetReps,
      durationSeconds: ex.durationSeconds,
      weightKg: ex.targetWeight,
      restSec: ex.restSetSec,
      notes: ex.notes?.trim() || undefined,
    }));

  return [
    ...mapGroup(prescription.warmUps, "warmup"),
    ...mapGroup(prescription.mainExercises, "main"),
    ...mapGroup(prescription.coolDowns, "cooldown"),
  ];
}

export function adaptRoadmapPageData(
  roadmapRes: Roadmap,
  locale = "en-US",
  todayKey: DayKey = localDayKey(),
): RoadmapPageData {
  const weekPlans = roadmapRes.weekPlans || [];

  // Xác định trạng thái của từng tuần và tìm tuần active
  let activeWeekNumber = 1;
  const weeks: WeekSummary[] = weekPlans.map((wp, index) => {
    let state: WeekState = "planned";
    const completed = isWeekComplete(wp);

    if (completed) {
      state = "complete";
    } else if (index === 0 || (index > 0 && isWeekComplete(weekPlans[index - 1]))) {
      state = "active";
      activeWeekNumber = wp.weekNumber;
    }

    return {
      number: wp.weekNumber,
      label: mapPhaseToLabel(wp.phase),
      state,
    };
  });

  // Nếu không tìm được tuần active nào (ví dụ đã hoàn thành hết), tuần cuối cùng sẽ active hoặc complete
  const hasActive = weeks.some((w) => w.state === "active");
  if (!hasActive && weeks.length > 0) {
    const lastWeek = weeks.at(-1);
    if (lastWeek) {
      lastWeek.state = "active";
      activeWeekNumber = lastWeek.number;
    }
  }

  // Lấy danh sách session của tuần active
  const activeWeekPlan = weekPlans.find((wp) => wp.weekNumber === activeWeekNumber) || weekPlans[0];
  const currentWeekSessions: SessionSummary[] = [];
  const nextSessionId = findNextSessionId(weekPlans, todayKey);

  if (activeWeekPlan?.dayPlans) {
    for (const dp of activeWeekPlan.dayPlans) {
      const { dayStr, dateStr } = formatDate(dp.scheduledDate as any, locale);
      if (!dp.sessionPlans || dp.sessionPlans.length === 0) {
        currentWeekSessions.push({
          id: dp.dayPlanId || `rest-${dayStr}-${dateStr}`,
          day: dayStr,
          date: dateStr,
          title: "Recovery Day",
          time: "All day",
          duration: null,
          targetRpe: null,
          muscles: [],
          status: "rest",
        });
        continue;
      }
      for (const sp of dp.sessionPlans || []) {
        const isRest = sp.targetMuscleGroups?.length === 0;
        const isNext = sp.sessionPlanId === nextSessionId;

        const duration = sp.estimatedDurationMinutes > 0 ? sp.estimatedDurationMinutes : null;

        const reasoning = sessionReasoning(sp);
        const isAdapted = Boolean(
          reasoning &&
          (reasoning.toLowerCase().includes("injury") ||
            reasoning.toLowerCase().includes("pain") ||
            reasoning.toLowerCase().includes("protect") ||
            reasoning.toLowerCase().includes("strain") ||
            reasoning.toLowerCase().includes("recover") ||
            reasoning.toLowerCase().includes("replace") ||
            reasoning.toLowerCase().includes("adjust") ||
            reasoning.toLowerCase().includes("recalibrat")),
        );

        const muscles = resolveTargetMuscles(sp.targetMuscleGroups);
        currentWeekSessions.push({
          id: sp.sessionPlanId,
          day: dayStr,
          date: dateStr,
          title: muscles.join(", ") || (isRest ? "Recovery Day" : "Workout Session"),
          time: sp.slotTime || "",
          duration,
          targetRpe: activeWeekPlan.targetRpe > 0 ? activeWeekPlan.targetRpe : null,
          muscles,
          status: isRest ? "rest" : mapSessionStatus(sp.status, isNext),
          reasoning: reasoning || undefined,
          isAdapted,
          isRecovery: sp.kind === SessionKind.RECOVERY,
          isAdHoc: isAdHocSession(sp),
          exercises: mapPrescriptionExercises(sp.prescription),
        });
      }
    }
  }

  // Tạo range ngày cho tuần active
  const currentWeekDateRange = formatWeekDateRange(activeWeekPlan?.startDate as any, locale);

  const contextItems: ContextItem[] = [
    {
      id: "sessions-count",
      iconName: "calendar-range",
      title: `${countPlanned(activeWeekPlan, false)} strength sessions`,
      description: recoveryLine(countPlanned(activeWeekPlan, true)),
    },
  ];
  if (activeWeekPlan && activeWeekPlan.targetRpe > 0) {
    contextItems.push({
      id: "effort-target",
      iconName: "gauge",
      title: `Target effort ${activeWeekPlan.targetRpe} RPE`,
      description: "Progress with challenge and control",
    });
  }

  const allWeeks = mapScheduleWeeks(roadmapRes, nextSessionId, weeks, locale);

  return {
    activeWeek: activeWeekNumber,
    weeks,
    allWeeks,
    currentWeekSessions,
    currentWeekLabel: `Week ${activeWeekNumber} schedule`,
    currentWeekDateRange,
    contextItems,
  };
}

function mapScheduleWeeks(
  roadmap: Roadmap,
  nextSessionId: string | null,
  weekSummaries: WeekSummary[],
  locale: string,
): ScheduleWeek[] {
  return (roadmap.weekPlans || []).map((wp) => {
    const dateRange = formatWeekDateRange(wp.startDate as any, locale);

    const sessions: SessionSummary[] = [];
    if (wp.dayPlans) {
      for (const dp of wp.dayPlans) {
        const { dayStr, dateStr } = formatDate(dp.scheduledDate as any, locale);
        if (!dp.sessionPlans || dp.sessionPlans.length === 0) {
          sessions.push({
            id: dp.dayPlanId || `rest-${dayStr}-${dateStr}`,
            day: dayStr,
            date: dateStr,
            title: "Recovery Day",
            time: "All day",
            duration: null,
            targetRpe: null,
            muscles: [],
            status: "rest",
          });
          continue;
        }
        for (const sp of dp.sessionPlans || []) {
          const isRest = sp.targetMuscleGroups?.length === 0;
          const isNext = sp.sessionPlanId === nextSessionId;

          const duration = sp.estimatedDurationMinutes > 0 ? sp.estimatedDurationMinutes : null;

          const reasoning = sessionReasoning(sp);
          const isAdapted = Boolean(
            reasoning &&
            (reasoning.toLowerCase().includes("injury") ||
              reasoning.toLowerCase().includes("pain") ||
              reasoning.toLowerCase().includes("protect") ||
              reasoning.toLowerCase().includes("strain") ||
              reasoning.toLowerCase().includes("recover") ||
              reasoning.toLowerCase().includes("replace") ||
              reasoning.toLowerCase().includes("adjust") ||
              reasoning.toLowerCase().includes("recalibrat")),
          );

          const muscles = resolveTargetMuscles(sp.targetMuscleGroups);
          sessions.push({
            id: sp.sessionPlanId,
            day: dayStr,
            date: dateStr,
            title: muscles.join(", ") || (isRest ? "Recovery Day" : "Workout Session"),
            time: sp.slotTime || "",
            duration,
            targetRpe: wp.targetRpe > 0 ? wp.targetRpe : null,
            muscles,
            status: isRest ? "rest" : mapSessionStatus(sp.status, isNext),
            reasoning: reasoning || undefined,
            isAdapted,
            isRecovery: sp.kind === SessionKind.RECOVERY,
            isAdHoc: isAdHocSession(sp),
            exercises: mapPrescriptionExercises(sp.prescription),
          });
        }
      }
    }

    const weekSummary = weekSummaries.find((w) => w.number === wp.weekNumber);
    const state = weekSummary ? weekSummary.state : "planned";

    return {
      dateRange,
      label: mapPhaseToLabel(wp.phase),
      number: wp.weekNumber,
      sessions,
      state,
    };
  });
}

export function adaptSchedulePageData(
  roadmap: Roadmap,
  locale = "en-US",
  todayKey: DayKey = localDayKey(),
): SchedulePageData {
  const roadmapData = adaptRoadmapPageData(roadmap, locale, todayKey);
  return {
    activeWeek: roadmapData.activeWeek,
    weeks: roadmapData.allWeeks ?? [],
  };
}

/** "3 × 10 · 15 kg", "1 × 60s": the coach's load is what progression changes, so it is shown. */
export function formatPrescriptionLine(ex: {
  targetSets: number;
  targetReps: number;
  durationSeconds?: number;
  targetWeight?: number;
}): string {
  if (!(ex.targetSets > 0) || (!(ex.targetReps > 0) && !((ex.durationSeconds ?? 0) > 0))) return "";
  if ((ex.durationSeconds ?? 0) > 0 && !(ex.targetReps > 0)) {
    return `${ex.targetSets} × ${ex.durationSeconds}s`;
  }
  const load = (ex.targetWeight ?? 0) > 0 ? ` · ${ex.targetWeight} kg` : "";
  return `${ex.targetSets} × ${ex.targetReps}${load}`;
}

/** Coach-scheduled sessions of the week, ad-hoc extras excluded. */
export function countPlanned(week: WeekPlan | undefined, recovery: boolean): number {
  let n = 0;
  for (const dp of week?.dayPlans || []) {
    for (const sp of dp.sessionPlans || []) {
      if (isCoachScheduled(sp) && (sp.kind === SessionKind.RECOVERY) === recovery) n++;
    }
  }
  return n;
}

/** The recovery note under the week's session count; none when the week has none. */
export function recoveryLine(recoverySessions: number): string {
  if (recoverySessions === 0) return "Rest days between sessions";
  return `Plus ${recoverySessions} guided recovery ${recoverySessions === 1 ? "session" : "sessions"}`;
}

export function adaptSessionPlanPageData(
  sessionRes: SessionPlan,
  injuryRes: GetInjuryHistoryResponse,
  locale = "en-US",
): SessionPlanPageData {
  const { dayStr, dateStr } = formatDate(sessionRes.scheduledDate as any, locale);

  const duration =
    sessionRes.estimatedDurationMinutes > 0 ? sessionRes.estimatedDurationMinutes : null;
  const targetRpe = sessionRes.prescription?.mainExercises?.[0]?.targetRpe;
  const exercises = sessionRes.prescription
    ? [
        ...(sessionRes.prescription.warmUps || []),
        ...(sessionRes.prescription.mainExercises || []),
        ...(sessionRes.prescription.coolDowns || []),
      ].map((ex) => ({
        exerciseId: ex.exerciseId,
        name: ex.exerciseName,
        prescription: formatPrescriptionLine(ex),
        rest: ex.restSetSec > 0 ? `${ex.restSetSec} sec` : "",
        notes: ex.notes || "Maintain controlled range of motion.", //Hard code: default instructions note
      }))
    : [];

  const activeInjuries = (injuryRes.injuries || []).filter((inj) => !inj.isRecovered);
  const hasInjury = activeInjuries.length > 0;

  const readinessNote = {
    variant: (hasInjury ? "warning" : "safe") as "safe" | "warning",
    title: hasInjury ? "Injury Warning" : "Ready to train",
    description: hasInjury
      ? `Active constraints: ${activeInjuries.map(describeInjury).join(", ")}. Please proceed with caution.`
      : "No active injury constraints affect today's exercise selection.",
  };

  const resolvedMuscles = resolveTargetMuscles(sessionRes.targetMuscleGroups);

  return {
    sessionPlanId: sessionRes.sessionPlanId,
    title: resolvedMuscles.join(", ") || "Workout Session",
    day: dayStr,
    date: dateStr,
    duration,
    targetRpe: targetRpe && targetRpe > 0 ? targetRpe : null,
    isAdHoc: isAdHocSession(sessionRes),
    sessionDescription: isAdHocSession(sessionRes)
      ? ""
      : sessionRes.reasoning || "Personalized workout session tailored for your roadmap.", //Hard code: fallback reasoning string
    exercises,
    readinessNote,
    featureNotes: [
      {
        id: "camera-coaching",
        icon: "camera" as const,
        title: "Manual logging is on",
        description: "Camera coaching is available for supported exercises.",
      },
    ],
    preSessionChecks: [
      "Clear enough space to move.",
      "Keep water within reach.",
      "Stop if new or sharp pain appears.",
    ],
    startWorkoutHref: `/workouts/live/${sessionRes.sessionPlanId}`, //Hard code: URL format helper
  };
}
