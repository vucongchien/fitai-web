import { defineConfig, devices } from "@playwright/test";

const isAllureEnabled = process.env.ALLURE === "1";
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const skipWebServer = process.env.PLAYWRIGHT_NO_WEBSERVER === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 180000,
  expect: {
    timeout: 60000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: isAllureEnabled
    ? [["list"], ["allure-playwright", { resultsDir: "allure-results" }]]
    : process.env.CI
      ? [["list"], ["html", { open: "never" }]]
      : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: skipWebServer
    ? undefined
    : {
        command: "pnpm dev",
        url: baseURL,
        timeout: 120000,
        reuseExistingServer: !process.env.CI,
      },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
