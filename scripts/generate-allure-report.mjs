import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const ALLURE_CLI = path.join(ROOT, "node_modules", "allure", "cli.js");
const RESULTS_DIR = path.join(ROOT, "allure-results");
const REPORTS_DIR = path.join(ROOT, "reports");
const HISTORY_FILE = path.join(REPORTS_DIR, "allure-history.jsonl");
const TEMP_CLASSIC_HISTORY = path.join(REPORTS_DIR, ".allure-classic-history.tmp.jsonl");
const AWESOME_DIR = path.join(REPORTS_DIR, "allure-report");
const CLASSIC_DIR = path.join(REPORTS_DIR, "allure-classic");

function runAllure(args) {
  execFileSync(process.execPath, [ALLURE_CLI, ...args], {
    cwd: ROOT,
    stdio: "inherit",
  });
}

function main() {
  if (!fs.existsSync(RESULTS_DIR)) {
    process.stderr.write("allure-results directory not found. Run pnpm test:allure first.\n");
    process.exit(1);
  }

  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const reportName = process.env.ALLURE_REPORT_NAME || "FITAI Web Test Report";
  const hasPriorHistory = fs.existsSync(HISTORY_FILE);
  if (hasPriorHistory) {
    fs.copyFileSync(HISTORY_FILE, TEMP_CLASSIC_HISTORY);
  }

  // Allure awesome reads prior history and appends one entry for this run.
  runAllure([
    "awesome",
    RESULTS_DIR,
    "--output",
    AWESOME_DIR,
    "--report-name",
    reportName,
    "--group-by",
    "epic,feature,story",
    "--single-file",
    "--history-path",
    HISTORY_FILE,
  ]);

  try {
    const classicHistoryArgs = hasPriorHistory ? ["--history-path", TEMP_CLASSIC_HISTORY] : [];
    runAllure([
      "classic",
      RESULTS_DIR,
      "--output",
      CLASSIC_DIR,
      "--report-name",
      `${reportName} (Classic)`,
      "--single-file",
      ...classicHistoryArgs,
    ]);
  } finally {
    fs.rmSync(TEMP_CLASSIC_HISTORY, { force: true });
  }

  process.stdout.write(`\nAllure Awesome report: ${path.join(AWESOME_DIR, "index.html")}\n`);
  process.stdout.write(`Allure Classic report: ${path.join(CLASSIC_DIR, "index.html")}\n`);
}

main();
