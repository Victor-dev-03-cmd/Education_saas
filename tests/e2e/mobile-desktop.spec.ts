import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const SCREENSHOT_DIR = join(process.cwd(), ".cache", "playwright-screenshots");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Mobile & Desktop Acceptance Tests (EDU-00 / EDU-01 / EDU-02)", () => {
  test("PWA manifest, service worker, and health/ready endpoints are served", async ({ request }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as { name: string; display: string };
    expect(manifest.name).toBe("EducationOS");
    expect(manifest.display).toBe("standalone");

    const swRes = await request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    expect(await swRes.text()).toContain("SHELL_CACHE");

    const readyRes = await request.get("/ready");
    expect(readyRes.status()).toBe(200);
  });

  test("Mobile viewport (390x844): Owner login, multilingual toggle, bottom nav, branches & screenshot", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /Sign in to EducationOS/i })).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, "mobile-login.png"), fullPage: true });

    await page.getByLabel(/Email address/i).fill("owner@serendib.demo.lk");
    await page.getByLabel(/Password/i).fill("DemoPass#2026!");
    await page.getByRole("button", { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /Anushka Perera/i })).toBeVisible();
    const mobileNav = page.getByRole("navigation", { name: /Mobile bottom navigation/i });
    await expect(mobileNav).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, "mobile-owner-dashboard.png"), fullPage: true });

    // Verify Tamil and Sinhala language switching
    const langSelect = page.getByLabel("Language");
    await langSelect.selectOption("ta");
    await expect(mobileNav.getByText("முகப்பு")).toBeVisible();
    await langSelect.selectOption("si");
    await expect(mobileNav.getByText("මුල් පිටුව")).toBeVisible();
    await langSelect.selectOption("en");

    // Navigate to Branches via /more
    await mobileNav.getByRole("link", { name: "More" }).click();
    await page.getByRole("link", { name: /Branches/i }).click();
    await expect(page.getByText(/Colombo 04 — Main Campus/i)).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, "mobile-branches.png"), fullPage: true });

    await context.close();
  });

  test("Mobile viewport (390x844): Parent/Guardian sees parent nav and truthful safety check", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();

    await page.goto("/login");
    await page.getByLabel(/Email address/i).fill("parent.kavitha@serendib.demo.lk");
    await page.getByLabel(/Password/i).fill("DemoPass#2026!");
    await page.getByRole("button", { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/$/);
    const mobileNav = page.getByRole("navigation", { name: /Mobile bottom navigation/i });
    await expect(mobileNav.getByRole("link", { name: "Safety" })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "Messages" })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "Alerts" })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: "Profile" })).toBeVisible();

    await mobileNav.getByRole("link", { name: "Safety" }).click();
    await expect(page.getByText(/Aarav Subramaniam/i)).toBeVisible();
    await page.getByRole("button", { name: /Check Location/i }).click();
    await expect(page.getByText(/LOCATION_UNAVAILABLE/i)).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, "mobile-parent-safety.png"), fullPage: true });

    await context.close();
  });

  test("Desktop viewport (1280x800): Adaptive sidebar dashboard & screenshot", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    await page.goto("/login");
    await page.getByLabel(/Email address/i).fill("owner@serendib.demo.lk");
    await page.getByLabel(/Password/i).fill("DemoPass#2026!");
    await page.getByRole("button", { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("complementary", { name: /Primary sidebar navigation/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Anushka Perera/i })).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, "desktop-owner-dashboard.png"), fullPage: true });

    // Verify Theme & Appearance Studio (/settings) with Apple Blue + Space Dark toggle
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByText(/Display & Appearance Studio/i)).toBeVisible();
    await page.getByRole("button", { name: /Select Apple Blue/i }).click();
    await page.getByRole("button", { name: /Space Dark/i }).click();
    await page.screenshot({ path: join(SCREENSHOT_DIR, "desktop-theme-studio-dark.png"), fullPage: true });

    await context.close();
  });
});
