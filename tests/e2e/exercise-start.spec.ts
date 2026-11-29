import { expect, test } from "@playwright/test";

test("selecting an exercise again starts a fresh workout builder", async ({ page }) => {
  await page.goto("/api/auth/dev-login?target=new");
  await page.goto("/home");

  const start = page.getByRole("link", { name: "Start Exercise" }).first();
  const href = await start.getAttribute("href");
  expect(href).toBeTruthy();
  const params = new URL(href!, "http://localhost").searchParams;
  const exerciseName = params.get("name");
  const exerciseId = params.get("exerciseId");
  expect(exerciseName).toBeTruthy();
  expect(exerciseId).toBeTruthy();

  await start.click();
  await expect(page.getByRole("button", { name: `Delete ${exerciseName}` })).toBeVisible();
  await page.getByRole("button", { name: `Delete ${exerciseName}` }).click();
  await page.getByRole("link", { name: "Back to home" }).click();
  await page.getByRole("link", { name: "Start Exercise" }).first().click();
  await expect(page.getByRole("button", { name: `Delete ${exerciseName}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "Begin session" })).toBeEnabled();

  await page.getByRole("button", { name: `Delete ${exerciseName}` }).click();
  await page.goto(`/search/exercises/${exerciseId}`);
  await page.getByRole("link", { name: "Start Workout With This Exercise" }).click();
  await expect(page.getByRole("button", { name: `Delete ${exerciseName}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "Begin session" })).toBeEnabled();
});
