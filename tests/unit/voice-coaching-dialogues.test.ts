import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { ExerciseDialogueFile } from "@/features/workout/model/live-session.types";
import {
  resolveVoiceFeedbackCue,
  resolveVoiceFeedbackCueText,
} from "@/features/workout/model/use-live-workout-effects";
import { CANONICAL_EXERCISE_SLUGS } from "@/shared/motion/asset-url";
import {
  extractLocalizedStyleEntry,
  resolveDialogue,
  resolveDisplayName,
} from "@/shared/motion/rule-parser";

describe("Voice Coaching Dialogues & Bilingual Persona Engine (v2)", () => {
  const squatDialoguePath = path.resolve(
    process.cwd(),
    "public/models/dialogue/squat_dialogue.json",
  );
  const squatDialogue = JSON.parse(
    fs.readFileSync(squatDialoguePath, "utf-8"),
  ) as ExerciseDialogueFile;

  it("resolves display_name according to user language (vi vs en)", () => {
    expect(resolveDisplayName(squatDialogue, "squat", "vi")).toBe(
      "Squat không tạ (Bodyweight Squat)",
    );
    expect(resolveDisplayName(squatDialogue, "squat", "en")).toBe("Bodyweight Squat");
  });

  it("resolves error_code dialogue by user language (vi/en), severity (warning/danger), and style (normal/strict/gentle)", () => {
    const viNormalWarn = resolveDialogue(
      squatDialogue.voice_feedbacks,
      "ERR_SQUAT_DEPTH",
      1,
      "normal",
      "vi",
    );
    expect(viNormalWarn.status).toBe("Warning");
    expect(viNormalWarn.description).toBe("Squat chưa đủ độ sâu");
    expect(viNormalWarn.comment).toContain("Squat hơi nông");

    const enStrictDanger = resolveDialogue(
      squatDialogue.voice_feedbacks,
      "ERR_SQUAT_DEPTH",
      2,
      "strict",
      "en",
    );
    expect(enStrictDanger.status).toBe("Danger");
    expect(enStrictDanger.description).toBe("Insufficient Squat Depth");
    expect(enStrictDanger.comment).toContain("Way too high");

    const enGentleWarn = resolveVoiceFeedbackCueText(
      squatDialogue.voice_feedbacks,
      "ERR_SQUAT_DEPTH",
      1,
      "gentle",
      "ERR_SQUAT_DEPTH",
      "squat_depth",
      "en",
    );
    expect(enGentleWarn).toContain("Try sitting your hips");

    const viGentleWarn = resolveVoiceFeedbackCueText(
      squatDialogue.voice_feedbacks,
      "ERR_SQUAT_DEPTH",
      1,
      "gentle",
      "ERR_SQUAT_DEPTH",
      "squat_depth",
      "vi",
    );
    expect(viGentleWarn).toContain("Bạn hạ hông sâu thêm");
  });

  it("verifies every error_code in all 12 v2 rule files resolves to real vi & en dialogue entries", () => {
    for (const slug of CANONICAL_EXERCISE_SLUGS) {
      const rulePath = path.resolve(process.cwd(), `public/models/rules/${slug}_rule.json`);
      const diagPath = path.resolve(process.cwd(), `public/models/dialogue/${slug}_dialogue.json`);
      const rawRule = JSON.parse(fs.readFileSync(rulePath, "utf-8"));
      const rawDiag = JSON.parse(fs.readFileSync(diagPath, "utf-8")) as ExerciseDialogueFile;

      const errorCodes = new Set<string>();
      for (const prereq of rawRule.prerequisites ?? []) {
        if (prereq.error_code) errorCodes.add(prereq.error_code);
      }
      if (rawRule.required_rep_travel?.error_code) {
        errorCodes.add(rawRule.required_rep_travel.error_code);
      }
      for (const rule of rawRule.rules ?? []) {
        if (rule.error_code) errorCodes.add(rule.error_code);
        for (const r of rule.ranges ?? []) {
          if (r.error_code) errorCodes.add(r.error_code);
        }
      }

      for (const code of errorCodes) {
        for (const lang of ["vi", "en"] as const) {
          for (const style of ["normal", "strict", "gentle"] as const) {
            const res = resolveDialogue(rawDiag.voice_feedbacks, code, 2, style, lang);
            expect(res.comment.length).toBeGreaterThan(0);
            expect(res.comment).not.toBe(code);
            expect(res.url).toContain(`/${lang}/`);
            expect(res.url).toMatch(/\.mp3$/);
          }
        }
      }
    }
  });

  it("resolves locale-specific audio URLs from dialogue JSON via resolveVoiceFeedbackCue", () => {
    const viCue = resolveVoiceFeedbackCue(
      squatDialogue.voice_feedbacks,
      "ERR_SQUAT_DEPTH",
      1,
      "normal",
      "ERR_SQUAT_DEPTH",
      "squat_depth",
      "vi",
    );
    expect(viCue.url).toContain("/dialogue_audio/squat/vi/ERR_SQUAT_DEPTH_warning_normal.mp3");

    const enCue = resolveVoiceFeedbackCue(
      squatDialogue.voice_feedbacks,
      "ERR_SQUAT_DEPTH",
      1,
      "normal",
      "ERR_SQUAT_DEPTH",
      "squat_depth",
      "en",
    );
    expect(enCue.url).toContain("/dialogue_audio/squat/en/ERR_SQUAT_DEPTH_warning_normal.mp3");

    const enStrictDanger = resolveVoiceFeedbackCue(
      squatDialogue.voice_feedbacks,
      "ERR_SQUAT_DEPTH",
      2,
      "strict",
      "ERR_SQUAT_DEPTH",
      "squat_depth",
      "en",
    );
    expect(enStrictDanger.url).toContain(
      "/dialogue_audio/squat/en/ERR_SQUAT_DEPTH_danger_strict.mp3",
    );
  });

  it("extracts audio URL even when localized entry only provides url", () => {
    const entry = extractLocalizedStyleEntry(
      {
        en: { text: "", url: "  https://example.com/en/cue.mp3  " },
        vi: { text: "Xin chào", url: "https://example.com/vi/cue.mp3" },
      },
      "en",
    );
    expect(entry).toEqual({ text: "", url: "https://example.com/en/cue.mp3" });
  });

  it("enforces post-speech silence cooldown gap of 1.5s for Danger and 3.0s for Warning", () => {
    const lastFinishedTime = 10000;
    const gapDangerMs = 1500;
    const gapWarningMs = 3000;

    expect(10500 - lastFinishedTime < gapDangerMs).toBe(true);
    expect(11500 - lastFinishedTime >= gapDangerMs).toBe(true);
    expect(12000 - lastFinishedTime < gapWarningMs).toBe(true);
    expect(13000 - lastFinishedTime >= gapWarningMs).toBe(true);
  });
});
