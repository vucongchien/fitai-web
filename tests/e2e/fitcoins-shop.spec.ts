import { expect, test } from "@playwright/test";

const authorId = process.env.FITAI_SHOP_AUTHOR;
const viewerId = process.env.FITAI_SHOP_VIEWER;
const base = process.env.FITAI_SHOP_WEB_URL ?? "http://localhost:3000";

test.skip(!authorId || !viewerId, "Requires the local Shop browser fixture from gym-companion");

test("redeems streak freeze idempotently and syncs balance across tabs", async ({ browser }) => {
  const author = await browser.newContext();
  const viewer = await browser.newContext();
  try {
    await Promise.all([
      author.addCookies([
        { name: "fitai_access_token", value: "shop-check-a", url: base },
        { name: "fitai_user_id", value: authorId!, url: base },
      ]),
      viewer.addCookies([
        { name: "fitai_access_token", value: "shop-check-b", url: base },
        { name: "fitai_user_id", value: viewerId!, url: base },
      ]),
    ]);
    const shop = await author.newPage();
    await shop.goto(`${base}/home`);
    await shop.getByRole("link", { name: /Open FitCoins Shop/ }).click();
    await expect(shop).toHaveURL(/\/shop$/);

    const inventoryTab = await author.newPage();
    await inventoryTab.goto(`${base}/shop`);
    const remoteFreeze = inventoryTab.locator("article").filter({ hasText: "Streak Freeze" });
    await expect(remoteFreeze.getByRole("button", { name: "Redeem", exact: true })).toBeEnabled();

    const freeze = shop.locator("article").filter({ hasText: "Streak Freeze" });
    await shop.route(
      /\/[^/]+\.GamificationService\/RedeemShopItem$/u,
      async (route) => {
        const response = await route.fetch();
        if (!response.ok()) throw new Error(`The first redemption returned ${response.status()}`);
        await route.abort("failed");
      },
      { times: 1 },
    );
    await freeze.getByRole("button", { name: "Redeem", exact: true }).click();
    await freeze.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(shop.getByText(/The result could not be confirmed/)).toBeVisible();
    await shop.reload();
    await freeze.getByRole("button", { name: "Check redemption", exact: true }).click();
    await expect(shop.getByText("Reward redeemed.", { exact: true })).toBeVisible();
    await expect(freeze.getByRole("button", { name: "You have one", exact: true })).toBeDisabled();
    await expect(shop.getByText("70 FitCoins", { exact: true }).first()).toBeVisible();

    await inventoryTab.bringToFront();
    await inventoryTab.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      remoteFreeze.getByRole("button", { name: "You have one", exact: true }),
    ).toBeDisabled();
    await expect(inventoryTab.getByText("70 FitCoins", { exact: true }).first()).toBeVisible();

    const lowBalance = await viewer.newPage();
    await lowBalance.goto(`${base}/shop`);
    await expect(lowBalance.getByText("Not enough FitCoins", { exact: true })).toBeVisible();
    await expect(lowBalance.getByRole("button", { name: "Redeem", exact: true })).toBeDisabled();
  } finally {
    await Promise.all([author.close(), viewer.close()]);
  }
});
