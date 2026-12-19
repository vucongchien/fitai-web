import { expect, type Page } from "@playwright/test";

export const member = {
  identifier: process.env.E2E_MEMBER_IDENTIFIER ?? "",
  password: process.env.E2E_MEMBER_PASSWORD ?? "",
};

export const hasMemberAccount = Boolean(member.identifier && member.password);

export async function logInAsMember(page: Page) {
  await page.goto("/login");
  await page.locator('input[name="identifier"]').fill(member.identifier);
  await page.locator('input[name="password"]').fill(member.password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
}
