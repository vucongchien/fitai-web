import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const isAllureEnabled = process.env.ALLURE === "1";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@fitai/contracts": fileURLToPath(new URL("src/shared/api/gen", import.meta.url)),
      "@fitai/shared": fileURLToPath(new URL("src/shared", import.meta.url)),
      "@": fileURLToPath(new URL("src", import.meta.url)),
      react: fileURLToPath(new URL("node_modules/react", import.meta.url)),
      "react-dom": fileURLToPath(new URL("node_modules/react-dom", import.meta.url)),
      "react-native": fileURLToPath(new URL("tests/mocks/react-native.tsx", import.meta.url)),
      "lucide-react-native": fileURLToPath(
        new URL("apps/mobile/node_modules/lucide-react-native", import.meta.url),
      ),
      "expo-router": fileURLToPath(
        new URL("apps/mobile/node_modules/expo-router", import.meta.url),
      ),
      "@tanstack/react-query": fileURLToPath(
        new URL("node_modules/@tanstack/react-query", import.meta.url),
      ),
      "server-only": fileURLToPath(new URL("tests/mocks/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: isAllureEnabled
      ? ["allure-vitest/setup", "./tests/setup.ts"]
      : ["./tests/setup.ts"],
    reporters: isAllureEnabled
      ? [
          "default",
          ["allure-vitest/reporter", { reportMatchers: false, resultsDir: "allure-results" }],
        ]
      : ["default"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        // Auto-generated protobuf files – never hand-written
        "src/shared/api/gen/**",
        // Server-only infrastructure (Firebase, OTel, push) – no browser runtime
        "src/shared/observability/**",
        "src/shared/push/**",
        // Web Workers – run in Worker context, not jsdom
        "src/**/*.worker.ts",
        // Workout model files that require native browser APIs (camera, audio, AI engines)
        "src/features/workout/model/audio-coach.ts",
        "src/features/workout/model/camera-stream.ts",
        "src/features/workout/model/workout-effects.ts",
        "src/features/workout/model/set-telemetry.ts",
        "src/features/workout/model/*-engine.ts",
        "src/features/workout/model/adhoc-workout.ts",
        // Adhoc workout UI builder – complex interactive flow, covered by e2e
        "src/features/workout/ui/*.tsx",
        // Next.js built-ins & framework files
        "src/**/*.d.ts",
        "src/instrumentation.ts",
        "src/app/**/(loading|error|not-found).{ts,tsx}",
        // Server actions & route handlers – tested via e2e or dedicated unit with mocks
        "src/**/server/**",
        "src/app/api/**",
      ],
      thresholds: {
        // Coverage baseline excludes generated files and platform-only adapters.
        lines: 30,
        functions: 28,
        branches: 28,
        statements: 30,
      },
    },
  },
});
