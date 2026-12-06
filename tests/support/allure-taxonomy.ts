import * as allure from "allure-js-commons";
import { beforeEach } from "vitest";

export type AllureLayer = "unit" | "component" | "mobile" | "integration" | "e2e";
export type AllureSeverity = "blocker" | "critical" | "normal" | "minor" | "trivial";

export interface AllureTaxonomy {
  epic: string;
  feature: string;
  story?: string;
  description?: string;
  layer: AllureLayer;
  severity: AllureSeverity;
  tags: string[];
}

interface CoreFileMetadata {
  story: string;
  requirementIds: string[];
  description: string;
  severity?: AllureSeverity;
}

const CORE_FILE_METADATA: Record<string, CoreFileMetadata> = {
  "tests/unit/onnx-decode.test.ts": {
    story: "YOLO26n-pose ONNX Tensor Decoding & Frame Normalization",
    requirementIds: ["AI-POSE-01"],
    description:
      "Verifies 17-keypoint COCO decoding above confidence threshold, SimCC/Heatmap decoding, and planar CHW ImageNet normalization.",
    severity: "blocker",
  },
  "tests/unit/one-euro-filter.test.ts": {
    story: "Adaptive One-Euro Skeleton Post-Processing Filter",
    requirementIds: ["AI-POSE-02"],
    description:
      "Verifies live PoseFilter smoothing inside inference.worker.ts: suppresses static jitter while preserving low latency during fast movement.",
    severity: "critical",
  },
  "tests/unit/pose-metrics.test.ts": {
    story: "Joint Angle, ROM Travel & 5-Step Rep Counter (BR-CC-01)",
    requirementIds: ["BR-CC-01"],
    description:
      "Verifies 3-point joint angle math, flexion/extension ROM %, 70% ROM threshold, early turn-back rejection, and anti-jitter hysteresis.",
    severity: "blocker",
  },
  "tests/unit/formula-engine.test.ts": {
    story: "Formula-Driven Biomechanics AST Interpreter & Sandbox",
    requirementIds: ["AI-RULE-01"],
    description:
      "Compiles and evaluates all 12 v2 exercise formulas while rejecting prototype access, unknown identifiers, and deep recursion.",
    severity: "blocker",
  },
  "tests/unit/edge-referee.test.ts": {
    story: "EdgeRefereeSession v2 Real-Time Exercise Evaluation",
    requirementIds: ["AI-RULE-02"],
    description:
      "Validates Squat depth/lean, Plank timed hold with hip-sag pause, Push-up vertical travel guard, vi/en cues, and 1-3 frame jitter immunity.",
    severity: "blocker",
  },
  "tests/unit/target-tracker.test.ts": {
    story: "Dual-Track Re-ID Primary Athlete Lock (45-Frame Recovery)",
    requirementIds: ["AI-REID-01"],
    description:
      "Verifies IoU tracking plus Cosine Similarity Re-ID to lock the primary user, reject bystanders, and recover identity within 45 frames.",
    severity: "blocker",
  },
  "tests/unit/session-guards.test.ts": {
    story: "Live Workout Safety & Camera Verification Guards",
    requirementIds: ["BR-WL-01", "BR-CC-02"],
    description:
      "Enforces 90/180/240m duration escalations, empty-session cancel prompt, zero-load warning, and <50% tracked-frame unverified camera flag.",
    severity: "blocker",
  },
  "tests/component/workout-summary-flow.test.tsx": {
    story: "Post-Workout Summary Report & Honest Empty/Error Fallback",
    requirementIds: ["UX-WORKOUT-01"],
    description:
      "Verifies post-session report rendering and clean Error state when sessionStorage lacks report data (prevents fabricated metrics).",
    severity: "critical",
  },
  "tests/component/auth-panel.test.tsx": {
    story: "Login, Registration & OTP Verification UI Flow",
    requirementIds: ["AUTH-UI-01"],
    description: "Verifies Login/Register state switching and phone OTP verification transitions.",
    severity: "critical",
  },
  "tests/component/login-actions.test.tsx": {
    story: "OAuth Social Login Popup & Blocked-Popup Redirect Fallback",
    requirementIds: ["AUTH-OAUTH-01"],
    description:
      "Verifies Google/Facebook OAuth popup launch and graceful window.location.assign fallback when browser blocks popups.",
    severity: "critical",
  },
  "tests/unit/auth/forgot-password-flow.test.ts": {
    story: "Multi-Step Forgot Password & Anti-Enumeration Protection",
    requirementIds: ["SEC-AUTH-02"],
    description:
      "Verifies identifier validation, OTP progression, and anti-enumeration behavior when backend rejects unknown accounts.",
    severity: "critical",
  },
  "tests/unit/rpc-single-flight-refresh.test.ts": {
    story: "BFF /rpc Single-Flight Concurrent 401 Token Refresh",
    requirementIds: ["SEC-AUTH-01"],
    description:
      "Ensures concurrent 401 RPC responses coalesce into a single refreshToken call and clear cookies safely on refresh failure.",
    severity: "blocker",
  },
  "tests/unit/proxy-auto-refresh.test.ts": {
    story: "Edge Proxy Auth Guard, Auto-Refresh & Crawler Allowlist",
    requirementIds: ["SEC-AUTH-03"],
    description:
      "Verifies public/crawler allowlist (/robots.txt, /sitemap.xml, /llms.txt), private route redirect to /login, and silent token refresh.",
    severity: "blocker",
  },
  "tests/unit/security-headers.test.ts": {
    story: "Global HTTP Security Headers Policy",
    requirementIds: ["SEC-HDR-01"],
    description: "Verifies global security headers configured in next.config.ts across all routes.",
    severity: "blocker",
  },
  "tests/features/progress/progress-aggregator.test.ts": {
    story: "BMI, Body Composition & Safe Progress Photo URL Validation",
    requirementIds: ["UX-PROG-01", "SEC-XSS-01"],
    description:
      "Verifies BMI classification, lean/fat mass calculation, chronological sorting, and rejection of javascript:/data: photo URLs.",
    severity: "critical",
  },
  "tests/features/progress/progress-components.test.tsx": {
    story: "Interactive Progress Charts, Photo Slider & Consistency Heatmap",
    requirementIds: ["UX-PROG-02"],
    description:
      "Verifies Body Silhouette switching, Weight/Body Fat trend toggles, Before/After slider states, and day inspection in Consistency Heatmap.",
    severity: "critical",
  },
  "tests/features/progress/get-progress-dashboard-data.test.ts": {
    story: "Progress Dashboard Auth Redirect & Honest RPC Error State",
    requirementIds: ["UX-PROG-03"],
    description:
      "Verifies unauthenticated redirect to /login and explicit unavailable state on gRPC failure instead of misleading zero values.",
    severity: "critical",
  },
  "tests/features/roadmap/print-plan.test.ts": {
    story: "Roadmap PDF/Print Export XSS Escaping & Page-Break Protection",
    requirementIds: ["SEC-XSS-02", "UX-PRINT-01"],
    description:
      "Verifies HTML escaping of user-controlled text, CSS break-inside: avoid page-break guards, and localized en/vi formatting.",
    severity: "critical",
  },
  "tests/unit/lab-catalog.test.ts": {
    story: "Biomechanics Lab 12-Exercise Spec & Architecture Guides Schema",
    requirementIds: ["SEO-LAB-01"],
    description:
      "Verifies all 12 Lab exercise specs load without missing fields and 5 architecture guides expose TechArticle schema and FAQs.",
    severity: "normal",
  },
  "tests/component/meal-timeline.test.tsx": {
    story: "Daily 4-Slot Nutrition Timeline & Honest Unlogged State",
    requirementIds: ["UX-NUTRI-01"],
    description:
      "Verifies Breakfast/Lunch/Dinner/Snack slots render clearly and unlogged slots display not-logged instead of fake 0 kcal.",
    severity: "normal",
  },
  "tests/component/log-meal-form.test.tsx": {
    story: "Custom Meal & Calorie Logging Form Interaction",
    requirementIds: ["UX-NUTRI-02"],
    description: "Verifies expandable meal logging trigger, input validation, and submission flow.",
    severity: "normal",
  },
  "tests/unit/nutrition-grpc-actions.test.ts": {
    story: "Nutrition gRPC Summary Aggregation & Meal Submission",
    requirementIds: ["API-NUTRI-01"],
    description:
      "Verifies ConnectRPC NutritionService data aggregation and formatted logMeal payloads.",
    severity: "normal",
  },
  "tests/unit/social/social-workout-sharing.test.ts": {
    story: "Authenticated Workout Sharing to Community Feed",
    requirementIds: ["UX-SOCIAL-01"],
    description:
      "Verifies unauthenticated share attempts fail safely and authenticated shares invoke WorkoutExecutionService.",
    severity: "normal",
  },
  "tests/component/workout/share-workout-modal.test.tsx": {
    story: "Workout Share Modal & Daily +5 FitCoins Reward Guard",
    requirementIds: ["UX-SOCIAL-02"],
    description:
      "Verifies daily +5 FitCoins reward display when unclaimed and hides duplicate coin promises once claimed for the UTC day.",
    severity: "normal",
  },
  "tests/component/social/public-profile-share.test.tsx": {
    story: "Public Profile Sharing via Web Share API & Clipboard Fallback",
    requirementIds: ["UX-SOCIAL-03"],
    description:
      "Verifies Web Share API integration and graceful URL copy fallback when unsupported.",
    severity: "normal",
  },
  "tests/component/duel-arena.test.tsx": {
    story: "1v1 Solo Duel Arena, Live Score & Spectating Mode",
    requirementIds: ["UX-DUEL-01"],
    description:
      "Verifies live duel score rendering, one-click submission, and Spectating Mode while waiting for the rival.",
    severity: "normal",
  },
  "tests/component/solo-duel-submission.test.tsx": {
    story: "Duel Score Lock After Referee Confirmation & Retry Resilience",
    requirementIds: ["UX-DUEL-02"],
    description:
      "Verifies camera stays active until referee confirms score and retries remain available after failed/unacknowledged sends.",
    severity: "normal",
  },
};

const CORE_AI_KEYWORDS = [
  "pose",
  "motion",
  "onnx",
  "biomech",
  "formula",
  "referee",
  "stencil",
  "reid",
  "calibration",
  "combo-tracker",
  "one-euro",
  "frame-sampler",
  "bitmap-sampler",
  "inference-protocol",
  "target-tracker",
  "kameha",
  "haptic",
  "audio-cues",
  "audio-coach",
  "prerecorded-audio",
  "voice-coaching",
  "video-source",
  "workout",
  "live-",
  "camera",
  "exercise",
  "pain",
  "set-confirm",
  "session-flow",
  "session-guards",
  "session-position",
  "use-session-timer",
  "wake-lock",
  "countdown",
  "rest-screen",
  "adhoc",
  "training-load",
  "abort-session",
  "active-session",
  "benchmark-12",
];

const COACHING_KEYWORDS = [
  "roadmap",
  "planning",
  "schedule",
  "onboarding",
  "today",
  "check-in",
  "availability-scheduler",
  "ai-adjustment",
  "coach-status",
  "print-plan",
];

const AUTH_SECURITY_KEYWORDS = [
  "auth",
  "login",
  "otp",
  "password",
  "jwt",
  "proxy",
  "rpc",
  "security",
  "webtransport",
  "subdomain",
  "oauth",
  "allowed-services",
  "route-decision",
];

const NUTRITION_PROGRESS_KEYWORDS = [
  "meal",
  "nutrition",
  "progress",
  "body-summary",
  "profile",
  "injury",
  "training-cards",
  "training-insights",
  "log-metrics",
  "aggregate-nutrition",
  "aggregate-workout",
  "aggregate-day",
  "upload-image",
];

const SOCIAL_GAMIFICATION_KEYWORDS = [
  "solo",
  "duel",
  "challenge",
  "leaderboard",
  "social",
  "community",
  "feed",
  "notification",
  "gamification",
  "coin",
  "shop",
  "badge",
  "achievement",
  "invite",
  "streak",
  "thread-comments",
  "share-workout",
  "share-reward",
  "push-",
];

const ADMIN_PARTNER_KEYWORDS = ["admin", "partner", "brand", "sponsored"];

const BLOCKER_CORE_PATTERNS = [
  "onnx-decode",
  "pose-metrics",
  "formula-engine",
  "edge-referee",
  "target-tracker",
  "session-guards",
  "rpc-single-flight-refresh",
  "proxy-auto-refresh",
  "security-headers",
  "auth-actions",
];

const UPPERCASE_TOKENS = new Set([
  "AI",
  "API",
  "BFF",
  "E2E",
  "GRPC",
  "I18N",
  "JWT",
  "ONNX",
  "OTP",
  "RPC",
  "SEO",
  "UI",
]);

function normalizeRelativePath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, "/");
  const testsIndex = normalized.lastIndexOf("/tests/");
  if (testsIndex >= 0) {
    return normalized.slice(testsIndex + 1);
  }
  return normalized;
}

function detectLayer(relPath: string): AllureLayer {
  if (relPath.startsWith("tests/mobile/")) return "mobile";
  if (relPath.startsWith("tests/component/")) return "component";
  if (relPath.startsWith("tests/integration/")) return "integration";
  if (relPath.startsWith("tests/e2e/")) return "e2e";
  if (relPath.endsWith(".test.tsx")) return "component";
  return "unit";
}

function toTitleCase(slug: string): string {
  return slug
    .replace(/\.(test|spec)\.(ts|tsx)$/, "")
    .split(/[-_/]+/)
    .filter(Boolean)
    .map((part) => {
      const upper = part.toUpperCase();
      if (UPPERCASE_TOKENS.has(upper)) {
        return upper;
      }
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

function hasAnyKeyword(value: string, keywords: readonly string[]): boolean {
  return keywords.some((keyword) => value.includes(keyword));
}

function attachCoreMetadata(relPath: string, base: AllureTaxonomy): AllureTaxonomy {
  const meta = CORE_FILE_METADATA[relPath];
  if (!meta) return base;
  return {
    ...base,
    story: meta.story,
    description: meta.description,
    severity: meta.severity ?? base.severity,
    tags: Array.from(new Set([...base.tags, "key-flow", ...meta.requirementIds])),
  };
}

export function classifyTestFile(filePath: string): AllureTaxonomy {
  const relPath = normalizeRelativePath(filePath);
  const low = relPath.toLowerCase();
  const layer = detectLayer(relPath);
  const fileName = relPath.split("/").pop() ?? relPath;
  const feature = toTitleCase(fileName);
  const isBlocker = hasAnyKeyword(low, BLOCKER_CORE_PATTERNS);

  if (relPath.startsWith("tests/mobile/")) {
    return attachCoreMetadata(relPath, {
      epic: "Mobile Shared (@fitai/mobile)",
      feature,
      layer,
      severity: "normal",
      tags: ["mobile"],
    });
  }

  if (
    low.includes("/social/") ||
    low.includes("/leaderboard/") ||
    low.includes("/solo-match/") ||
    low.includes("/gamification/") ||
    low.includes("share-workout") ||
    low.includes("share-reward")
  ) {
    return attachCoreMetadata(relPath, {
      epic: "Social, Challenge & Gamification",
      feature,
      layer,
      severity: "normal",
      tags: ["social", layer],
    });
  }

  if (low.includes("/partner/") || hasAnyKeyword(low, ADMIN_PARTNER_KEYWORDS)) {
    return attachCoreMetadata(relPath, {
      epic: "Admin & Partner Portal",
      feature,
      layer,
      severity: "normal",
      tags: ["admin-partner", layer],
    });
  }

  if (low.includes("/auth/") || hasAnyKeyword(low, AUTH_SECURITY_KEYWORDS)) {
    return attachCoreMetadata(relPath, {
      epic: "Auth, Security & Transport",
      feature,
      layer,
      severity: isBlocker ? "blocker" : "critical",
      tags: ["core", "security", layer],
    });
  }

  if (low.includes("/progress/") || low.includes("/profile/")) {
    return attachCoreMetadata(relPath, {
      epic: "Nutrition, Profile & Progress",
      feature,
      layer,
      severity: "normal",
      tags: ["nutrition-progress", layer],
    });
  }

  if (low.includes("/roadmap/") || hasAnyKeyword(low, COACHING_KEYWORDS)) {
    return attachCoreMetadata(relPath, {
      epic: "Coaching, Roadmap & Schedule",
      feature,
      layer,
      severity: "critical",
      tags: ["coaching", layer],
    });
  }

  if (hasAnyKeyword(low, CORE_AI_KEYWORDS)) {
    return attachCoreMetadata(relPath, {
      epic: "Core AI Vision & Live Workout",
      feature,
      layer,
      severity: isBlocker ? "blocker" : "critical",
      tags: ["core", "ai-vision", layer],
    });
  }

  if (hasAnyKeyword(low, NUTRITION_PROGRESS_KEYWORDS)) {
    return attachCoreMetadata(relPath, {
      epic: "Nutrition, Profile & Progress",
      feature,
      layer,
      severity: "normal",
      tags: ["nutrition-progress", layer],
    });
  }

  if (hasAnyKeyword(low, SOCIAL_GAMIFICATION_KEYWORDS)) {
    return attachCoreMetadata(relPath, {
      epic: "Social, Challenge & Gamification",
      feature,
      layer,
      severity: "normal",
      tags: ["social", layer],
    });
  }

  return attachCoreMetadata(relPath, {
    epic: "Platform, SEO, i18n & Shared UI",
    feature,
    layer,
    severity: "normal",
    tags: ["platform", layer],
  });
}

export function registerAllureAutoLabels(): void {
  if (process.env.ALLURE !== "1") return;

  beforeEach(async ({ task }) => {
    const filePath = task.file?.filepath;
    if (!filePath) return;

    const taxonomy = classifyTestFile(filePath);
    await allure.epic(taxonomy.epic);
    await allure.feature(taxonomy.feature);
    if (taxonomy.story) {
      await allure.story(taxonomy.story);
    }
    if (taxonomy.description) {
      await allure.description(taxonomy.description);
    }
    await allure.layer(taxonomy.layer);
    await allure.severity(taxonomy.severity);
    await allure.tags(...taxonomy.tags);
  });
}
