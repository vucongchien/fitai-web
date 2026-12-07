"use client";

import { Sparkle, Zap } from "lucide-react";
import { useCallback } from "react";

import styles from "./workout-completion-rewards.module.css";

const tokens = [0, 1, 2] as const;
const flightDuration = 760;

function center(element: Element) {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function WorkoutRewardFlight({ kind }: { kind: "xp" | "coins" }) {
  const startFlight = useCallback(
    (layer: HTMLSpanElement | null) => {
      if (!layer || typeof layer.animate !== "function" || typeof matchMedia !== "function") return;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)");
      if (reduced.matches) return;

      const scene = layer.closest("[data-reward-scene]");
      const source = scene?.querySelector(`[data-reward-origin="${kind}"]`);
      const target = scene?.querySelector(`[data-reward-target="${kind}"]`);
      const sparkle = layer.querySelector("[data-reward-impact]");
      if (!source || !target || !sparkle) return;

      const animations: Animation[] = [];
      const frameId = requestAnimationFrame(() => {
        const bounds = layer.getBoundingClientRect();
        const start = center(source);
        const end = center(target);
        const x = start.x - bounds.left;
        const y = start.y - bounds.top;
        const targetX = end.x - bounds.left;
        const targetY = end.y - bounds.top;
        const dx = targetX - x;
        const dy = targetY - y;
        const bend = kind === "xp" ? -42 : 34;
        const delay = kind === "xp" ? 140 : 280;
        const translate = (left: number, top: number) => `translate3d(${left}px, ${top}px, 0)`;

        animations.push(
          ...Array.from(layer.querySelectorAll("[data-reward-token]"), (token, index) => {
            const spread = bend + (index - 1) * 18;
            return token.animate(
              [
                {
                  opacity: 0,
                  transform: `${translate(x, y)} rotate(-30deg) scale(0.55)`,
                  offset: 0,
                },
                {
                  opacity: 1,
                  transform: `${translate(x + spread * 0.26, y + 8)} rotate(-18deg) scale(0.9)`,
                  offset: 0.16,
                  easing: "cubic-bezier(0.16, 1, 0.3, 1)",
                },
                {
                  opacity: 1,
                  transform: `${translate(x + dx * 0.42 + spread, y + dy * 0.45)} rotate(22deg) scale(1.15)`,
                  offset: 0.61,
                  easing: "cubic-bezier(0.55, 0, 0.82, 0.5)",
                },
                {
                  opacity: 1,
                  transform: `${translate(targetX + spread * 0.21, targetY - 16)} rotate(58deg) scale(0.75)`,
                  offset: 0.87,
                },
                {
                  opacity: 0,
                  transform: `${translate(targetX, targetY)} rotate(90deg) scale(0.24)`,
                  offset: 1,
                },
              ],
              { duration: flightDuration, delay: delay + index * 88 },
            );
          }),
        );

        const impactDelay = delay + flightDuration - 95;
        const impact = translate(targetX, targetY);
        animations.push(
          sparkle.animate(
            [
              { opacity: 0, transform: `${impact} rotate(-23deg) scale(0.35)` },
              { opacity: 1, transform: `${impact} rotate(9deg) scale(1.3)`, offset: 0.36 },
              {
                opacity: 0,
                transform: `${translate(targetX + 7, targetY - 10)} rotate(23deg) scale(1.65)`,
              },
            ],
            { duration: 360, delay: impactDelay, easing: "ease-out" },
          ),
          target.animate(
            [
              { transform: "scale(1)" },
              { transform: "scale(1.23)", offset: 0.3 },
              { transform: "scale(0.95)", offset: 0.68 },
              { transform: "scale(1)" },
            ],
            { duration: 360, delay: impactDelay, easing: "ease-out" },
          ),
        );
      });

      const cancel = () => {
        cancelAnimationFrame(frameId);
        animations.forEach((animation) => animation.cancel());
      };
      window.addEventListener("resize", cancel, { once: true });
      reduced.addEventListener("change", cancel, { once: true });
      return () => {
        cancel();
        window.removeEventListener("resize", cancel);
        reduced.removeEventListener("change", cancel);
      };
    },
    [kind],
  );

  return (
    <span aria-hidden="true" className={styles.flight} data-kind={kind} ref={startFlight}>
      {tokens.map((token) => (
        <span className={styles.token} data-reward-token key={token}>
          <Zap size={12} strokeWidth={3} />
        </span>
      ))}
      <span className={styles.impact} data-reward-impact>
        <Sparkle size={23} fill="currentColor" strokeWidth={1.25} />
      </span>
    </span>
  );
}
