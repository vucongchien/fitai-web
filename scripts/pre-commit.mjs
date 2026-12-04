import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import crossSpawn from "cross-spawn";

const spawnSync = crossSpawn.sync;
const CWD = process.cwd();
const VITEST_OUTPUT_FILE = path.join(CWD, ".vitest-precommit-temp.json");
const isAll = process.argv.includes("--all");
let stepIndex = 0;
let filesFromIndex = false;
let totalSteps = 0;

function cleanAnsi(str) {
  return str ? str.replace(/\u001B\[[0-9;]*[a-zA-Z]/g, "") : "";
}

function printHeader(title) {
  stepIndex += 1;
  process.stdout.write(`\n[PRE-COMMIT] ${stepIndex}/${totalSteps} ${title}...\n`);
}

function printPass(title, durationMs) {
  const duration = (durationMs / 1000).toFixed(1);
  process.stdout.write(`[PASS] ${title} (${duration}s)\n`);
}

function printSkip(title, reason) {
  process.stdout.write(`[SKIP] ${title} (${reason})\n`);
}

function printFailAndExit(title, cleanErrorMessage) {
  process.stderr.write(`\n[FAIL] Pre-commit blocked at: ${title}\n`);
  process.stderr.write("--------------------------------------------------\n");
  process.stderr.write(cleanErrorMessage.trim() + "\n");
  process.stderr.write("--------------------------------------------------\n");
  process.stderr.write("Fix the error above and re-try committing.\n\n");
  process.exit(1);
}

function getChangedFiles() {
  if (isAll) return [];

  // Check staged files first (git pre-commit hook runs on staged files)
  const staged = spawnSync("git", ["diff", "--cached", "--name-only", "--diff-filter=ACMR"], {
    shell: false,
    cwd: CWD,
    encoding: "utf-8",
  });

  let files = (staged.stdout || "")
    .split("\n")
    .map((f) => f.trim().replace(/\\/g, "/"))
    .filter(Boolean);

  filesFromIndex = files.length > 0;

  // If no staged files (e.g. running `pnpm precommit` directly in terminal), check working tree
  if (files.length === 0) {
    const workingTree = spawnSync("git", ["diff", "--name-only", "--diff-filter=ACMR", "HEAD"], {
      shell: false,
      cwd: CWD,
      encoding: "utf-8",
    });
    files = (workingTree.stdout || "")
      .split("\n")
      .map((f) => f.trim().replace(/\\/g, "/"))
      .filter(Boolean);
  }

  return files;
}

// 0. SKILLS & ARCHITECTURE AUDIT (Zero-useEffect, React 19 rules, RSC hygiene, barrel imports)
function runSkillsAudit() {
  printHeader("Running Skills & Architecture Audit");
  const start = Date.now();

  const res = spawnSync("node", ["scripts/audit-skills.mjs"], {
    shell: false,
    cwd: CWD,
    encoding: "utf-8",
  });

  if (res.status !== 0) {
    const raw = cleanAnsi((res.stderr || "") + (res.stdout || ""));
    printFailAndExit("skills-audit", raw || "Skills & Architecture audit failed.");
  }

  printPass("skills-audit", Date.now() - start);
}

// 0b. COMMENT POLICY AUDIT (AGENTS.md Rule 5: Lazy write comment in code)
function runCommentsAudit() {
  printHeader("Running Comments Policy Audit (No verbose/redundant comments)");
  const start = Date.now();

  const res = spawnSync("node", ["scripts/audit-comments.mjs", isAll ? "--all" : "--staged"], {
    shell: false,
    cwd: CWD,
    encoding: "utf-8",
  });

  if (res.status !== 0) {
    const raw = cleanAnsi((res.stderr || "") + (res.stdout || ""));
    printFailAndExit("comments-audit", raw || "Comment policy audit failed. Xóa comment đi!");
  }

  printPass("comments-audit", Date.now() - start);
}

// 0c. I18N AUDIT (message parity, placeholders, provided namespaces)
function runI18nAudit() {
  printHeader("Running i18n Messages Audit");
  const start = Date.now();

  const res = spawnSync("node", ["scripts/audit-i18n.mjs"], {
    shell: false,
    cwd: CWD,
    encoding: "utf-8",
  });

  if (res.status !== 0) {
    const raw = cleanAnsi((res.stderr || "") + (res.stdout || ""));
    printFailAndExit("i18n-audit", raw || "i18n messages audit failed.");
  }

  printPass("i18n-audit", Date.now() - start);
}

// 0d. FORMAT CHECK (same oxfmt rules as CI, on staged content so CRLF checkouts pass)
const FORMAT_EXT = /\.(c|m)?(j|t)sx?$|\.(jsonc?|css|md|ya?ml)$/;

function isFormatIgnored(file) {
  const patterns = fs
    .readFileSync(path.join(CWD, ".oxfmtignore"), "utf-8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  return patterns.some((pattern) => {
    const source = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replaceAll("*", "[^/]+");
    return pattern.endsWith("/") ? new RegExp(`^${source}`).test(file) : file === pattern;
  });
}

function runFormatCheck(changedFiles) {
  printHeader("Running Format Check (oxfmt)");
  const start = Date.now();

  if (isAll) {
    printSkip("format", "--all relies on `pnpm format:check` in CI");
    return;
  }
  const files = changedFiles.filter(
    (f) =>
      FORMAT_EXT.test(f) &&
      !f.endsWith("pnpm-lock.yaml") &&
      fs.existsSync(path.join(CWD, f)) &&
      !isFormatIgnored(f),
  );
  if (files.length === 0) {
    printSkip("format", "no staged formattable files");
    return;
  }

  const unformatted = files.filter((file) => {
    const source = filesFromIndex
      ? spawnSync("git", ["show", `:${file}`], { cwd: CWD, encoding: "utf-8" }).stdout
      : fs.readFileSync(path.join(CWD, file), "utf-8").replace(/\r\n/g, "\n");
    const res = spawnSync("pnpm", ["exec", "oxfmt", "--stdin-filepath", file], {
      shell: false,
      cwd: CWD,
      encoding: "utf-8",
      input: source,
    });
    return res.status !== 0 || res.stdout !== source;
  });

  if (unformatted.length > 0) {
    printFailAndExit(
      "format",
      `${unformatted.map((f) => `  ${f}`).join("\n")}\n\nRun: pnpm exec oxfmt ${unformatted.join(" ")}`,
    );
  }
  printPass("format", Date.now() - start);
}

// 1. LINT STEP (Runs only on changed JS/TS files)
function runLint(changedFiles) {
  printHeader("Running Lint (oxlint)");
  const start = Date.now();

  let targetArgs = ["."];
  if (!isAll) {
    const lintFiles = changedFiles.filter(
      (f) =>
        /\.(jsx?|tsx?|mjs|cjs)$/.test(f) &&
        fs.existsSync(path.join(CWD, f)) &&
        !f.startsWith("src/shared/api/gen/"),
    );
    if (lintFiles.length === 0) {
      printSkip("lint", "no staged JS/TS files");
      return;
    }
    if (lintFiles.join(" ").length > 3000) {
      targetArgs = ["."];
    } else {
      targetArgs = lintFiles;
    }
  }

  const res = spawnSync(
    "pnpm",
    ["exec", "oxlint", "-f", "agent", "--nextjs-plugin", "--quiet", ...targetArgs],
    {
      shell: false,
      cwd: CWD,
      encoding: "utf-8",
    },
  );

  if (res.status !== 0) {
    const raw = cleanAnsi((res.stdout || "") + (res.stderr || ""));
    const lines = raw
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("warning") && !l.includes("Finished in"));

    const errorLines = lines.length > 0 ? lines : raw.split("\n").filter(Boolean);
    const condensed = errorLines.slice(0, 25).join("\n");
    printFailAndExit("lint", condensed);
  }

  printPass("lint", Date.now() - start);
}

// 2. TEST STEP (Runs only related tests using vitest dependency graph)
function cleanVitestFailure(rawMsg) {
  if (!rawMsg) return "";
  let msg = cleanAnsi(rawMsg);

  // Remove testing-library full DOM dumps (massive token waste for LLMs)
  msg = msg.replace(/Ignored nodes:[\s\S]*?<\/body>/gi, "");
  msg = msg.replace(/<body>[\s\S]*?<\/body>/gi, "");

  const rawLines = msg.split("\n").map((l) => l.trimEnd());
  const errorLines = [];
  const locationLines = [];

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("at ")) {
      if (
        !line.includes("node_modules") &&
        !line.includes("node:") &&
        !line.includes("@vitest") &&
        !line.includes("chunk-artifact.js") &&
        !line.includes("<anonymous>") &&
        (line.includes("tests/") ||
          line.includes("tests\\") ||
          line.includes("src/") ||
          line.includes("src\\"))
      ) {
        const cleanLoc = line
          .replace(/.*[\\/](tests[\\/].*?|src[\\/].*?)(:\d+:\d+).*/, "$1$2")
          .trim();
        const finalLoc = cleanLoc.startsWith("at ") ? cleanLoc : `at ${cleanLoc}`;
        if (!locationLines.includes(finalLoc)) {
          locationLines.push(finalLoc);
        }
      }
    } else if (trimmed) {
      errorLines.push(line);
    }
  }

  const result = [];
  result.push(...errorLines.slice(0, 10));
  if (locationLines.length > 0) {
    result.push(`  Locations: ${locationLines.slice(0, 2).join(" | ")}`);
  }
  return result.join("\n");
}

function runTest(changedFiles) {
  printHeader("Running Tests (vitest)");
  const start = Date.now();

  let testArgs = ["run", "--reporter=json", `--outputFile=${VITEST_OUTPUT_FILE}`];

  if (!isAll) {
    const testableFiles = changedFiles.filter(
      (f) => /\.(jsx?|tsx?)$/.test(f) && fs.existsSync(path.join(CWD, f)),
    );
    if (testableFiles.length === 0) {
      printSkip("test", "no code changes");
      return;
    }
    if (testableFiles.join(" ").length > 3000) {
      testArgs = ["run", "--reporter=json", `--outputFile=${VITEST_OUTPUT_FILE}`];
    } else {
      // vitest related runs only tests affected by the changed files
      testArgs = [
        "related",
        ...testableFiles,
        "--run",
        "--passWithNoTests",
        "--reporter=json",
        `--outputFile=${VITEST_OUTPUT_FILE}`,
      ];
    }
  }

  try {
    if (fs.existsSync(VITEST_OUTPUT_FILE)) {
      fs.unlinkSync(VITEST_OUTPUT_FILE);
    }
  } catch {}

  const res = spawnSync(
    "pnpm",
    ["exec", "vitest", ...testArgs, `--maxWorkers=${process.env.VITEST_MAX_WORKERS ?? "2"}`],
    {
      shell: false,
      cwd: CWD,
      encoding: "utf-8",
      maxBuffer: 16 * 1024 * 1024,
    },
  );

  let formattedErrors = null;

  if (fs.existsSync(VITEST_OUTPUT_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(VITEST_OUTPUT_FILE, "utf-8"));
      const failedSuites = (data.testResults || []).filter(
        (s) =>
          s.status === "failed" || (s.assertionResults || []).some((a) => a.status === "failed"),
      );

      if (failedSuites.length > 0) {
        const out = [];
        let failCount = 0;

        for (const suite of failedSuites) {
          const relPath = path.relative(CWD, suite.name).replace(/\\/g, "/");
          const failedTests = (suite.assertionResults || []).filter((t) => t.status === "failed");
          if (failedTests.length === 0) {
            out.push(`FAIL: ${relPath}`, cleanVitestFailure(suite.message ?? "Suite did not run."));
            continue;
          }

          out.push(`FAIL: ${relPath}`);
          for (const t of failedTests) {
            failCount++;
            const testName = [...(t.ancestorTitles || []), t.title].filter(Boolean).join(" > ");
            out.push(`  - ${testName}`);
            for (const fMsg of t.failureMessages || []) {
              const cleaned = cleanVitestFailure(fMsg);
              if (cleaned) {
                out.push(
                  cleaned
                    .split("\n")
                    .map((l) => `    ${l}`)
                    .join("\n"),
                );
              }
            }
          }
        }

        out.push(
          `\nTest Summary: ${failCount} failed, ${data.numPassedTests ?? 0} passed, ${data.numTotalTests ?? 0} total`,
        );
        formattedErrors = out.join("\n");
      }
    } catch {}

    try {
      fs.unlinkSync(VITEST_OUTPUT_FILE);
    } catch {}
  }

  if (res.status !== 0) {
    if (formattedErrors) {
      printFailAndExit("test", formattedErrors);
    }

    const reason = res.error?.message ?? (res.signal ? `Vitest exited on ${res.signal}.` : "");
    const raw = cleanAnsi([reason, res.stdout, res.stderr].filter(Boolean).join("\n"));
    const fallbackLines = raw
      .split("\n")
      .filter(
        (l) =>
          !l.includes("node_modules") &&
          !l.includes("chunk-artifact.js") &&
          !l.includes("JSON report written"),
      )
      .slice(0, 25)
      .join("\n");
    printFailAndExit(
      "test",
      fallbackLines ||
        res.error?.message ||
        `Vitest exited with status ${res.status}, signal ${res.signal}.`,
    );
  }

  printPass("test", Date.now() - start);
}

// 3. TYPECHECK STEP (Runs only when TypeScript files or configs change)
function runTypecheck(changedFiles) {
  printHeader("Running Type-check (tsc)");
  const start = Date.now();

  if (!isAll) {
    const hasTsChanges = changedFiles.some(
      (f) => /\.(tsx?|d\.ts)$/.test(f) || f === "tsconfig.json" || f === "package.json",
    );
    if (!hasTsChanges) {
      printSkip("type-check", "no TypeScript changes");
      return;
    }
  }

  const res = spawnSync("pnpm", ["exec", "tsc", "--noEmit", "--pretty", "false"], {
    shell: false,
    cwd: CWD,
    encoding: "utf-8",
  });

  if (res.status !== 0) {
    const raw = cleanAnsi((res.stdout || "") + (res.stderr || ""));
    const errorLines = raw
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.includes(": error TS") || l.includes("error TS"));

    const displayLines = errorLines.length > 0 ? errorLines : raw.split("\n").filter(Boolean);
    const count = displayLines.length;
    const condensed = displayLines.slice(0, 25).join("\n");
    const note = count > 25 ? `\n... and ${count - 25} more type errors.` : "";

    printFailAndExit("type-check", condensed + note);
  }

  printPass("type-check", Date.now() - start);
}

// 4. BUILD STEP (Runs only when production app files or build configs change)
function runBuild(changedFiles) {
  printHeader("Running Production Build (next build)");
  const start = Date.now();

  if (process.env.SKIP_BUILD === "1" || process.env.FAST === "1") {
    printSkip("build", "skipped via SKIP_BUILD=1");
    return;
  }

  if (!isAll) {
    const hasAppChanges = changedFiles.some((f) => {
      if (f.startsWith("src/")) return true;
      if (f.startsWith("public/")) return true;
      if (/^(next\.config|tailwind\.config|postcss\.config|package\.json)/.test(f)) return true;
      return false;
    });

    if (!hasAppChanges) {
      printSkip("build", "no production/app code changed");
      return;
    }
  }

  // 1. Copy ort assets first (required by next build)
  const ortRes = spawnSync("node", ["scripts/copy-ort-assets.mjs"], {
    shell: false,
    cwd: CWD,
    encoding: "utf-8",
  });
  if (ortRes.status !== 0) {
    const raw = cleanAnsi((ortRes.stderr || "") + (ortRes.stdout || ""));
    printFailAndExit("build", raw || "Failed to copy ONNX runtime assets");
  }

  // 2. Run next build
  const res = spawnSync("pnpm", ["exec", "next", "build"], {
    shell: false,
    cwd: CWD,
    encoding: "utf-8",
  });

  if (res.status !== 0) {
    const raw = cleanAnsi((res.stderr || "") + (res.stdout || ""));
    const lines = raw.split("\n");
    const filtered = lines.filter((l) => {
      const trimmed = l.trim();
      if (!trimmed) return false;
      if (trimmed.includes("Next.js ")) return false;
      if (trimmed.includes("Creating an optimized production build")) return false;
      if (trimmed.includes("[copy-ort-assets]")) return false;
      return true;
    });

    const condensed = (filtered.length > 0 ? filtered : lines).slice(0, 30).join("\n");
    printFailAndExit("build", condensed);
  }

  printPass("build", Date.now() - start);
}

// MAIN PIPELINE
function main() {
  const totalStart = Date.now();
  process.stdout.write("Starting pre-commit checks\n");

  const changedFiles = getChangedFiles();
  if (!isAll && changedFiles.length === 0) {
    process.stdout.write("[PASS] No changed files detected to check.\n\n");
    process.exit(0);
  }

  const checks = [
    runSkillsAudit,
    runCommentsAudit,
    runI18nAudit,
    () => runFormatCheck(changedFiles),
    () => runLint(changedFiles),
    () => runTest(changedFiles),
    () => runTypecheck(changedFiles),
    () => runBuild(changedFiles),
  ];
  totalSteps = checks.length;
  for (const check of checks) check();

  const totalTime = ((Date.now() - totalStart) / 1000).toFixed(1);
  process.stdout.write(`\nAll pre-commit checks passed (${totalTime}s). Proceeding to commit.\n\n`);
  process.exit(0);
}

main();
