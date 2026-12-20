"use client";

import "@/app/globals.css";
import { useState } from "react";

import type { LiveExercise } from "@/features/workout/model/live-session.types";
import { ActiveExerciseScreen } from "@/features/workout/ui/live/active-exercise-screen";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

const DEMO_EXERCISE: LiveExercise = {
  exerciseId: "demo-squat",
  name: "Bodyweight Squat",
  hasAiSupported: true,
  targetSets: 3,
  targetReps: 12,
  targetWeightKg: 0,
  isWeighted: false,
  durationSeconds: 0,
  instructions: [
    "Stand with your feet shoulder-width apart and toes slightly turned out.",
    "Lower your hips back and down as if sitting into a chair, keeping your chest up.",
    "Drive through your heels to return to the starting position.",
  ],
  formCues: ["Keep knees aligned with toes", "Maintain neutral spine"],
  breathingCue: "Inhale on the way down, exhale as you stand up.",
  commonMistakes: ["Knees caving inward", "Rounding the lower back"],
  images: ["/images/exercises/squat-demo.png"],
  videoUrl: "",
  equipment: Equipment.UNSPECIFIED,
  phase: "main",
  restSetSec: 45,
  restExerciseSec: 60,
  targetRpe: 7,
  notes: "",
};

export default function TestLiveWorkoutUiPage() {
  const [cameraActive, setCameraActive] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [reps, setReps] = useState(5);

  return (
    <div className="relative">
      <div className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-lg border bg-background/90 px-3 py-1.5 text-xs shadow-md backdrop-blur">
        <span className="font-medium text-muted-foreground">Preview:</span>
        <button
          className="rounded bg-primary px-2 py-1 font-medium text-primary-foreground"
          onClick={() => setCameraActive((prev) => !prev)}
          type="button"
        >
          {cameraActive ? "Switch to Image Mode" : "Switch to Camera Mode"}
        </button>
      </div>

      <ActiveExerciseScreen
        cameraActive={cameraActive}
        cameraSlot={
          <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-sm text-zinc-300">
            Camera Canvas Preview (3fr)
          </div>
        }
        currentSet={1}
        exercise={DEMO_EXERCISE}
        onAddTime={() => {}}
        onBack={() => {}}
        onDone={() => setReps((r) => (r >= 12 ? 0 : r + 1))}
        onOpenGuide={() => {}}
        onReportPain={() => {}}
        onToggleCamera={() => setCameraActive((prev) => !prev)}
        onToggleFullscreen={() => {}}
        onToggleVoice={() => setVoiceOn((prev) => !prev)}
        recommendedAngle="Side 45°"
        repCount={reps}
        secondsLeft={30}
        totalSets={3}
        voiceOn={voiceOn}
      />
    </div>
  );
}
