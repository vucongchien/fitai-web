# Voice Dialogue Locale Audio Test Plan

## Table of Contents

1. [Scope](#1-scope)
2. [Test Scenarios](#2-test-scenarios)
3. [Verification Commands](#3-verification-commands)

## 1. Scope

Verifies that dialogue audio URLs (`.mp3`) and coaching cues resolve strictly according to the active user locale (`vi` vs `en`) across:

- `src/shared/motion/rule-parser.ts` (`extractLocalizedStyleEntry`, `resolveDialogue`)
- `src/features/workout/model/use-live-workout-effects.ts` (`resolveVoiceFeedbackCue`)
- `src/features/workout/ui/live/live-workout.tsx` (passes `useLocale()` into workout effects, TTS fallback, and rep/second count audio)
- `src/features/solo-match/ui/duel-arena-view.tsx` (passes `useLocale()` into `useSoloDuel`)

## 2. Test Scenarios

| ID     | Scenario                                                                          | Expected Result                                                                                     |
| ------ | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| VDL-01 | Resolve `ERR_SQUAT_DEPTH` with `locale="vi"` and `style="normal"`                 | Returns Vietnamese text and `/dialogue_audio/squat/vi/ERR_SQUAT_DEPTH_warning_normal.mp3`           |
| VDL-02 | Resolve `ERR_SQUAT_DEPTH` with `locale="en"` and `style="normal"`                 | Returns English text and `/dialogue_audio/squat/en/ERR_SQUAT_DEPTH_warning_normal.mp3`              |
| VDL-03 | Resolve `ERR_SQUAT_DEPTH` danger severity with `locale="en"` and `style="strict"` | Returns `/dialogue_audio/squat/en/ERR_SQUAT_DEPTH_danger_strict.mp3`                                |
| VDL-04 | All 12 canonical dialogue JSON files across `vi` & `en` and all styles            | Every rule `error_code` resolves to a non-empty comment and a locale-matching `.mp3` URL            |
| VDL-05 | Localized entry contains only `url` (with whitespace) and empty `text`            | `extractLocalizedStyleEntry` trims and returns the `url` without falling back to the other language |

## 3. Verification Commands

- `pnpm test tests/unit/voice-coaching-dialogues.test.ts`
- `pnpm typecheck`
