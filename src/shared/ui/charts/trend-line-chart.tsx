"use client";

import { areaY, defineChart, dot, lineY } from "@tanstack/charts";
import { scaleLinear } from "@tanstack/charts-scales/linear";
import { scalePoint } from "@tanstack/charts-scales/point";
import { tooltip } from "@tanstack/charts/tooltip";
import { Chart } from "@tanstack/react-charts";
import { useMemo, type CSSProperties } from "react";

import { ChartEmpty } from "@/shared/ui/charts/chart-empty";

export interface TrendPoint {
  /** Category label on the x axis, e.g. "Mon" or "08-06". */
  label: string;
  /** `null` marks a day with nothing logged, so it reads as absent rather than zero. */
  value: number | null;
  /** Shown when the point is hovered or focused; charts without it show no tooltip. */
  tooltip?: TrendTooltip;
}

export interface TrendTooltip {
  title: string;
  rows: readonly { label: string; value: string }[];
}

interface TrendChartProps {
  ariaLabel: string;
  emptyMessage?: string;
  height?: number;
  locale?: string;
  seriesLabel?: string;
  /** Horizontal target line, drawn behind the series. */
  reference?: { label: string; value: number };
  yLabel?: string;
}

interface TrendSeries {
  points: readonly TrendPoint[];
  color: string;
  dash?: string;
  fillOpacity?: number;
}

const toneColors = {
  action: "var(--color-action)",
  effort: "var(--color-effort)",
  recovery: "var(--color-recovery)",
};

export function TrendLineChart({
  points,
  tone = "action",
  ...props
}: TrendChartProps & {
  points: readonly TrendPoint[];
  tone?: keyof typeof toneColors;
}) {
  const series = useMemo(
    () => [{ points, color: toneColors[tone], fillOpacity: 0.1 }],
    [points, tone],
  );
  return <TrendLinesChart {...props} series={series} />;
}

export function TrendLinesChart({
  ariaLabel,
  emptyMessage = "No data logged yet.",
  height = 200,
  locale = "en-US",
  seriesLabel = "Logged",
  series,
  reference,
  yLabel,
}: TrendChartProps & { series: readonly TrendSeries[] }) {
  const definition = useMemo(() => {
    const marks = series.flatMap(({ points, color, dash, fillOpacity }) => {
      const logged = points.filter((point) => point.value !== null);
      const lines = [
        lineY(points, {
          stroke: color,
          strokeDasharray: dash,
          strokeWidth: 2.5,
          x: "label",
          y: "value",
        }),
        dot(logged, { fill: color, r: 3.5, x: "label", y: "value" }),
      ];
      return fillOpacity === undefined
        ? lines
        : [areaY(points, { fill: color, fillOpacity, x: "label", y: "value" }), ...lines];
    });

    if (reference && series[0]) {
      // A flat series across every category renders as the dashed target rule.
      marks.unshift(
        lineY(
          series[0].points.map((point) => ({ label: point.label, value: reference.value })),
          {
            stroke: "var(--color-border-strong)",
            strokeDasharray: "4 4",
            strokeWidth: 1.5,
            x: "label",
            y: "value",
          },
        ),
      );
    }

    const hasTooltips = series.some(({ points }) => points.some((point) => point.tooltip));

    return defineChart({
      marks,
      tooltip: hasTooltips
        ? {
            use: tooltip,
            anchor: "point",
            className: "trend-tooltip",
            content: (focused) => {
              const detail = focused
                .map((point) => (point.datum as TrendPoint).tooltip)
                .find(Boolean);
              return detail ? { title: detail.title, rows: detail.rows } : { rows: [] };
            },
          }
        : false,
      x: { scale: () => scalePoint<string>().padding(0.32) },
      y: {
        axis: yLabel ? { label: yLabel } : undefined,
        grid: true,
        nice: true,
        scale: scaleLinear,
      },
    });
  }, [series, reference, yLabel]);

  if (!series.some(({ points }) => points.some(({ value }) => value !== null))) {
    return <ChartEmpty height={height} message={emptyMessage} />;
  }

  return (
    <figure className="chart-figure">
      <div className="chart-frame" style={{ height: `${height}px` }}>
        <Chart ariaLabel={ariaLabel} definition={definition} height={height} />
      </div>
      {reference ? (
        <figcaption className="chart-legend">
          <span
            className="chart-legend__series"
            style={{ "--legend-color": series[0]?.color } as CSSProperties}
          >
            {seriesLabel}
          </span>
          <span className="chart-legend__reference">
            {reference.label} ·{" "}
            <span className="data-value">{reference.value.toLocaleString(locale)}</span>
          </span>
        </figcaption>
      ) : null}
    </figure>
  );
}
