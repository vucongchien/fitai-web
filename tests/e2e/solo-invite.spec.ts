import { randomUUID } from "node:crypto";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const app = process.env.SOLO_INVITE_BASE_URL;
const gateway = process.env.SOLO_INVITE_GATEWAY_URL;

test.use({
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
});

async function registerAthlete(request: APIRequestContext, fullName: string) {
  const identifier = `solo-${randomUUID()}@example.com`;
  const password = `Aa1!${randomUUID()}`;
  const response = await request.post(
    `${gateway}/contracts.generic.auth.v1.service.AuthService/Register`,
    {
      data: { identifier, password, fullName },
      headers: { "Connect-Protocol-Version": "1" },
    },
  );
  expect(response.ok(), `register test athlete returned ${response.status()}`).toBe(true);
  return { identifier, password };
}

async function logIn(page: Page, credentials: Awaited<ReturnType<typeof registerAthlete>>) {
  await page.locator('input[name="identifier"]').fill(credentials.identifier);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
}

async function linkFollowing(
  request: APIRequestContext,
  hostPage: Page,
  guest: Awaited<ReturnType<typeof registerAthlete>>,
) {
  const login = await request.post(
    `${gateway}/contracts.generic.auth.v1.service.AuthService/Login`,
    {
      data: guest,
      headers: { "Connect-Protocol-Version": "1" },
    },
  );
  expect(login.ok()).toBe(true);
  const { userId } = await login.json();
  const cookies = await hostPage.context().cookies();
  const token = cookies.find((cookie) => cookie.name === "fitai_access_token");
  if (!token) throw new Error("Host has no authenticated session");
  const authHeaders = { Authorization: `Bearer ${token.value}`, "Connect-Protocol-Version": "1" };
  const follow = await request.post(
    `${gateway}/contracts.supporting.social.v1.service.SocialService/FollowUser`,
    {
      data: { followingId: userId },
      headers: authHeaders,
    },
  );
  expect(follow.ok()).toBe(true);
  await expect
    .poll(
      async () => {
        const list = await request.post(
          `${gateway}/contracts.supporting.social.v1.service.SocialService/GetFollowing`,
          { data: {}, headers: authHeaders },
        );
        if (!list.ok()) return false;
        const { following } = await list.json();
        return Boolean(
          following?.some(
            (athlete: { userId: string; fullName: string }) =>
              athlete.userId === userId && athlete.fullName === "Solo Guest",
          ),
        );
      },
      { timeout: 20_000 },
    )
    .toBe(true);
}

test("an invitation brings signed-in athletes to the same live arena", async ({
  browser,
  page,
  request,
}, testInfo) => {
  test.skip(!app || !gateway, "requires isolated Solo Invite frontend and gateway URLs");
  test.skip(testInfo.project.name !== "chromium", "this test supplies its own mobile receiver");
  const host = await registerAthlete(request, "Solo Host");
  const guest = await registerAthlete(request, "Solo Guest");
  const receiverContext = await browser.newContext({
    permissions: ["camera"],
    viewport: { height: 844, width: 390 },
  });

  try {
    await page.context().grantPermissions(["camera"]);
    await page.goto(`${app}/login`);
    await logIn(page, host);
    await linkFollowing(request, page, guest);
    await page.goto(`${app}/challenge`);
    await page.getByRole("link", { name: "Invite a friend" }).click();
    await page.getByLabel("Send in FITAI (optional)").selectOption({ label: "Solo Guest" });
    const createResponse = page.waitForResponse((response) =>
      response.url().endsWith("/CreateInvite"),
    );
    const runtimeResponse = page.waitForResponse((response) =>
      response.url().endsWith("/ort/ort-wasm-simd-threaded.jsep.wasm"),
    );
    await page.getByRole("button", { name: "Create invitation" }).click();
    expect((await runtimeResponse).ok()).toBe(true);
    const created = await createResponse;
    const headers = created.headers();
    await testInfo.attach("create-invite-transport", {
      body: JSON.stringify({
        status: created.status(),
        contentType: headers["content-type"],
        contentEncoding: headers["content-encoding"],
        bodyBytes: await created.body().then(
          (body) => body.length,
          (error: Error) => error.message,
        ),
      }),
      contentType: "application/json",
    });
    const inviteField = page.getByRole("textbox", { name: "Invitation link" });
    await expect(inviteField).toHaveValue(/\/challenge\/invite\/[A-Z2-9]{8}$/, { timeout: 12_000 });
    const link = await inviteField.inputValue();
    await expect(page.getByText("Invitation queued for delivery.")).toBeVisible();
    await testInfo.attach("sender-invite-lobby", {
      path: await capture(page, testInfo.outputPath("sender-desktop.png")),
      contentType: "image/png",
    });
    await page.goto(`${app}/challenge`);

    const receiver = await receiverContext.newPage();
    await receiver.goto(link);
    await expect(receiver.getByRole("heading", { name: "A one-on-one challenge" })).toBeVisible();
    await testInfo.attach("receiver-mobile-preview", {
      path: await capture(receiver, testInfo.outputPath("receiver-mobile.png")),
      contentType: "image/png",
    });
    await receiver.getByRole("link", { name: "Sign in to accept" }).click();
    await logIn(receiver, guest);
    await expect(receiver).toHaveURL(link);
    const guestToken = (await receiverContext.cookies()).find(
      (cookie) => cookie.name === "fitai_access_token",
    );
    if (!guestToken) throw new Error("Guest has no authenticated session");
    await expect
      .poll(
        async () => {
          const response = await request.post(
            `${gateway}/contracts.generic.notification.v1.service.NotificationService/ListNotifications`,
            {
              data: { limit: 20 },
              headers: {
                Authorization: `Bearer ${guestToken.value}`,
                "Connect-Protocol-Version": "1",
              },
            },
          );
          if (!response.ok()) return response.status();
          const { notifications } = await response.json();
          return (
            notifications?.filter(
              (item: { data?: Record<string, string> }) =>
                item.data?.type === "SOLO_INVITE" && item.data.url === new URL(link).pathname,
            ).length ?? 0
          );
        },
        { timeout: 20_000 },
      )
      .toBe(1);
    await receiver.getByRole("button", { name: "Accept challenge" }).click();
    await expect(receiver).toHaveURL(/\/challenge\/[a-f0-9-]{36}$/);
    await expect(receiver.getByRole("heading", { name: "Waiting for Solo Host" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(receiver.getByTestId("duel-versus-hud")).toHaveCount(0);
    const checkIn = receiver.getByTestId("duel-check-in");
    await expect(checkIn.getByText("Solo Guest", { exact: true })).toBeVisible();
    await expect(checkIn.getByText("Solo Host", { exact: true })).toBeVisible();
    const preview = receiver.getByTestId("duel-camera-preview");
    await expect(preview).toHaveCSS("opacity", "0");
    await testInfo.attach("receiver-waiting-in-arena", {
      path: await capture(receiver, testInfo.outputPath("arena-waiting-mobile.png")),
      contentType: "image/png",
    });

    await page.goto(`${app}/challenge/invite`);
    const enter = page.getByRole("link", { name: "Enter Arena" });
    await expect(enter).toBeVisible();
    expect(await enter.getAttribute("href")).toBe(new URL(receiver.url()).pathname);
    await enter.click();
    await expect(page).toHaveURL(receiver.url());
    await expect(page.getByTestId("duel-versus-hud")).toBeVisible({ timeout: 20_000 });
    await expect(receiver.getByTestId("duel-versus-hud")).toBeVisible({ timeout: 20_000 });
    await expect(checkIn).toHaveCount(0);
    await expect(preview).toHaveCSS("opacity", "1");
    await expect
      .poll(() => preview.locator("video").evaluate((video: HTMLVideoElement) => !!video.srcObject))
      .toBe(true);
  } finally {
    await receiverContext.close();
  }
});

async function capture(page: Page, path: string) {
  await page.screenshot({ animations: "disabled", path });
  return path;
}

test("embedded mobile browser can select an invitation link without clipboard access", async ({
  browser,
}) => {
  test.skip(!app, "requires a running FITAI frontend");
  const context = await browser.newContext({
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 Zalo",
    viewport: { width: 320, height: 640 },
  });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: () => Promise.reject(new DOMException("Clipboard blocked", "NotAllowedError")),
        },
      });
    });
    const url = new URL("/challenge/invite/ABCDEFGH", app).href;
    await page.goto(url);
    await expect(page.getByText(/Open this link in Chrome or Safari/)).toBeVisible();
    await page.getByRole("button", { name: "Copy link" }).click();
    const link = page.getByRole("textbox", { name: "Invitation link" });
    await expect(link).toBeVisible();
    await expect(link).toHaveValue(url);
    await link.tap();
    expect(await link.evaluate((input: HTMLInputElement) => input.selectionEnd)).toBe(url.length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await context.close();
  }
});
