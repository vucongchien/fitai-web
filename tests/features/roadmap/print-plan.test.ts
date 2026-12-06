import { describe, expect, it } from "vitest";

import { buildRoadmapPrintHtml } from "@/features/roadmap/model/print-plan";
import type { RoadmapPageData } from "@/shared/roadmap/roadmap-page.types";

import { coreStep } from "../../support/allure-core";

describe("buildRoadmapPrintHtml", () => {
  it("escapes user-controlled text and includes page-break protection", async () => {
    const data: RoadmapPageData = {
      activeWeek: 2,
      weeks: [],
      currentWeekLabel: "Week 2",
      currentWeekDateRange: "Nov 10 - Nov 16",
      contextItems: [],
      currentWeekSessions: [
        {
          id: "s1",
          day: "Mon",
          date: "Nov 10",
          title: "Push <script>alert(1)</script>",
          time: "07:00",
          duration: 45,
          targetRpe: 8,
          muscles: ["Chest", "Triceps"],
          status: "next",
          reasoning: "Focus on progressive overload",
          exercises: [
            { phase: "warmup", name: "Hold", sets: 2, reps: 0, durationSeconds: 45, restSec: 0 },
            { phase: "main", name: "Squat", sets: 3, reps: 8, weightKg: 22.5, restSec: 45 },
          ],
        },
      ],
    };

    const html = await coreStep("Render roadmap print HTML with untrusted script payload", () =>
      buildRoadmapPrintHtml(data),
    );
    await coreStep("Verify HTML escaping and CSS page-break protection", () => {
      expect(html).toContain("Week 2");
      expect(html).toContain("break-inside: avoid");
      expect(html).not.toContain("<script>alert(1)</script>");
      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(html).toContain("2 × 45 sec");
      expect(html).toContain("3 × 8 · 22.5 kg");
    });
    await coreStep("Verify Vietnamese localized duration formatting", () => {
      expect(buildRoadmapPrintHtml(data, { language: "vi" })).toContain("2 × 45 giây");
    });
  });
});
