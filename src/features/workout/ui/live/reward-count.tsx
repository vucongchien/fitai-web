"use client";

import { useLocale } from "next-intl";
import { useCallback, useMemo } from "react";

export function RewardCount({
  delay = 0,
  duration = 900,
  from = 0,
  prefix = "",
  value,
}: {
  delay?: number;
  duration?: number;
  from?: number;
  prefix?: string;
  value: number | null;
}) {
  const locale = useLocale();
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const finalText = value === null ? "—" : `${prefix}${numberFormat.format(value)}`;
  const animate = useCallback(
    (node: HTMLSpanElement | null) => {
      if (!node) return;
      node.textContent = finalText;
      if (value === null || value <= from || duration <= 0 || typeof matchMedia !== "function")
        return;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)");
      if (reduced.matches) return;

      node.textContent = `${prefix}${numberFormat.format(from)}`;
      const start = performance.now() + delay;
      let frame = requestAnimationFrame(tick);
      let shown = from;

      function tick(now: number) {
        if (!node || value === null) return;
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        if (reduced.matches || t === 1) {
          node.textContent = finalText;
          return;
        }
        const next = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
        if (next !== shown) {
          node.textContent = `${prefix}${numberFormat.format(next)}`;
          shown = next;
        }
        frame = requestAnimationFrame(tick);
      }

      return () => cancelAnimationFrame(frame);
    },
    [delay, duration, finalText, from, prefix, value],
  );

  return (
    <>
      <span aria-hidden="true" ref={animate}>
        {finalText}
      </span>
      <span className="sr-only">{finalText}</span>
    </>
  );
}
