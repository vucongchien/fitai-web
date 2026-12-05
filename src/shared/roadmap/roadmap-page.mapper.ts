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
  if (!dateProto || !dateProto.year) {
    return { dayStr: "Mon", dateStr: "" };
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

function isWeekComplete(week: WeekPlan): boolean {
  if (!week.dayPlans || week.dayPlans.length === 0) {
    return false;
  }
  return week.dayPlans.every((dp) =>
    (dp.sessionPlans || []).every(
      (sp) =>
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
      restSec: ex.restSetSec > 0 ? ex.restSetSec : 60,
      notes: ex.notes?.trim() || undefined,
    }));

  return [
    ...mapGroup(prescription.warmUps, "warmup"),
    ...mapGroup(prescription.mainExercises, "main"),
    ...mapGroup(prescription.coolDowns, "cooldown"),
  ];
}

export function adaptRoadmapPageData(roadmapRes: Roadmap, locale = "en-US"): RoadmapPageData {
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

  if (activeWeekPlan?.dayPlans) {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    const curDay = now.getDate();

    let targetNextSessionId: string | null = null;

    // Chỉ bài tập PENDING thuộc đúng ngày thời gian thực (ngày hôm nay) mới được màu xanh (Next session)
    for (const dp of activeWeekPlan.dayPlans) {
      if (
        dp.scheduledDate &&
        dp.scheduledDate.year === curYear &&
        dp.scheduledDate.month === curMonth &&
        dp.scheduledDate.day === curDay
      ) {
        const pending = (dp.sessionPlans || []).find(
          (sp) =>
            sp.status === SessionPlanStatus.PENDING && (sp.targetMuscleGroups?.length ?? 0) > 0,
        );
        if (pending) {
          targetNextSessionId = pending.sessionPlanId;
          break;
        }
      }
    }

    for (const dp of activeWeekPlan.dayPlans) {
      const { dayStr, dateStr } = formatDate(dp.scheduledDate as any, locale);
      if (!dp.sessionPlans || dp.sessionPlans.length === 0) {
        currentWeekSessions.push({
          id: dp.dayPlanId || `rest-${dayStr}-${dateStr}`,
          day: dayStr,
          date: dateStr,
          title: "Recovery Day",
          time: "All day",
          duration: 20,
          targetRpe: activeWeekPlan.targetRpe || 6,
          muscles: [],
          status: "rest",
        });
        continue;
      }
      for (const sp of dp.sessionPlans || []) {
        const isRest = sp.targetMuscleGroups?.length === 0;
        const isNext = sp.sessionPlanId === targetNextSessionId;

        const duration =
          sp.estimatedDurationMinutes && sp.estimatedDurationMinutes > 0
            ? sp.estimatedDurationMinutes
            : sp.prescription
              ? Math.round(
                  [
                    ...(sp.prescription.warmUps || []),
                    ...(sp.prescription.mainExercises || []),
                    ...(sp.prescription.coolDowns || []),
                  ].reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0) / 60,
                ) || 45
              : isRest
                ? 20
                : 40;

        const reasoning = sp.reasoning?.trim() || "";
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
          time: sp.slotTime || "18:30",
          duration,
          targetRpe: activeWeekPlan.targetRpe || 7,
          muscles,
          status: isRest ? "rest" : mapSessionStatus(sp.status, isNext),
          reasoning: reasoning || undefined,
          isAdapted,
          isRecovery: sp.kind === SessionKind.RECOVERY,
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
    {
      id: "effort-target",
      iconName: "gauge",
      title: `Target effort ${activeWeekPlan?.targetRpe || "6–7"} RPE`,
      description: "Progress with challenge and control",
    },
  ];

  const allWeeks = mapScheduleWeeks(roadmapRes, activeWeekNumber, weeks, locale);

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
  activeWeek: number,
  weekSummaries: WeekSummary[],
  locale: string,
): ScheduleWeek[] {
  return (roadmap.weekPlans || []).map((wp) => {
    const dateRange = formatWeekDateRange(wp.startDate as any, locale);

    const sessions: SessionSummary[] = [];
    if (wp.dayPlans) {
      let nextFound = false;
      for (const dp of wp.dayPlans) {
        const { dayStr, dateStr } = formatDate(dp.scheduledDate as any, locale);
        if (!dp.sessionPlans || dp.sessionPlans.length === 0) {
          sessions.push({
            id: dp.dayPlanId || `rest-${dayStr}-${dateStr}`,
            day: dayStr,
            date: dateStr,
            title: "Recovery Day",
            time: "All day",
            duration: 20,
            targetRpe: wp.targetRpe || 6,
            muscles: [],
            status: "rest",
          });
          continue;
        }
        for (const sp of dp.sessionPlans || []) {
          const isRest = sp.targetMuscleGroups?.length === 0;
          const isPending = sp.status === SessionPlanStatus.PENDING;
          const isNext = isPending && !isRest && !nextFound && wp.weekNumber === activeWeek;
          if (isNext) {
            nextFound = true;
          }

          const duration =
            (sp as any).estimatedDurationMinutes ??
            (sp.prescription
              ? Math.round(
                  [
                    ...(sp.prescription.warmUps || []),
                    ...(sp.prescription.mainExercises || []),
                    ...(sp.prescription.coolDowns || []),
                  ].reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0) / 60,
                ) || 45
              : isRest
                ? 20
                : 40);

          const reasoning = sp.reasoning?.trim() || "";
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
            time: sp.slotTime || "18:30",
            duration,
            targetRpe: wp.targetRpe || 7,
            muscles,
            status: isRest ? "rest" : mapSessionStatus(sp.status, isNext),
            reasoning: reasoning || undefined,
            isAdapted,
            isRecovery: sp.kind === SessionKind.RECOVERY,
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

export function adaptSchedulePageData(roadmap: Roadmap, locale = "en-US"): SchedulePageData {
  const roadmapData = adaptRoadmapPageData(roadmap, locale);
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
      const scheduled =
        sp.source === SessionPlanSource.COACH_SCHEDULED ||
        sp.source === SessionPlanSource.UNSPECIFIED;
      if (scheduled && (sp.kind === SessionKind.RECOVERY) === recovery) n++;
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
    sessionRes.estimatedDurationMinutes && sessionRes.estimatedDurationMinutes > 0
      ? sessionRes.estimatedDurationMinutes
      : sessionRes.prescription
        ? Math.round(
            [
              ...(sessionRes.prescription.warmUps || []),
              ...(sessionRes.prescription.mainExercises || []),
              ...(sessionRes.prescription.coolDowns || []),
            ].reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0) / 60,
          ) || 45 //Hard code: default workout duration
        : 45; //Hard code: fallback default duration

  const exercises = sessionRes.prescription
    ? [
        ...(sessionRes.prescription.warmUps || []),
        ...(sessionRes.prescription.mainExercises || []),
        ...(sessionRes.prescription.coolDowns || []),
      ].map((ex) => ({
        exerciseId: ex.exerciseId,
        name: ex.exerciseName,
        prescription: formatPrescriptionLine(ex),
        rest: `${ex.restSetSec > 0 ? ex.restSetSec : 60} sec`,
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
    targetRpe: sessionRes.prescription?.mainExercises?.[0]?.targetRpe || 7, //Hard code: default RPE fallback
    sessionDescription:
      sessionRes.reasoning || "Personalized workout session tailored for your roadmap.", //Hard code: fallback reasoning string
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
