import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { classifyTestFile } from "../support/allure-taxonomy";

function collectTestFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectTestFiles(full, out);
    } else if (/\.test\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("Allure test taxonomy classification", () => {
  it("maps core AI, auth, nutrition, social, PDF print, and mobile tests to distinct Epics", () => {
    expect(classifyTestFile("tests/unit/onnx-decode.test.ts")).toMatchObject({
      epic: "Core AI Vision & Live Workout",
      feature: "ONNX Decode",
      story: "YOLO26n-pose ONNX Tensor Decoding & Frame Normalization",
      layer: "unit",
      severity: "blocker",
    });

    expect(
      classifyTestFile("E:\\repo\\tests\\unit\\rpc-single-flight-refresh.test.ts"),
    ).toMatchObject({
      epic: "Auth, Security & Transport",
      feature: "RPC Single Flight Refresh",
      story: "BFF /rpc Single-Flight Concurrent 401 Token Refresh",
      layer: "unit",
      severity: "blocker",
    });

    expect(classifyTestFile("tests/features/roadmap/print-plan.test.ts")).toMatchObject({
      epic: "Coaching, Roadmap & Schedule",
      feature: "Print Plan",
      story: "Roadmap PDF/Print Export XSS Escaping & Page-Break Protection",
      layer: "unit",
      severity: "critical",
    });

    expect(classifyTestFile("tests/component/meal-timeline.test.tsx")).toMatchObject({
      epic: "Nutrition, Profile & Progress",
      feature: "Meal Timeline",
      layer: "component",
    });

    expect(classifyTestFile("tests/unit/social/social-workout-sharing.test.ts")).toMatchObject({
      epic: "Social, Challenge & Gamification",
      feature: "Social Workout Sharing",
      layer: "unit",
    });

    expect(classifyTestFile("tests/component/workout/share-workout-modal.test.tsx")).toMatchObject({
      epic: "Social, Challenge & Gamification",
      feature: "Share Workout Modal",
      layer: "component",
    });

    expect(classifyTestFile("tests/mobile/camera-recovery.test.ts")).toMatchObject({
      epic: "Mobile Shared (@fitai/mobile)",
      layer: "mobile",
      tags: ["mobile"],
    });
  });

  it("assigns a non-empty Epic and Feature across all 8 Epics for every Vitest file", () => {
    const testsRoot = path.resolve(process.cwd(), "tests");
    const files = collectTestFiles(testsRoot);
    expect(files.length).toBeGreaterThan(200);

    const missing = files.filter((file) => {
      const result = classifyTestFile(file);
      return result.epic.length === 0 || result.feature.length === 0;
    });
    expect(missing).toEqual([]);

    const epics = new Set(files.map((file) => classifyTestFile(file).epic));
    expect(epics.size).toBe(8);
  });
});
