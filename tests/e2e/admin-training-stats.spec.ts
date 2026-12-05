import { expect, test, type Page } from "@playwright/test";

const app = process.env.ADMIN_E2E_BASE_URL;
const admin = {
  identifier: process.env.ADMIN_E2E_ADMIN_IDENTIFIER ?? "",
  password: process.env.ADMIN_E2E_ADMIN_PASSWORD ?? "",
};
const member = {
  identifier: process.env.ADMIN_E2E_MEMBER_IDENTIFIER ?? "",
  password: process.env.ADMIN_E2E_MEMBER_PASSWORD ?? "",
};

async function logIn(page: Page, credentials: typeof admin) {
  await page.goto(`${app}/login`);
  await page.locator('input[name="identifier"]').fill(credentials.identifier);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
}

async function selectRange(page: Page, days: 7 | 30) {
  await page.getByRole("radio", { name: `${days} days` }).check({ force: true });
  await expect(page.locator("#training-stats-day option")).toHaveCount(days);
}

test.beforeEach(async ({}, testInfo) => {
  test.skip(!app, "requires ADMIN_E2E_BASE_URL for a frontend connected to a seeded backend");
  test.skip(testInfo.project.name !== "chromium", "admin console is desktop-only");
});

test("admin sees training statistics with exercise names across range switches", async ({
  page,
}) => {
  test.skip(!admin.identifier || !admin.password, "requires an admin test account");
  await logIn(page, admin);
  await page.goto(`${app}/admin/insights/training`);
  await expect(page.getByRole("region", { name: "Completion rate" })).toBeVisible();

  // Rapid switching used to exhaust the gateway rate limit with one name lookup per exercise.
  for (const days of [30, 7, 30] as const) {
    await selectRange(page, days);
  }

  const top = page.getByRole("region", { name: "Top exercises by plays" });
  await expect(top.getByText("Could not load exercise names.")).toHaveCount(0);
  const rows = top.getByRole("listitem");
  if ((await rows.count()) > 0) {
    await expect(rows.first().getByRole("link")).toHaveAttribute("href", /^\/admin\/exercises\//);
  }
});

test("members cannot open training statistics", async ({ page }) => {
  test.skip(!member.identifier || !member.password, "requires a member test account");
  await logIn(page, member);
  await page.goto(`${app}/admin/insights/training`);
  await expect(page.getByRole("heading", { name: "Access Denied" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Completion rate" })).toHaveCount(0);
});
