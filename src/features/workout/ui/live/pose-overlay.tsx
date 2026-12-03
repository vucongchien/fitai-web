"use client";

import { useCallback, useRef } from "react";

import { KEYPOINT_NAMES, SKELETON_EDGES } from "@/features/workout/domain/pose-metrics";
import type { Pose } from "@/features/workout/domain/pose-metrics";

// Maps v2 biomechanical error codes to relevant COCO-17 joint indices
const ERROR_KEYPOINT_MAP: Record<string, number[]> = {
  // Hips, Spine & Torso alignment
  ERR_HIP_SAG_ANGLE: [5, 6, 11, 12, 15, 16],
  ERR_HIP_PIKE_ANGLE: [5, 6, 11, 12, 15, 16],
  ERR_LATERAL_HIP_SAG: [5, 6, 11, 12, 15, 16],
  ERR_HIP_DISTANCE_FROM_BENCH: [9, 10, 11, 12],
  ERR_HIP_LIFT_CLEARANCE: [11, 12, 15, 16],
  ERR_INSUFFICIENT_HIP_DROP: [5, 6, 11, 12],
  ERR_INSUFFICIENT_HIP_LIFT: [5, 6, 11, 12],
  ERR_LUMBAR_HYPEREXTENSION: [5, 6, 11, 12, 13, 14],
  ERR_TORSO_FORWARD_LEAN: [5, 6, 11, 12],
  ERR_TORSO_LEAN_ANGLE: [5, 6, 11, 12],
  ERR_TORSO_SWAY_ANGLE: [5, 6, 11, 12],
  ERR_TORSO_LATERAL_TILT: [5, 6, 11, 12],
  ERR_TORSO_TWIST_DEVIATION: [5, 6, 11, 12],
  ERR_SITUP_PEAK_ANGLE: [5, 6, 11, 12],
  ERR_VERTICAL_BODY_DROP: [5, 6, 11, 12],
  ERR_INSUFFICIENT_BODY_DROP: [5, 6, 11, 12],
  ERR_STANDING_CHEAT_POSTURE: [5, 6, 11, 12, 13, 14],

  // Arms, Shoulders & Elbows
  ERR_ARM_ELEVATION_HEIGHT: [5, 6, 7, 8, 9, 10],
  ERR_ARM_OVERHEAD_REACH: [5, 6, 9, 10],
  ERR_ARM_SYMMETRY_DIFF: [5, 6, 9, 10],
  ERR_BENT_ARM_CHEAT: [5, 6, 7, 8, 9, 10],
  ERR_ELBOW_FLARE_ANGLE: [5, 6, 7, 8, 11, 12],
  ERR_EXCESSIVE_ELBOW_DEPTH: [5, 6, 7, 8, 9, 10],
  ERR_FOREARM_ELBOW_TOO_FLAT: [5, 6, 7, 8, 9, 10],
  ERR_FOREARM_ELBOW_TOO_STRAIGHT: [5, 6, 7, 8, 9, 10],

  // Knees, Legs & Feet
  ERR_SQUAT_DEPTH: [11, 12, 13, 14, 15, 16],
  ERR_INCORRECT_DEPTH: [11, 12, 13, 14],
  ERR_KNEE_OVER_TOE_RATIO: [13, 14, 15, 16],
  ERR_KNEE_VALGUS_RATIO: [13, 14, 15, 16],
  ERR_KNEE_FLEXION_CHEAT: [11, 12, 13, 14, 15, 16],
  ERR_KNEE_STRAIGHTNESS: [11, 12, 13, 14, 15, 16],
  ERR_LEG_STRAIGHTNESS: [11, 12, 13, 14, 15, 16],
  ERR_LEG_SPREAD_RATIO: [15, 16],
  ERR_INSUFFICIENT_LEG_HEIGHT: [11, 12, 15, 16],
  ERR_STANDING_LEG_KNEE_ANGLE: [11, 12, 13, 14, 15, 16],
  ERR_FOOT_PLACEMENT_TOO_CLOSE: [11, 12, 13, 14, 15, 16],
  ERR_FOOT_PLACEMENT_TOO_FAR: [11, 12, 13, 14, 15, 16],
  ERR_KNEE_ELBOW_CLEARANCE: [7, 8, 13, 14],

  // Neck
  ERR_NECK_STRAIN_ANGLE: [0, 3, 4, 5, 6],
};

function resolveErrorJointIndices(rawCode: string): number[] | undefined {
  const key = rawCode.trim();
  const normalized = key
    .toLowerCase()
    .replace(/^err_/, "")
    .replace(/_(too_low|too_high|too_acute|too_obtuse)$/, "");
  return (
    ERROR_KEYPOINT_MAP[key] ??
    ERROR_KEYPOINT_MAP[key.toLowerCase()] ??
    ERROR_KEYPOINT_MAP[normalized] ??
    ERROR_KEYPOINT_MAP[`ERR_${normalized.toUpperCase()}`]
  );
}

/** Minimum visual hold duration for errors (1.2 seconds) so athletes have time to notice */
const ERROR_HOLD_MS = 1200;

export function PoseOverlay({
  activeErrors = [],
  alert,
  mirrored,
  pose,
  sourceHeight,
  sourceWidth,
}: {
  pose: Pose | null;
  sourceWidth: number;
  sourceHeight: number;
  mirrored?: boolean;
  alert?: boolean;
  activeErrors?: string[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const errorTimestampsRef = useRef<Map<string, number>>(new Map());

  const drawSkeleton = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) {
        return;
      }
      canvasRef.current = canvas;
      const context = canvas.getContext("2d");
      if (!context) {
        return;
      }

      const now = Date.now();
      for (const err of activeErrors) {
        errorTimestampsRef.current.set(err, now);
      }

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = window.devicePixelRatio || 1;
      if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
        canvas.width = width * ratio;
        canvas.height = height * ratio;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      const isPortrait = height > width;
      const fallbackWidth = isPortrait ? 720 : 1280;
      const fallbackHeight = isPortrait ? 1280 : 720;

      const effectiveSourceWidth =
        pose?.sourceWidth && pose.sourceWidth > 0
          ? pose.sourceWidth
          : sourceWidth > 0
            ? sourceWidth
            : fallbackWidth;
      const effectiveSourceHeight =
        pose?.sourceHeight && pose.sourceHeight > 0
          ? pose.sourceHeight
          : sourceHeight > 0
            ? sourceHeight
            : fallbackHeight;

      if (!pose) {
        return;
      }

      const scale = Math.min(width / effectiveSourceWidth, height / effectiveSourceHeight);
      const offsetX = (width - effectiveSourceWidth * scale) / 2;
      const offsetY = (height - effectiveSourceHeight * scale) / 2;
      const project = (x: number, y: number) => {
        const px = x * scale + offsetX;
        return { x: mirrored ? width - px : px, y: y * scale + offsetY };
      };

      const MIN_DRAW_SCORE = 0.2;

      // Clean up expired errors and extract currently active ones within the 1.2s persistence window
      const validErrors: string[] = [];
      errorTimestampsRef.current.forEach((timestamp, code) => {
        if (now - timestamp <= ERROR_HOLD_MS) {
          validErrors.push(code);
        } else {
          errorTimestampsRef.current.delete(code);
        }
      });

      // Build set of joints that have an active error
      const errorJoints = new Set<number>();
      for (const err of validErrors) {
        const mapped = resolveErrorJointIndices(err);
        if (mapped) {
          for (const idx of mapped) {
            errorJoints.add(idx);
          }
        }
      }
      const fallbackAlert = alert && errorJoints.size === 0;

      // 1. Draw 17-keypoint skeleton edges with Targeted Color Coding
      for (const [from, to] of SKELETON_EDGES) {
        const idxA = KEYPOINT_NAMES.indexOf(from);
        const idxB = KEYPOINT_NAMES.indexOf(to);
        const a = pose.keypoints[idxA];
        const b = pose.keypoints[idxB];
        if (!a || !b || a.score < MIN_DRAW_SCORE || b.score < MIN_DRAW_SCORE) {
          continue;
        }
        const start = project(a.x, a.y);
        const end = project(b.x, b.y);
        const edgeScore = (a.score + b.score) / 2;
        const opacity = Math.min(1, Math.max(0.6, edgeScore));

        const isBoneError = fallbackAlert || (errorJoints.has(idxA) && errorJoints.has(idxB));
        const isBoneWarning = !isBoneError && (errorJoints.has(idxA) || errorJoints.has(idxB));

        // 3-tier colors: Red (Danger Error) | Amber (Warning) | Neon Green (Clean form)
        const strokeStyle = isBoneError
          ? `rgba(255, 60, 60, ${opacity})`
          : isBoneWarning
            ? `rgba(255, 165, 0, ${opacity})`
            : `rgba(0, 255, 170, ${opacity})`;

        context.strokeStyle = strokeStyle;
        context.lineWidth = isBoneError ? 5 : 4;
        context.beginPath();
        context.moveTo(start.x, start.y);
        context.lineTo(end.x, end.y);
        context.stroke();
      }

      // 2. Draw 17 keypoint joint nodes (Targeted Glowing Circles)
      for (let i = 0; i < pose.keypoints.length; i++) {
        const point = pose.keypoints[i]!;
        if (point.score < MIN_DRAW_SCORE) {
          continue;
        }
        const projected = project(point.x, point.y);
        const opacity = Math.min(1, Math.max(0.7, point.score));

        const isJointError = fallbackAlert || errorJoints.has(i);
        const strokeStyle = isJointError
          ? `rgba(255, 60, 60, ${opacity})`
          : `rgba(0, 255, 170, ${opacity})`;

        // Outer colored stroke ring (larger if error for emphasis)
        context.beginPath();
        context.arc(projected.x, projected.y, isJointError ? 9 : 7, 0, Math.PI * 2);
        context.lineWidth = isJointError ? 3.5 : 2.5;
        context.strokeStyle = strokeStyle;
        context.stroke();

        // Inner glowing node (Red if error, White if normal)
        context.beginPath();
        context.arc(projected.x, projected.y, 4, 0, Math.PI * 2);
        context.fillStyle = isJointError
          ? `rgba(255, 80, 80, ${opacity})`
          : `rgba(255, 255, 255, ${opacity})`;
        context.fill();
      }
    },
    [activeErrors, alert, mirrored, pose, sourceHeight, sourceWidth],
  );

  return (
    <canvas
      aria-hidden="true"
      className="pose-overlay absolute inset-0 w-full h-full pointer-events-none z-10"
      ref={drawSkeleton}
    />
  );
}
