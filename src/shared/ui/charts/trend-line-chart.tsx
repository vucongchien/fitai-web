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
  /** Y axis hugs the data instead of starting at zero. */
  fitDomain?: boolean;
}

function fittedDomain(values: readonly number[]): [number, number] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.25, 1);
  return [Math.floor(lo - pad), Math.ceil(hi + pad)];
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
  // An area fill always reaches down to zero, so a fitted axis drops it.
  const series = useMemo(
    () => [{ points, color: toneColors[tone], fillOpacity: props.fitDomain ? undefined : 0.1 }],
    [points, tone, props.fitDomain],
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
  fitDomain = false,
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
    const loggedValues = series.flatMap(({ points }) =>
      points.flatMap((point) => (point.value === null ? [] : [point.value])),
    );
    if (reference) {
      loggedValues.push(reference.value);
    }
    const yScale =
      fitDomain && loggedValues.length > 0
        ? scaleLinear().domain(fittedDomain(loggedValues))
        : scaleLinear;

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
        scale: yScale,
      },
    });
  }, [series, reference, yLabel, fitDomain]);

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
