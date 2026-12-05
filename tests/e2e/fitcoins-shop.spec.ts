import { expect, test } from "@playwright/test";

const authorId = process.env.FITAI_SHOP_AUTHOR;
const viewerId = process.env.FITAI_SHOP_VIEWER;
const base = process.env.FITAI_SHOP_WEB_URL ?? "http://localhost:3000";

test.skip(!authorId || !viewerId, "Requires the local Shop browser fixture from gym-companion");

test("redeems and renders the owner's latest frame for another user", async ({ browser }) => {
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

    const remote = await viewer.newPage();
    await remote.goto(`${base}/community`);
    const post = remote.locator("article").filter({ hasText: "Local FitCoins smoke test" });
    await expect(post).toBeVisible();
    await expect(post.locator('[data-avatar-frame="relay"]')).toHaveCount(0);

    const frame = shop.locator("article").filter({ hasText: "Relay avatar frame" });
    await shop.route(
      /\/[^/]+\.GamificationService\/RedeemShopItem$/u,
      async (route) => {
        const response = await route.fetch();
        if (!response.ok()) throw new Error(`The first redemption returned ${response.status()}`);
        await route.abort("failed");
      },
      { times: 1 },
    );
    await frame.getByRole("button", { name: "Redeem", exact: true }).click();
    await frame.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(shop.getByText(/The result could not be confirmed/)).toBeVisible();
    await shop.reload();
    await frame.getByRole("button", { name: "Check redemption", exact: true }).click();
    await expect(shop.getByText("Reward redeemed.", { exact: true })).toBeVisible();
    await expect(shop.getByText("50 FitCoins", { exact: true }).first()).toBeVisible();
    await frame.getByRole("button", { name: "Equip", exact: true }).click();
    await expect(frame.getByText("Equipped", { exact: true })).toBeVisible();

    const authorFeed = await author.newPage();
    await authorFeed.goto(`${base}/community`);
    const composer = authorFeed.getByRole("button", { name: "What's new?" });
    const authorPost = authorFeed
      .locator("article")
      .filter({ hasText: "Local FitCoins smoke test" });
    await expect(composer.locator('[data-avatar-frame="relay"]')).toHaveText("MA");
    await expect(authorPost.locator('[data-avatar-frame="relay"]')).toHaveText("MA");
    await authorFeed.getByRole("button", { name: "Post", exact: true }).click();
    const dialog = authorFeed.getByRole("dialog", { name: "Create Post" });
    await expect(dialog.locator('[data-avatar-frame="relay"]')).toHaveText("MA");
    await dialog.getByRole("button", { name: "Close" }).click();
    await authorPost.getByRole("link", { name: "Local FitCoins smoke test" }).click();
    await expect(authorFeed).toHaveURL(/\/community\/posts\/shop-check-post$/);
    await expect(
      authorFeed
        .getByRole("link", { name: "Minh Anh's profile" })
        .locator('[data-avatar-frame="relay"]'),
    ).toHaveText("MA");

    await remote.bringToFront();
    await remote.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(post.locator('[data-avatar-frame="relay"]')).toBeVisible();
    await post
      .getByRole("link", { name: /profile/i })
      .first()
      .click();
    await expect(remote.getByRole("heading", { name: "Minh Anh" })).toBeVisible();
    await expect(remote.locator('[data-avatar-frame="relay"]').first()).toBeVisible();

    await remote.goto(`${base}/challenge/shop-check-match/result`);
    const opponent = remote.getByRole("heading", { name: "Minh Anh" });
    await expect(opponent.locator('[data-avatar-frame="relay"]')).toBeVisible();
    await frame.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(frame.getByRole("button", { name: "Equip", exact: true })).toBeEnabled();

    await remote.bringToFront();
    await remote.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(opponent.locator('[data-avatar-frame="relay"]')).toHaveCount(0);

    const inventoryTab = await author.newPage();
    await inventoryTab.goto(`${base}/shop`);
    const remoteFreeze = inventoryTab.locator("article").filter({ hasText: "Streak Freeze" });
    await expect(remoteFreeze.getByRole("button", { name: "Redeem", exact: true })).toBeEnabled();

    const freeze = shop.locator("article").filter({ hasText: "Streak Freeze" });
    await freeze.getByRole("button", { name: "Redeem", exact: true }).click();
    await freeze.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(freeze.getByText("You have one", { exact: true })).toBeVisible();
    await expect(shop.getByText("20 FitCoins", { exact: true })).toBeVisible();
    await inventoryTab.bringToFront();
    await inventoryTab.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(remoteFreeze.getByText("You have one", { exact: true })).toBeVisible();
    await expect(inventoryTab.getByText("20 FitCoins", { exact: true })).toBeVisible();
  } finally {
    await Promise.all([author.close(), viewer.close()]);
  }
});
