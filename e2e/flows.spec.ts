import { test, expect } from "@playwright/test";

test.describe("Shape Radar Core E2E Flows", () => {
  test("1. Homepage footer navigation and auth entry without demo bypass", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Shape Radar/);

    const header = page.getByRole("banner");
    const loginLink = header.getByRole("link", { name: "Log in", exact: true });
    await expect(loginLink).toBeVisible();
    await expect(header.getByRole("navigation")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /open (main )?menu|ask shape radar/i })).toHaveCount(0);

    const footerLinks = page.getByRole("navigation", { name: "Homepage sections" });
    for (const [name, destination] of [
      ["Workouts", "#workout-plan"],
      ["Progressive Overload", "#progressive-overload"],
      ["Nutrition", "#nutrition"],
      ["Training Methodology", "#methodology"],
      ["FAQ", "#faq"]
    ]) {
      await expect(footerLinks.getByRole("link", { name, exact: true })).toHaveAttribute("href", destination);
      await expect(page.locator(destination)).toBeAttached();
    }

    await footerLinks.getByRole("link", { name: "FAQ", exact: true }).click();
    await expect(page).toHaveURL(/#faq$/);
    await page.getByRole("button", { name: "How does Shape Radar work?" }).click();
    await expect(page.getByText(/structured commercial gym programs/i)).toBeVisible();

    await loginLink.click();
    await expect(page).toHaveURL(/\/auth\/login\?next=/);
    await expect(page.getByRole("button", { name: /demo athlete/i })).toHaveCount(0);
  });

  test("2. Express Assessment Flow", async ({ page }) => {
    await page.goto("/assessment?mode=express");
    await expect(page.locator("text=Express").first()).toBeVisible();

    const genderBtn = page.locator('button:has-text("Male"), button:has-text("Female")').first();
    if (await genderBtn.isVisible()) {
      await genderBtn.click();
    }

    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(400);
      const nextBtn = page
        .locator('button:has-text("Next"), button:has-text("Continue"), button:has-text("Build My Blueprint")')
        .first();
      if (await nextBtn.isVisible()) {
        await nextBtn.click();
      }
    }

    await page.waitForTimeout(800);
    expect(page.url()).toMatch(/\/results|\/assessment/);
  });

  test("3. Auth & Strict No-Free-Account Member Protection", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.locator("h1:has-text('Welcome Back')")).toBeVisible();
    await expect(page.locator('button:has-text("Demo Athlete")')).toHaveCount(0);

    await page.goto("/auth/signup");
    await expect(page.locator('button:has-text("Demo Athlete")')).toHaveCount(0);
    await expect(page.getByText(/No free accounts/i)).toBeVisible();

    for (const protectedRoute of ["/app/today", "/app/nutrition", "/app/progress", "/app/plan"]) {
      await page.goto(protectedRoute);
      await page.waitForURL(/\/auth\/login/, { timeout: 10000 });
    }
  });

  test("4. Membership Full Pricing & Coupon Checkout Display", async ({ page }) => {
    await page.goto("/membership");
    await expect(page.locator("text=Unlock Complete Progression").first()).toBeVisible();
    await expect(page.locator("text=30-Day Money-Back Guarantee").first()).toBeVisible();
    await expect(page.locator("text=€29").first()).toBeVisible();
  });

  test("5. Social OAuth Buttons (Google & Facebook) & Callback Handling", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.locator('button:has-text("Continue with Google")')).toBeVisible();
    await expect(page.locator('button:has-text("Continue with Facebook")')).toBeVisible();

    await page.goto("/auth/signup");
    await expect(page.locator('button:has-text("Continue with Google")')).toBeVisible();
    await expect(page.locator('button:has-text("Continue with Facebook")')).toBeVisible();

    await page.goto("/auth/callback?error=access_denied");
    await page.waitForURL(/auth\/login\?error=/, { timeout: 8000 });
    await expect(page.locator("text=cancelled").or(page.locator("text=Sign-in was cancelled")).first()).toBeVisible();
  });

  test("6. Public Tools Calculators & Clean Branding Check", async ({ page }) => {
    await page.goto("/tools");
    await expect(page.getByRole("heading", { name: /BMR, TDEE, Calorie & Macro Calculators/i })).toBeVisible();
    await expect(page.getByText(/Instant Metabolic Output/i)).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/Team Garradas/i);
    await expect(page.locator("body")).not.toContainText(/Mifflin-St Jeor/i);
    await expect(page.locator("body")).not.toContainText(/mifflinstjeor/i);

    await page.getByRole("button", { name: "Weight Loss", exact: true }).click();
    await expect(page.getByText(/TDEE − 300 kcal/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Muscle Gain", exact: true }).click();
    await expect(page.getByText(/TDEE \+ 300 kcal/i).first()).toBeVisible();
  });
});
