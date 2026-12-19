import Image from "next/image";

import { cn } from "@/shared/lib/cn";

type CircularProgressTone = "action" | "effort" | "recovery";

interface CircularProgressProps {
  /** Accessible sentence carrying the real reading, e.g. "1,420 of 2,050 kcal logged". */
  ariaLabel: string;
  /** Sits at the centre of the ring. The value itself reads below it. */
  artworkSrc: string;
  max: number;
  tone?: CircularProgressTone;
  value: number;
}

import { DEFAULT_RADIUS, computeCircularProgress, toPercentage } from "./use-circular-progress";

export { toPercentage };

// Use an SVG arc because the chart library only provides Cartesian marks.
export function CircularProgress({
  ariaLabel,
  artworkSrc,
  max,
  tone = "action",
  value,
}: CircularProgressProps) {
  const { circumference, hasTarget, percentage, strokeDashoffset } = computeCircularProgress(
    value,
    max,
    DEFAULT_RADIUS,
  );

  return (
    <div className={cn("progress-ring", `progress-ring--${tone}`)}>
      <svg aria-label={ariaLabel} role="img" viewBox="0 0 120 120">
        <circle className="progress-ring__track" cx="60" cy="60" r={DEFAULT_RADIUS} />
        {hasTarget && percentage > 0 ? (
          <circle
            className="progress-ring__value"
            cx="60"
            cy="60"
            r={DEFAULT_RADIUS}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        ) : null}
      </svg>

      <Image
        alt=""
        className="progress-ring__artwork pointer-events-none select-none"
        draggable={false}
        fetchPriority="high"
        height={192}
        loading="eager"
        src={artworkSrc}
        unoptimized
        width={192}
      />
    </div>
  );
}
