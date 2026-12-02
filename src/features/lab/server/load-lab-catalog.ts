import { LAB_EXERCISES_META, type LabExerciseMeta } from "@/features/lab/model/lab-catalog";
import {
  extractLocalizedStyleEntry,
  resolveDisplayName,
  resolveLocalizedText,
} from "@/features/workout/domain/rule-parser";
import type {
  ExerciseDialogueFile,
  VoiceFeedbackMetric,
  AppLocale,
} from "@/features/workout/model/live-session.types";

import chairDipsDialogue from "../../../../public/models/dialogue/chair_dips_dialogue.json";
import gluteBridgeDialogue from "../../../../public/models/dialogue/glute_bridge_dialogue.json";
import jumpingJacksDialogue from "../../../../public/models/dialogue/jumping_jacks_dialogue.json";
import lateralRaiseDialogue from "../../../../public/models/dialogue/lateral_raise_dialogue.json";
import legRaiseDialogue from "../../../../public/models/dialogue/leg_raise_dialogue.json";
import lungeDialogue from "../../../../public/models/dialogue/lunge_dialogue.json";
import plankDialogue from "../../../../public/models/dialogue/plank_dialogue.json";
import pushUpDialogue from "../../../../public/models/dialogue/push_up_dialogue.json";
import sidePlankDialogue from "../../../../public/models/dialogue/side_plank_dialogue.json";
import sitUpDialogue from "../../../../public/models/dialogue/sit_up_dialogue.json";
import squatDialogue from "../../../../public/models/dialogue/squat_dialogue.json";
import treePoseDialogue from "../../../../public/models/dialogue/tree_pose_dialogue.json";
import chairDipsRule from "../../../../public/models/rules/chair_dips_rule.json";
import gluteBridgeRule from "../../../../public/models/rules/glute_bridge_rule.json";
import jumpingJacksRule from "../../../../public/models/rules/jumping_jacks_rule.json";
import lateralRaiseRule from "../../../../public/models/rules/lateral_raise_rule.json";
import legRaiseRule from "../../../../public/models/rules/leg_raise_rule.json";
import lungeRule from "../../../../public/models/rules/lunge_rule.json";
import plankRule from "../../../../public/models/rules/plank_rule.json";
import pushUpRule from "../../../../public/models/rules/push_up_rule.json";
import sidePlankRule from "../../../../public/models/rules/side_plank_rule.json";
import sitUpRule from "../../../../public/models/rules/sit_up_rule.json";
import squatRule from "../../../../public/models/rules/squat_rule.json";
import treePoseRule from "../../../../public/models/rules/tree_pose_rule.json";

interface RawThresholdRule {
  gt?: number;
  gte?: number;
  lt?: number;
  lte?: number;
  comment?: string;
}

interface RawRange {
  severity: number;
  status?: string;
  min: number | null;
  max: number | null;
  error_code?: string;
  comment?: string;
}

interface RawCompute {
  op?: string;
  formula?: string;
  joints?: number[];
  side_mode?: string;
  unit?: string;
}

interface RawFormRule {
  metric: string;
  error_code?: string;
  description?: string;
  evaluation_type?: string;
  apply_in_phases?: string[];
  apply_for_view?: string;
  ranges?: RawRange[];
  compute?: RawCompute;
}

interface RawExerciseRuleJson {
  schema_version?: string;
  exercise?: string;
  display_name?: string;
  rep_type?: string;
  notes?: string;
  phase_detection?: {
    metric?: string;
    thresholds?: Record<string, RawThresholdRule>;
    compute?: RawCompute;
  };
  rules?: RawFormRule[];
}

interface LabExerciseSpec extends LabExerciseMeta {
  displayName: string;
  repType: "counted" | "timed";
  notes: string;
  phaseMetric: string;
  phaseLandmarks: readonly string[];
  phaseFormula: string;
  phaseDescription: string;
  phases: readonly {
    name: string;
    condition: string;
    comment: string;
  }[];
  formRules: readonly {
    metric: string;
    description: string;
    view: string;
    phases: readonly string[];
    formula: string;
    landmarks: readonly string[];
    ranges: readonly {
      severity: number;
      status: string;
      min: number | null;
      max: number | null;
      comment?: string;
    }[];
    coachingCues: readonly string[];
  }[];
}

const RULES_BY_FILE_ID: Record<string, RawExerciseRuleJson> = {
  chair_dips: chairDipsRule as RawExerciseRuleJson,
  glute_bridge: gluteBridgeRule as RawExerciseRuleJson,
  jumping_jacks: jumpingJacksRule as RawExerciseRuleJson,
  lateral_raise: lateralRaiseRule as RawExerciseRuleJson,
  leg_raise: legRaiseRule as RawExerciseRuleJson,
  lunge: lungeRule as RawExerciseRuleJson,
  plank: plankRule as RawExerciseRuleJson,
  push_up: pushUpRule as RawExerciseRuleJson,
  side_plank: sidePlankRule as RawExerciseRuleJson,
  sit_up: sitUpRule as RawExerciseRuleJson,
  squat: squatRule as RawExerciseRuleJson,
  tree_pose: treePoseRule as RawExerciseRuleJson,
};

const DIALOGUES_BY_FILE_ID: Record<string, ExerciseDialogueFile> = {
  chair_dips: chairDipsDialogue as unknown as ExerciseDialogueFile,
  glute_bridge: gluteBridgeDialogue as unknown as ExerciseDialogueFile,
  jumping_jacks: jumpingJacksDialogue as unknown as ExerciseDialogueFile,
  lateral_raise: lateralRaiseDialogue as unknown as ExerciseDialogueFile,
  leg_raise: legRaiseDialogue as unknown as ExerciseDialogueFile,
  lunge: lungeDialogue as unknown as ExerciseDialogueFile,
  plank: plankDialogue as unknown as ExerciseDialogueFile,
  push_up: pushUpDialogue as unknown as ExerciseDialogueFile,
  side_plank: sidePlankDialogue as unknown as ExerciseDialogueFile,
  sit_up: sitUpDialogue as unknown as ExerciseDialogueFile,
  squat: squatDialogue as unknown as ExerciseDialogueFile,
  tree_pose: treePoseDialogue as unknown as ExerciseDialogueFile,
};

function formatThresholdCondition(t: RawThresholdRule): string {
  const parts: string[] = [];
  if (t.gt !== undefined) {
    parts.push(`> ${t.gt}`);
  }
  if (t.gte !== undefined) {
    parts.push(`>= ${t.gte}`);
  }
  if (t.lt !== undefined) {
    parts.push(`< ${t.lt}`);
  }
  if (t.lte !== undefined) {
    parts.push(`<= ${t.lte}`);
  }
  return parts.join(" & ") || "Any";
}

function extractVoiceCues(
  feedback: VoiceFeedbackMetric | undefined,
  lang: AppLocale = "en",
): string[] {
  if (!feedback?.severities) {
    return [];
  }
  const cues: string[] = [];
  for (const sev of Object.values(feedback.severities)) {
    if (!sev?.styles) {
      continue;
    }
    const entry = extractLocalizedStyleEntry(sev.styles.normal, lang);
    if (entry.text) {
      cues.push(`${sev.status ?? "Cue"}: ${entry.text}`);
    }
  }
  return cues;
}

function formatJoints(joints: number[] | undefined): string[] {
  if (!Array.isArray(joints)) {
    return [];
  }
  return joints.map((j) => `P[${j}]`);
}

function severityStatusLabel(severity: number, explicit?: string): string {
  if (explicit) {
    return explicit;
  }
  if (severity >= 2) {
    return "Danger";
  }
  if (severity === 1) {
    return "Warning";
  }
  return "Correct";
}

function buildSpec(meta: LabExerciseMeta, lang: AppLocale = "en"): LabExerciseSpec {
  const ruleJson = RULES_BY_FILE_ID[meta.fileId] ?? {};
  const dialogueJson = DIALOGUES_BY_FILE_ID[meta.fileId];

  const thresholds = ruleJson.phase_detection?.thresholds ?? {};
  const phases = Object.entries(thresholds).map(([name, val]) => ({
    name: name.toUpperCase(),
    condition: formatThresholdCondition(val),
    comment: val.comment ?? "",
  }));

  const formRules = (ruleJson.rules ?? []).map((rule) => {
    const fb =
      (rule.error_code ? dialogueJson?.voice_feedbacks?.[rule.error_code] : undefined) ??
      dialogueJson?.voice_feedbacks?.[rule.metric];
    return {
      metric: rule.metric,
      description: resolveLocalizedText(fb?.description, lang, rule.description ?? rule.metric),
      view: rule.apply_for_view ?? "any",
      phases: rule.apply_in_phases ?? [],
      formula: rule.compute?.formula ?? "",
      landmarks: formatJoints(rule.compute?.joints),
      ranges: (rule.ranges ?? []).map((rng) => ({
        comment: rng.comment,
        max: rng.max,
        min: rng.min,
        severity: rng.severity,
        status: severityStatusLabel(rng.severity, rng.status),
      })),
      coachingCues: extractVoiceCues(fb, lang),
    };
  });

  return {
    ...meta,
    displayName: resolveDisplayName(dialogueJson, meta.fileId || meta.slug, lang),
    repType: ruleJson.rep_type === "timed" ? "timed" : "counted",
    notes: ruleJson.notes ?? "",
    phaseMetric: ruleJson.phase_detection?.metric ?? "angle",
    phaseLandmarks: formatJoints(ruleJson.phase_detection?.compute?.joints),
    phaseFormula: ruleJson.phase_detection?.compute?.formula ?? "",
    phaseDescription: ruleJson.phase_detection?.compute?.op ?? "",
    phases,
    formRules,
  };
}

function loadLabExerciseBySlug(
  slug: string,
  lang: AppLocale = "en",
): Promise<LabExerciseSpec | null> {
  const meta = LAB_EXERCISES_META.find((item) => item.slug === slug);
  return Promise.resolve(meta ? buildSpec(meta, lang) : null);
}

function loadAllLabExercises(lang: AppLocale = "en"): Promise<LabExerciseSpec[]> {
  return Promise.resolve(LAB_EXERCISES_META.map((meta) => buildSpec(meta, lang)));
}

export { loadAllLabExercises, loadLabExerciseBySlug };
export type { LabExerciseSpec };
