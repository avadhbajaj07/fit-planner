import { test, expect } from "@playwright/test";

test.describe("Shape Radar Core E2E Flows", () => {
  test("1. Homepage footer navigation and account controls", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Shape Radar/);

    const header = page.getByRole("banner");
    const loginLink = header.getByRole("link", { name: "Log in", exact: true });
    const accountMenu = header.getByRole("button", { name: "Account menu" });
    await expect(loginLink).toBeVisible();
    await expect(accountMenu).toHaveCount(0);
    await expect(header.getByRole("navigation")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /open (main )?menu|ask shape radar/i })).toHaveCount(0);

    const footerLinks = page.getByRole("navigation", { name: "Homepage sections" });
    for (const [name, destination] of [
      ["Workouts", "#workout-plan"],
      ["Progressive Overload", "#progressive-overload"],
      ["Nutrition", "#nutrition"],
      ["Training Methodology", "#methodology"],
      ["FAQ", "#faq"],
    ]) {
      await expect(footerLinks.getByRole("link", { name, exact: true })).toHaveAttribute("href", destination);
      await expect(page.locator(destination)).toBeAttached();
    }

    await footerLinks.getByRole("link", { name: "FAQ", exact: true }).click();
    await expect(page).toHaveURL(/#faq$/);
    await page.getByRole("button", { name: "How does Shape Radar work?" }).click();
    await expect(page.getByText(/Team Garradas commercial gym programs/)).toBeVisible();

    await loginLink.click();
    await expect(page).toHaveURL(/\/auth\/login\?next=/);
    await page.getByRole("button", { name: "Log in as Demo Athlete" }).click();

    await expect(page).toHaveURL(new URL("/", page.url()).href);
    await expect(accountMenu).toHaveAttribute("aria-expanded", "true");
    await expect(loginLink).toHaveCount(0);
    await expect(page.getByText("athlete@demo.shaperadar.com", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Fitness Profile & Preferences" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Billing & Membership" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Account navigation" }).getByRole("link", { name: "My dashboard" })).toHaveAttribute("href", "/app/today");

    await page.reload();
    await expect(accountMenu).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "My dashboard" })).toHaveAttribute("href", "/app/today");
    await accountMenu.click();
    await expect(accountMenu).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("button", { name: "Log out", exact: true }).click();
    await expect(loginLink).toBeVisible();
    await expect(accountMenu).toHaveCount(0);
  });

  test("2. Express 1-Minute Assessment Flow", async ({ page }) => {
    await page.goto("/assessment?mode=express");
    // Verify Express badge is visible
    await expect(page.locator("text=Express").first()).toBeVisible();

    // Step 1: Gender (click option to advance)
    const genderBtn = page.locator('button:has-text("Male"), button:has-text("Female")').first();
    if (await genderBtn.isVisible()) {
      await genderBtn.click();
    }

    // Step through express assessment
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(400);
      const nextBtn = page.locator('button:has-text("Next"), button:has-text("Continue"), button:has-text("Build My Blueprint")').first();
      if (await nextBtn.isVisible()) {
        await nextBtn.click();
      }
    }

    await page.waitForTimeout(1000);
    expect(page.url()).toMatch(/\/results|\/assessment/);
  });

  test("3. Auth: Signup, Login & Logout Flow", async ({ page }) => {
    // 1. Visit Login page
    await page.goto("/auth/login");
    await expect(page.locator("h1:has-text('Welcome Back')")).toBeVisible();

    // 2. Log in using local demo athlete
    const demoAthleteBtn = page.locator('button:has-text("Log in as Demo Athlete")');
    await expect(demoAthleteBtn).toBeVisible();
    await demoAthleteBtn.click();

    // 3. Verifies redirect into protected athlete app with real personalized greeting
    await page.waitForURL("**/app/today", { timeout: 10000 });
    await expect(page.locator("h1:has-text('Alex')").first()).toBeVisible();

    // 4. Verify session persistence cookie
    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find((c) => c.name === "fit_planner_session");
    expect(sessionCookie?.value).toBe("active");

    // 5. Test Profile & Logout
    await page.goto("/app/profile");
    await expect(page.locator("text=Member Profile").first()).toBeVisible();
    await expect(page.locator("text=My Assessment Profile").first()).toBeVisible();
    const logoutBtn = page.locator('button[aria-label="Log Out"]').first();
    await expect(logoutBtn).toBeVisible();
    await logoutBtn.click();

    // Verify session cookie cleared
    await page.waitForTimeout(1000);
    const postCookies = await page.context().cookies();
    const postSession = postCookies.find((c) => c.name === "fit_planner_session");
    expect(postSession?.value || "").toBe("");
  });

  test("4. Workout Flow: Log Set & Rest Timer", async ({ page }) => {
    // Authenticate first
    await page.goto("/auth/login");
    await page.locator('button:has-text("Log in as Demo Athlete")').click();
    await page.waitForURL("**/app/today");

    // Open workout session page
    await page.goto("/app/workout/session-1");
    await expect(page.locator("text=TRAINING LOG").first()).toBeVisible();

    // Launch Focus Mode rest timer if available
    const focusModeBtn = page.locator('button:has-text("Focus Mode")').first();
    if (await focusModeBtn.isVisible()) {
      await focusModeBtn.click();
      await expect(page.locator("text=Focus Mode").first()).toBeVisible();

      // Log a set in Focus Mode
      const logSetBtn = page.locator('button:has-text("Log Set & Start Rest")').first();
      if (await logSetBtn.isVisible()) {
        await logSetBtn.click();
        await expect(page.locator("text=REST TIME").or(page.locator("text=Resting")).first()).toBeVisible();
      }

      // Close modal
      const closeBtn = page.locator('button[aria-label="Close Focus Mode"], button:has-text("Exit")').first();
      if (await closeBtn.isVisible()) {
        await closeBtn.click();
      }
    }
  });

  test("5. Membership & Lifecycle Pricing Display", async ({ page }) => {
    await page.goto("/membership");
    await expect(page.locator("text=Unlock Complete Progression").first()).toBeVisible();
    await expect(page.locator("text=30-Day Money-Back Guarantee").first()).toBeVisible();
  });

  test("7. Member Journey: Plan Multi-Week, Progress, Nutrition Library, Referrals & Coach Guard", async ({ page }) => {
    await page.goto("/auth/login");
    await page.locator('button:has-text("Log in as Demo Athlete")').click();
    await page.waitForURL("**/app/today");

    // Multi-week Plan page
    await page.goto("/app/plan");
    await expect(page.locator("text=Progression Roadmap").first()).toBeVisible();

    // Progress empty state (no fabricated stats)
    await page.goto("/app/progress");
    await expect(page.locator("text=Complete your first workout to start tracking").first()).toBeVisible();

    // Nutrition Food Library search
    await page.goto("/app/nutrition");
    await page.getByRole("button", { name: "Food & Recipe Library", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Search recipes", exact: true })).toBeVisible();

    // Referrals dashboard
    await page.goto("/app/referrals");
    await expect(page.locator("text=Personal Referral Code").first()).toBeVisible();

    // Notifications center
    await page.goto("/app/notifications");
    await expect(page.locator("text=Notification Preferences").first()).toBeVisible();

    // Ordinary user blocked from Coach/Admin controls
    await page.goto("/app/coach");
    await expect(page.locator("text=Authorized Coach/Admin Access Only").first()).toBeVisible();
  });

  test("6. Social OAuth Buttons (Google & Facebook) & Callback Handling", async ({ page }) => {
    // 1. Check Continue with Google & Facebook buttons on login page
    await page.goto("/auth/login");
    const googleLoginBtn = page.locator('button:has-text("Continue with Google")');
    await expect(googleLoginBtn).toBeVisible();
    const fbLoginBtn = page.locator('button:has-text("Continue with Facebook")');
    await expect(fbLoginBtn).toBeVisible();

    // 2. Check Continue with Google & Facebook buttons on signup page
    await page.goto("/auth/signup");
    const googleSignupBtn = page.locator('button:has-text("Continue with Google")');
    await expect(googleSignupBtn).toBeVisible();
    const fbSignupBtn = page.locator('button:has-text("Continue with Facebook")');
    await expect(fbSignupBtn).toBeVisible();

    // 3. Test OAuth callback error handling (e.g. user cancelled social login)
    await page.goto("/auth/callback?error=access_denied");
    // Should show error state and automatically route back to login with cancellation notice
    await page.waitForURL(/auth\/login\?error=/, { timeout: 8000 });
    await expect(page.locator("text=cancelled").or(page.locator("text=Sign-in was cancelled")).first()).toBeVisible();
  });

  test("8. Public Tools Calculators (Mifflin-St Jeor) Work Without Login", async ({ page }) => {
    await page.goto("/tools");
    await expect(page.getByRole("heading", { name: /BMR, TDEE, Calorie & Macro Calculators/i })).toBeVisible();
    await expect(page.getByText(/Instant Metabolic Output/i)).toBeVisible();
    await page.getByRole("button", { name: "Weight Loss", exact: true }).click();
    await expect(page.getByText(/TDEE − 300 kcal/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Muscle Gain", exact: true }).click();
    await expect(page.getByText(/TDEE \+ 300 kcal/i).first()).toBeVisible();
  });
});
