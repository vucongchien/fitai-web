// 100% formula-driven exercise rule & bilingual dialogue parser (schema v2.0)

import type { FormulaComputeConfig } from "./formula-engine";
import type {
  CoachingStyle,
  CueSeverity,
  ExerciseDialogueFile,
  LocalizedText,
  VoiceFeedbackMetric,
  VoiceStyleContent,
  VoiceStyleLocaleEntry,
  AppLocale,
} from "./types";

export type ChallengeType = "REPS" | "DURATION";

export interface ThresholdCondition {
  gt?: number;
  gte?: number;
  lt?: number;
  lte?: number;
  comment?: string;
}

export interface PhaseThresholds {
  rest?: ThresholdCondition;
  transition?: ThresholdCondition;
  active?: ThresholdCondition;
  idle?: ThresholdCondition;
  always?: ThresholdCondition;
}

export interface PhaseDetectionConfig {
  metric: string;
  compute: FormulaComputeConfig;
  thresholds: PhaseThresholds;
}

export interface RulePrerequisite {
  errorCode: string;
  compute: FormulaComputeConfig;
  compare: ThresholdCondition;
  applyForView: string;
  applyInPhases: string[];
}

export interface RequiredRepTravel {
  errorCode: string;
  compute: FormulaComputeConfig;
  compare: ThresholdCondition;
}

export interface RuleRange {
  severity: number;
  min: number | null;
  max: number | null;
  errorCode?: string;
  status?: string;
  comment?: string;
}

export interface RuleCriterion {
  name: string;
  errorCode: string;
  evaluationType: string;
  compute: FormulaComputeConfig;
  ranges: RuleRange[];
  penaltyPerError: number;
  applyForView: string;
  applyInPhases: string[];
}

export interface AudioCooldownConfig {
  warning: number;
  danger: number;
}

export const DEFAULT_AUDIO_COOLDOWN_SECONDS: AudioCooldownConfig = {
  danger: 1.5,
  warning: 3.0,
};

export function resolveAudioCooldownSeconds(
  dialogue?: ExerciseDialogueFile | null,
  fallbackRuleCooldowns?: Partial<AudioCooldownConfig> | null,
): AudioCooldownConfig {
  const diagCooldowns = dialogue?.audio_cooldown_seconds;
  const rawDanger = diagCooldowns?.danger ?? fallbackRuleCooldowns?.danger;
  const rawWarning = diagCooldowns?.warning ?? fallbackRuleCooldowns?.warning;
  return {
    danger:
      typeof rawDanger === "number" && Number.isFinite(rawDanger) && rawDanger >= 0
        ? rawDanger
        : DEFAULT_AUDIO_COOLDOWN_SECONDS.danger,
    warning:
      typeof rawWarning === "number" && Number.isFinite(rawWarning) && rawWarning >= 0
        ? rawWarning
        : DEFAULT_AUDIO_COOLDOWN_SECONDS.warning,
  };
}

export function getCooldownForSeverity(
  cooldowns: AudioCooldownConfig | null | undefined,
  severity: CueSeverity,
): number {
  const resolved = cooldowns ?? DEFAULT_AUDIO_COOLDOWN_SECONDS;
  return severity === 2 ? resolved.danger : resolved.warning;
}

export interface ExerciseMotionRule {
  schemaVersion: string;
  exerciseId: string;
  exerciseName: string;
  displayName: string;
  challengeType: ChallengeType;
  repType: "counted" | "timed";
  notes: string;
  minConfidence: number;
  phaseDetection: PhaseDetectionConfig | null;
  prerequisites: RulePrerequisite[];
  requiredRepTravel: RequiredRepTravel | null;
  rules: RuleCriterion[];
  audioCooldownSeconds: AudioCooldownConfig;
  passCondition: string;
  timeCeilingMs: number;
  violationMaxDurationMs: number;
  recommendedCameraAngle: string;
  dialogue: ExerciseDialogueFile | null;
  voiceFeedbacks?: Record<string, VoiceFeedbackMetric>;
}

export interface ResolvedDialogueEntry {
  description: string;
  comment: string;
  status: "Correct" | "Warning" | "Danger";
  url: string;
}

export function hasThresholdCondition(cond: ThresholdCondition | undefined): boolean {
  if (!cond) {
    return false;
  }
  return (
    typeof cond.gt === "number" ||
    typeof cond.gte === "number" ||
    typeof cond.lt === "number" ||
    typeof cond.lte === "number"
  );
}

export function matchesThresholdCondition(
  cond: ThresholdCondition | undefined,
  val: number | null | undefined,
): boolean {
  if (val === null || val === undefined || !Number.isFinite(val) || !hasThresholdCondition(cond)) {
    return false;
  }
  if (typeof cond!.gte === "number" && val < cond!.gte) {
    return false;
  }
  if (typeof cond!.gt === "number" && val <= cond!.gt) {
    return false;
  }
  if (typeof cond!.lte === "number" && val > cond!.lte) {
    return false;
  }
  if (typeof cond!.lt === "number" && val >= cond!.lt) {
    return false;
  }
  return true;
}

export function normalizeCoachingStyle(raw?: string | null): CoachingStyle {
  const s = (raw ?? "").trim().toLowerCase();
  if (s === "strict" || s === "direct") {
    return "strict";
  }
  if (s === "gentle" || s === "motivational" || s === "calm" || s === "friendly") {
    return "gentle";
  }
  return "normal";
}

export function resolveLocalizedText(
  value: LocalizedText | undefined | null,
  lang: AppLocale = "vi",
  fallback = "",
): string {
  if (typeof value === "string") {
    return value || fallback;
  }
  if (value && typeof value === "object") {
    const preferred = value[lang];
    if (typeof preferred === "string" && preferred.trim()) {
      return preferred;
    }
    const en = value.en;
    if (typeof en === "string" && en.trim()) {
      return en;
    }
    const vi = value.vi;
    if (typeof vi === "string" && vi.trim()) {
      return vi;
    }
  }
  return fallback;
}

export function resolveDisplayName(
  dialogue: ExerciseDialogueFile | null | undefined,
  exerciseId: string,
  lang: AppLocale = "vi",
): string {
  const fromDialogue = resolveLocalizedText(dialogue?.display_name, lang);
  if (fromDialogue) {
    return fromDialogue;
  }
  const formatted = exerciseId
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
  return formatted || "Unknown Exercise";
}

function isLocaleEntry(val: unknown): val is VoiceStyleLocaleEntry {
  return (
    typeof val === "object" &&
    val !== null &&
    (typeof (val as VoiceStyleLocaleEntry).text === "string" ||
      typeof (val as VoiceStyleLocaleEntry).url === "string")
  );
}

export function extractLocalizedStyleEntry(
  styleObj: VoiceStyleContent | undefined,
  lang: AppLocale = "vi",
): { text: string; url: string } {
  if (!styleObj || typeof styleObj !== "object") {
    return { text: "", url: "" };
  }
  const preferred = styleObj[lang];
  if (isLocaleEntry(preferred)) {
    const text = typeof preferred.text === "string" ? preferred.text.trim() : "";
    const url = typeof preferred.url === "string" ? preferred.url.trim() : "";
    if (text || url) {
      return { text, url };
    }
  }
  const fallbackLang: AppLocale = lang === "vi" ? "en" : "vi";
  const secondary = styleObj[fallbackLang];
  if (isLocaleEntry(secondary)) {
    const text = typeof secondary.text === "string" ? secondary.text.trim() : "";
    const url = typeof secondary.url === "string" ? secondary.url.trim() : "";
    if (text || url) {
      return { text, url };
    }
  }
  const directText = typeof styleObj.text === "string" ? styleObj.text.trim() : "";
  const directUrl = typeof styleObj.url === "string" ? styleObj.url.trim() : "";
  if (directText || directUrl) {
    return { text: directText, url: directUrl };
  }
  return { text: "", url: "" };
}

export function resolveDialogue(
  voiceFeedbacks: Record<string, VoiceFeedbackMetric> | null | undefined,
  errorCode: string,
  severity: number,
  style: CoachingStyle = "normal",
  lang: AppLocale = "vi",
): ResolvedDialogueEntry {
  const statusDefault: "Correct" | "Warning" | "Danger" =
    severity >= 2 ? "Danger" : severity === 1 ? "Warning" : "Correct";

  if (!errorCode || severity === 0) {
    return {
      comment: lang === "vi" ? "Form chuẩn" : "Good form",
      description: errorCode,
      status: "Correct",
      url: "",
    };
  }

  const fb = voiceFeedbacks?.[errorCode];
  if (!fb || typeof fb !== "object") {
    return {
      comment: errorCode,
      description: errorCode,
      status: statusDefault,
      url: "",
    };
  }

  const desc = resolveLocalizedText(fb.description, lang, errorCode);
  const sevs = fb.severities ?? {};
  const sevKey = severity >= 2 ? "danger" : "warning";
  const sevObj = sevs[sevKey] ?? sevs.danger ?? sevs.warning;
  const rawStatus = sevObj?.status;
  const status: "Correct" | "Warning" | "Danger" =
    rawStatus === "Danger" || rawStatus === "Warning" || rawStatus === "Correct"
      ? rawStatus
      : statusDefault;

  const styles = sevObj?.styles ?? {};
  const styleObj = styles[style] ?? styles.normal;
  const entry = extractLocalizedStyleEntry(styleObj, lang);

  return {
    comment: entry.text || desc || errorCode,
    description: desc,
    status,
    url: entry.url,
  };
}

export function resolveCriterionSeverity(ranges: RuleRange[], value: number): CueSeverity {
  for (const rng of ranges) {
    const minOk = rng.min === null || rng.min === undefined || value >= rng.min;
    const maxOk = rng.max === null || rng.max === undefined || value <= rng.max;
    if (minOk && maxOk) {
      return rng.severity >= 2 ? 2 : 1;
    }
  }
  return 1;
}

function parseComputeConfig(raw: unknown): FormulaComputeConfig | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.formula !== "string" || !obj.formula.trim()) {
    return null;
  }
  return obj as unknown as FormulaComputeConfig;
}

function parseThreshold(raw: unknown): ThresholdCondition | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const cond: ThresholdCondition = {};
  if (typeof obj.gt === "number") cond.gt = obj.gt;
  if (typeof obj.gte === "number") cond.gte = obj.gte;
  if (typeof obj.lt === "number") cond.lt = obj.lt;
  if (typeof obj.lte === "number") cond.lte = obj.lte;
  if (typeof obj.comment === "string") cond.comment = obj.comment;
  return hasThresholdCondition(cond) ? cond : undefined;
}

function parsePhases(raw: unknown, defaultPhases: string[]): string[] {
  if (typeof raw === "string" && raw.trim()) {
    return [raw.trim().toLowerCase()];
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return raw
      .map((ph) =>
        String(ph ?? "")
          .trim()
          .toLowerCase(),
      )
      .filter(Boolean);
  }
  return defaultPhases;
}

export function parseMotionRule(
  exerciseId: string,
  rawRule: Record<string, any>,
  rawDialogue?: ExerciseDialogueFile | Record<string, any> | null,
  recommendedCameraAngle = "auto",
  lang: AppLocale = "vi",
): ExerciseMotionRule {
  const exerciseSlug =
    (typeof rawRule.exercise === "string" && rawRule.exercise.trim()) || exerciseId;
  const dialogue: ExerciseDialogueFile | null =
    rawDialogue && typeof rawDialogue === "object" ? (rawDialogue as ExerciseDialogueFile) : null;

  const displayName =
    resolveLocalizedText(dialogue?.display_name, lang) ||
    (typeof rawRule.display_name === "string" && rawRule.display_name) ||
    resolveDisplayName(dialogue, exerciseSlug, lang);

  const rawRepType = String(rawRule.rep_type || "counted")
    .trim()
    .toLowerCase();
  const isTimed = rawRepType === "timed" || rawRepType === "duration";
  const challengeType: ChallengeType = isTimed ? "DURATION" : "REPS";
  const repType: "counted" | "timed" = isTimed ? "timed" : "counted";
  const timeCeilingMs = isTimed ? 30 * 60 * 1000 : 10 * 60 * 1000;

  let phaseDetection: PhaseDetectionConfig | null = null;
  if (rawRule.phase_detection && typeof rawRule.phase_detection === "object") {
    const pd = rawRule.phase_detection;
    const compute = parseComputeConfig(pd.compute);
    if (compute) {
      const rawTh = pd.thresholds || {};
      const thresholds: PhaseThresholds = {
        active: parseThreshold(rawTh.active),
        always: parseThreshold(rawTh.always),
        idle: parseThreshold(rawTh.idle),
        rest: parseThreshold(rawTh.rest),
        transition: parseThreshold(rawTh.transition),
      };

      if (challengeType === "DURATION") {
        if (!thresholds.active && thresholds.always) {
          thresholds.active = { ...thresholds.always };
        }
        if (!thresholds.rest && thresholds.idle) {
          thresholds.rest = { ...thresholds.idle };
        }
      }

      phaseDetection = {
        compute,
        metric: String(pd.metric || ""),
        thresholds,
      };
    }
  }

  const prerequisites: RulePrerequisite[] = [];
  if (Array.isArray(rawRule.prerequisites)) {
    for (const rawPrereq of rawRule.prerequisites) {
      if (!rawPrereq || typeof rawPrereq !== "object") {
        continue;
      }
      const compute = parseComputeConfig(rawPrereq.compute);
      const compare = parseThreshold(rawPrereq.compare);
      if (!compute || !compare) {
        continue;
      }
      prerequisites.push({
        applyForView: String(rawPrereq.apply_for_view || "any")
          .trim()
          .toLowerCase(),
        applyInPhases: parsePhases(rawPrereq.apply_in_phases, ["all"]),
        compare,
        compute,
        errorCode: String(rawPrereq.error_code || "ERR_PREREQ_VIOLATION"),
      });
    }
  }

  let requiredRepTravel: RequiredRepTravel | null = null;
  if (rawRule.required_rep_travel && typeof rawRule.required_rep_travel === "object") {
    const tr = rawRule.required_rep_travel;
    const compute = parseComputeConfig(tr.compute);
    const compare = parseThreshold(tr.compare);
    if (compute && compare) {
      requiredRepTravel = {
        compare,
        compute,
        errorCode: String(tr.error_code || "ERR_INSUFFICIENT_REP_TRAVEL"),
      };
    }
  }

  const voiceFeedbacks: Record<string, VoiceFeedbackMetric> | undefined =
    dialogue?.voice_feedbacks && typeof dialogue.voice_feedbacks === "object"
      ? dialogue.voice_feedbacks
      : undefined;

  const criteria: RuleCriterion[] = [];
  if (Array.isArray(rawRule.rules)) {
    for (const r of rawRule.rules) {
      if (!r || typeof r !== "object") {
        continue;
      }
      const compute = parseComputeConfig(r.compute);
      if (!compute) {
        continue;
      }
      const metric = String(r.metric || "").trim();
      const errorCode =
        (typeof r.error_code === "string" && r.error_code.trim()) ||
        (metric ? `ERR_${metric.toUpperCase()}` : "");
      const ranges: RuleRange[] = Array.isArray(r.ranges)
        ? r.ranges.map((rng: any) => ({
            comment: typeof rng.comment === "string" ? rng.comment : undefined,
            errorCode: typeof rng.error_code === "string" ? rng.error_code : undefined,
            max: typeof rng.max === "number" ? rng.max : null,
            min: typeof rng.min === "number" ? rng.min : null,
            severity: Number(rng.severity ?? 0),
            status: typeof rng.status === "string" ? rng.status : undefined,
          }))
        : [];

      criteria.push({
        applyForView: String(r.apply_for_view || "any")
          .trim()
          .toLowerCase(),
        applyInPhases: parsePhases(r.apply_in_phases, ["active"]),
        compute,
        errorCode,
        evaluationType: String(r.evaluation_type || "")
          .trim()
          .toLowerCase(),
        name: metric,
        penaltyPerError: 10.0,
        ranges,
      });
    }
  }

  const audioCooldownSeconds = resolveAudioCooldownSeconds(
    dialogue,
    rawRule.audio_cooldown_seconds,
  );

  return {
    audioCooldownSeconds,
    challengeType,
    dialogue,
    displayName,
    exerciseId: exerciseSlug,
    exerciseName: displayName,
    minConfidence: 0.25,
    notes: String(rawRule.notes || ""),
    passCondition: "ALL_MATCH",
    phaseDetection,
    prerequisites,
    recommendedCameraAngle: (recommendedCameraAngle || "auto").toLowerCase(),
    repType,
    requiredRepTravel,
    rules: criteria,
    schemaVersion: String(rawRule.schema_version || "2.0"),
    timeCeilingMs,
    violationMaxDurationMs: 5000,
    voiceFeedbacks,
  };
}
