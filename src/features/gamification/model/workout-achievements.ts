import { type Timestamp, timestampMs } from "@bufbuild/protobuf/wkt";

import type {
  BadgeItem,
  UserXpSummary,
  XpHistoryEntry,
} from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";

import { mapBadgeItem } from "./gamification.mapper";
import type { BadgeItemVM } from "./gamification.types";

export interface WorkoutWindow {
  startMs: number;
  endMs: number;
}

// Rewards carry the completion time, which each service may round differently.
const CLOCK_TOLERANCE_MS = 1_000;

export function workoutWindow(startedAt: Timestamp | undefined, endedAt: Timestamp): WorkoutWindow {
  const endMs = timestampMs(endedAt);
  return {
    startMs: (startedAt ? timestampMs(startedAt) : endMs) - CLOCK_TOLERANCE_MS,
    endMs: endMs + CLOCK_TOLERANCE_MS,
  };
}

function isWithin(window: WorkoutWindow, time?: Timestamp): boolean {
  if (!time) return false;
  const ms = timestampMs(time);
  return ms >= window.startMs && ms <= window.endMs;
}

function sumXp(entries: XpHistoryEntry[]): number {
  return entries.reduce((total, entry) => total + entry.amount, 0);
}

/** The level this workout reached, or undefined when it did not cross a level line. */
export function levelReachedInWorkout(
  summary: UserXpSummary | undefined,
  entries: XpHistoryEntry[],
  window: WorkoutWindow,
): number | undefined {
  // The top level has no next line, so its start cannot be derived from progress.
  if (!summary || summary.xpToNextLevel <= 0n || summary.levelProgressPercentage >= 100) {
    return undefined;
  }
  const progress = summary.levelProgressPercentage;
  const currentXp = Number(summary.xp);
  const xpIntoLevel = Math.round((Number(summary.xpToNextLevel) * progress) / (100 - progress));
  const levelStartXp = currentXp - xpIntoLevel;

  const xpAfterWorkout =
    currentXp -
    sumXp(entries.filter(({ createdAt }) => createdAt && timestampMs(createdAt) > window.endMs));
  const xpBeforeWorkout =
    xpAfterWorkout - sumXp(entries.filter(({ createdAt }) => isWithin(window, createdAt)));

  return xpBeforeWorkout < levelStartXp && xpAfterWorkout >= levelStartXp
    ? summary.level
    : undefined;
}

export function badgesUnlockedInWorkout(badges: BadgeItem[], window: WorkoutWindow): BadgeItemVM[] {
  return badges
    .filter((badge) => badge.isUnlocked && isWithin(window, badge.unlockedAt))
    .map(mapBadgeItem);
}
