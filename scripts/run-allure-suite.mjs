import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

import spawn from "cross-spawn";

const ROOT = process.cwd();
const RESULTS_DIR = path.join(ROOT, "allure-results");
const COVERAGE_SUMMARY_FILE = path.join(ROOT, "coverage", "coverage-summary.json");

function readPackageVersions() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  return {
    next: pkg.dependencies?.next ?? "unknown",
    react: pkg.dependencies?.react ?? "unknown",
    vitest: pkg.devDependencies?.vitest ?? "unknown",
    playwright: pkg.devDependencies?.["@playwright/test"] ?? "unknown",
  };
}

function readGitInfo() {
  try {
    const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim();
    const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd: ROOT,
      encoding: "utf8",
    }).trim();
    return { branch, commit };
  } catch {
    return { branch: "unknown", commit: "unknown" };
  }
}

function readCoverageEnvLines() {
  if (!fs.existsSync(COVERAGE_SUMMARY_FILE)) {
    return [];
  }
  try {
    const summary = JSON.parse(fs.readFileSync(COVERAGE_SUMMARY_FILE, "utf8"));
    const total = summary.total;
    if (!total) return [];
    return [
      `Coverage.Scope=Web src/ (Vitest V8)`,
      `Coverage.Lines=${total.lines?.pct ?? 0}% (${total.lines?.covered ?? 0}/${total.lines?.total ?? 0})`,
      `Coverage.Branches=${total.branches?.pct ?? 0}% (${total.branches?.covered ?? 0}/${total.branches?.total ?? 0})`,
      `Coverage.Functions=${total.functions?.pct ?? 0}% (${total.functions?.covered ?? 0}/${total.functions?.total ?? 0})`,
      `Coverage.Statements=${total.statements?.pct ?? 0}% (${total.statements?.covered ?? 0}/${total.statements?.total ?? 0})`,
    ];
  } catch {
    return [];
  }
}

function writeAllureMetadata() {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const versions = readPackageVersions();
  const git = readGitInfo();

  const envLines = [
    `Project=FITAI Web (fitai-web)`,
    `Scope=Web Only (excludes tests/mobile/**)`,
    `Next.js=${versions.next}`,
    `React=${versions.react}`,
    `Vitest=${versions.vitest}`,
    `Playwright=${versions.playwright}`,
    `Node=${process.version}`,
    `OS=${os.platform()} ${os.release()} (${os.arch()})`,
    `Branch=${git.branch}`,
    `Commit=${git.commit}`,
    ...readCoverageEnvLines(),
  ];
  fs.writeFileSync(path.join(RESULTS_DIR, "environment.properties"), `${envLines.join("\n")}\n`);

  const categories = [
    {
      name: "Skipped Local Media Benchmarks",
      matchedStatuses: ["skipped"],
    },
    {
      name: "Assertion / Product Defects",
      matchedStatuses: ["failed"],
    },
    {
      name: "Test Runtime / Infrastructure Errors",
      matchedStatuses: ["broken"],
    },
  ];
  fs.writeFileSync(
    path.join(RESULTS_DIR, "categories.json"),
    `${JSON.stringify(categories, null, 2)}\n`,
  );
}

function runCommand(command, args, extraEnv) {
  const res = spawn.sync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
  return res.status ?? 1;
}

function main() {
  const args = process.argv.slice(2);
  const withSmoke = args.includes("--with-smoke");
  const withCoverage = args.includes("--with-coverage");
  const keepResults = args.includes("--keep-results");

  if (!keepResults) {
    fs.rmSync(RESULTS_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  const vitestArgs = [
    "vitest",
    "run",
    "--exclude",
    "tests/mobile/**",
    "--maxWorkers=4",
    "--testTimeout=20000",
  ];
  if (withCoverage) {
    vitestArgs.push("--coverage", "--coverage.reporter=json-summary", "--coverage.reporter=html");
  }

  const vitestStatus = runCommand("pnpm", vitestArgs, { ALLURE: "1" });
  if (vitestStatus !== 0) {
    writeAllureMetadata();
    process.exit(vitestStatus);
  }

  if (withSmoke) {
    const smokeStatus = runCommand(
      "pnpm",
      ["exec", "playwright", "test", "tests/e2e/public-smoke.spec.ts", "--project=chromium"],
      { ALLURE: "1" },
    );
    writeAllureMetadata();
    if (smokeStatus !== 0) {
      process.exit(smokeStatus);
    }
    return;
  }

  writeAllureMetadata();
}

main();
