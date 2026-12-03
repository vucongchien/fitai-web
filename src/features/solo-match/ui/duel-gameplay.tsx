import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import type { useSoloDuel } from "@/features/solo-match/model/use-solo-duel";
import { DuelComboOverlay } from "@/features/solo-match/ui/duel-combo-overlay";
import { DuelParticleCanvas } from "@/features/solo-match/ui/duel-particle-canvas";
import { DuelRepGauge } from "@/features/solo-match/ui/duel-rep-gauge";
import { CameraStage } from "@/features/workout/ui/live/camera-stage";
import { PoseStencilOverlay } from "@/features/workout/ui/live/pose-stencil-overlay";

type DuelGameplayProps = Pick<ReturnType<typeof useSoloDuel>, "camera" | "liveState" | "pose"> & {
  isAligned: boolean;
  match: SoloMatchSummary;
  onAligned: () => void;
  recommendedCameraAngle: string;
  waiting: boolean;
};

export function DuelGameplay({
  camera,
  isAligned,
  liveState,
  match,
  onAligned,
  pose,
  recommendedCameraAngle,
  waiting,
}: DuelGameplayProps) {
  return (
    <div
      aria-hidden={waiting || undefined}
      inert={waiting}
      data-testid="duel-camera-preview"
      className={
        waiting
          ? "pointer-events-none absolute size-px overflow-hidden opacity-0"
          : "live-screen__media relative w-full h-full rounded-[var(--radius-hero)] overflow-hidden bg-black shadow-lg"
      }
    >
      <CameraStage
        activeErrors={liveState.detectedErrors}
        alert={liveState.detectedErrors.length > 0}
        mirrored={camera.facingMode === "user"}
        onFlip={camera.flip}
        pose={pose}
        state={camera.state}
        videoRef={camera.videoRef}
      >
        {/* Stance Silhouette Guidance: Helps user step into frame and align posture before/during set */}
        {!waiting && !isAligned ? (
          <PoseStencilOverlay
            exerciseId={match.exerciseId || "push_up"}
            exerciseName={match.exerciseName}
            onAlignedLock={onAligned}
            onSkip={onAligned}
            pose={pose}
            recommendedAngle={recommendedCameraAngle}
          />
        ) : null}

        {/* Live Rep / Form Progress Gauge */}
        {!waiting ? (
          <>
            <DuelRepGauge
              challengeType={match.challengeType}
              currentAngle={liveState.currentAngle}
              exerciseId={match.exerciseId || "push_up"}
              lastRepConfirmedAtMs={liveState.lastRepConfirmedAtMs}
              myFormScore={liveState.myFormScore}
            />

            {/* Combo Streak & Milestone Celebrations */}
            <DuelComboOverlay
              comboStreak={liveState.comboStreak}
              lastMilestone={liveState.lastMilestone}
              lastRepConfirmedAtMs={liveState.lastRepConfirmedAtMs}
            />

            {/* Hybrid 2D Canvas Particle Burst */}
            <DuelParticleCanvas
              lastMilestone={liveState.lastMilestone}
              lastRepConfirmedAtMs={liveState.lastRepConfirmedAtMs}
              myValue={liveState.myValue}
              opponentValue={liveState.opponentValue}
            />
          </>
        ) : null}
      </CameraStage>
    </div>
  );
}
