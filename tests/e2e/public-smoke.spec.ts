import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";

async function labelPublicSmoke(story: string, severity: "critical" | "normal"): Promise<void> {
  if (process.env.ALLURE !== "1") return;
  await allure.epic("Platform, SEO, i18n & Shared UI");
  await allure.feature("Public Routes & Discovery Smoke");
  await allure.story(story);
  await allure.layer("e2e");
  await allure.severity(severity);
  await allure.tags("e2e", "smoke", "public-routes");
}

test.describe("FITAI Public Routes & AI Discovery Smoke", () => {
  test("renders English landing page with single H1 and zero runtime page errors", async ({
    page,
  }, testInfo) => {
    await labelPublicSmoke("Landing Page SSR & Single H1 Integrity", "critical");
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await test.step("Open landing page /", async () => {
      const response = await page.goto("/", { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBe(200);
    });

    await test.step("Verify single H1 heading and zero uncaught page errors", async () => {
      const headings = page.locator("h1");
      await expect(headings).toHaveCount(1);
      await expect(headings.first()).toBeVisible();
      expect(pageErrors).toEqual([]);
    });

    await test.step("Capture landing page screenshot attachment", async () => {
      const buffer = await page.screenshot({ fullPage: false });
      await testInfo.attach(`landing-${testInfo.project.name}.png`, {
        body: buffer,
        contentType: "image/png",
      });
    });
  });

  test("renders Vietnamese localized landing route (/vi)", async ({ page }, testInfo) => {
    await labelPublicSmoke("Localized Vietnamese Landing SSR", "normal");
    const response = await page.goto("/vi", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);

    const buffer = await page.screenshot({ fullPage: false });
    await testInfo.attach(`landing-vi-${testInfo.project.name}.png`, {
      body: buffer,
      contentType: "image/png",
    });
  });

  test("renders public Guides, Biomechanics Lab, and Login entry pages", async ({
    page,
  }, testInfo) => {
    await labelPublicSmoke("Public Knowledge Hub, Lab & Auth Entry", "critical");

    for (const route of [
      { path: "/guides", name: "guides" },
      { path: "/lab", name: "lab" },
      { path: "/login", name: "login" },
    ]) {
      await test.step(`Visit ${route.path} and capture screenshot`, async () => {
        const response = await page.goto(route.path, { waitUntil: "domcontentloaded" });
        expect(response?.status()).toBe(200);
        await expect(page.locator("main, h1, form").first()).toBeVisible();
        const buffer = await page.screenshot({ fullPage: false });
        await testInfo.attach(`${route.name}-${testInfo.project.name}.png`, {
          body: buffer,
          contentType: "image/png",
        });
      });
    }
  });

  test("serves machine-readable SEO, AEO, and GEO discovery endpoints", async ({ request }) => {
    await labelPublicSmoke("SEO/AEO/GEO Discovery Endpoints", "critical");

    await test.step("Verify /robots.txt", async () => {
      const res = await request.get("/robots.txt");
      expect(res.status()).toBe(200);
      const body = await res.text();
      expect(body).toContain("Sitemap:");
    });

    await test.step("Verify /sitemap.xml", async () => {
      const res = await request.get("/sitemap.xml");
      expect(res.status()).toBe(200);
      const body = await res.text();
      expect(body).toContain("<urlset");
    });

    await test.step("Verify /llms.txt", async () => {
      const res = await request.get("/llms.txt");
      expect(res.status()).toBe(200);
      const body = await res.text();
      expect(body).toContain("# ");
    });

    await test.step("Verify /knowledge.json", async () => {
      const res = await request.get("/knowledge.json");
      expect(res.status()).toBe(200);
      const json = (await res.json()) as Record<string, unknown>;
      expect(Object.keys(json).length).toBeGreaterThan(0);
    });
  });
});
