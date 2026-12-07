import { expect, test } from "@playwright/test";
import { translate } from "../src/lib/i18n/messages";

const languages = [
  { code: "en", name: "English", firstQuestion: "What is your gender?" },
  { code: "pt-PT", name: "Português (Portugal)", firstQuestion: "Qual é o teu género?" },
  { code: "de", name: "Deutsch", firstQuestion: "Welches Geschlecht hast du?" },
  { code: "fr", name: "Français", firstQuestion: "Quel est votre genre ?" },
  { code: "it", name: "Italiano", firstQuestion: "Qual è il tuo genere?" },
] as const;

for (const { code, name, firstQuestion } of languages) {
  test(`assessment language persists for ${code}`, async ({ page }) => {
    await page.goto("/assessment?mode=full");
    await page.getByRole("button", { name: "Choose Language" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("button[aria-pressed]")).toHaveCount(5);
    await dialog.getByRole("button", { name: new RegExp(name.replace(/[()]/g, "\\$&")) }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    await expect(page.getByRole("heading", { name: firstQuestion, exact: true })).toBeVisible();

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    await expect(page.getByRole("heading", { name: firstQuestion, exact: true })).toBeVisible();
  });
}

test("a guest can change language from the homepage header", async ({ page }) => {
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Log in", exact: true })).toBeVisible();
  const trigger = header.getByRole("button", { name: "Choose Language", exact: true });
  await trigger.click();
  const dropdown = header.getByRole("group", { name: "Choose Language", exact: true });
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(dropdown.getByRole("button")).toHaveCount(5);
  await expect(dropdown.getByRole("button", { name: "English", pressed: true })).toBeVisible();
  await trigger.press("Escape");
  await expect(dropdown).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await dropdown.getByRole("button", { name: "Français", exact: true }).click();
  await expect(header.getByRole("group", { name: "Choisir la langue" })).toBeHidden();

  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(header.getByRole("link", { name: "Se connecter", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Entraînez-vous avec un programme/);
  await expect(page.getByRole("contentinfo").getByRole("button", { name: "Choisir la langue" })).toHaveCount(0);
  await page.reload();
  await expect(header.getByRole("button", { name: "Choisir la langue" })).toBeVisible();
});

test("assessment theme follows the toggle after reload", async ({ page }) => {
  await page.goto("/assessment");
  const root = page.locator("html");
  const header = page.locator("header");
  const toggle = page.getByRole("button", { name: "Toggle theme" });
  await expect(root).toHaveAttribute("data-theme", "dark");
  const darkBackground = await header.evaluate((element) => getComputedStyle(element).backgroundColor);
  await toggle.click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect.poll(() => header.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(darkBackground);
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
  await toggle.click();
  await expect(root).toHaveAttribute("data-theme", "dark");
});

test("switching language mid-assessment keeps the selected answer", async ({ page }) => {
  await page.goto("/assessment?mode=full");
  await page.getByRole("button", { name: "Female", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Choose your age", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Choose Language" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Deutsch/ }).click();
  await expect(page.getByRole("heading", { name: "Wähle dein Alter", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welches Geschlecht hast du?", exact: true })).toBeVisible();
  const gender = await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("fit_planner_assessment_state") ?? "{}");
    return state.gender;
  });
  expect(gender).toBe("female");
});

const fullAssessment = [
  ["What is your gender?", "Male"],
  ["Choose your age", "Continue"],
  ["What is your main goal?", "Muscle Gain"],
  ["What is your gym experience level?", "Beginner"],
  ["What is your height?", "Continue"],
  ["What is your current weight?", "Continue"],
  ["What is your target weight?", "Continue"],
  ["How active is your typical week?", "Moderately Active (1.55)"],
  ["How many days per week will you train at the gym?", "Continue"],
  ["Do you have any physical limitations?", "Continue"],
  ["Diet preference & intolerances", "Continue"],
  ["Meals per day & food exclusions", "Generate My Plan"]
] as const;

for (const { code } of languages) {
  for (const mode of ["full", "express"] as const) {
    test(`completes the ${mode} assessment with equivalent answers in ${code}`, async ({ page }) => {
      test.setTimeout(60_000);
      const full = mode === "full";
      const t = (message: string) => translate(code, message);
      await page.addInitScript((locale) => localStorage.setItem("fit_planner_lang", locale), code);
      await page.goto(`/assessment?mode=${mode}`);
      await expect(page.locator("html")).toHaveAttribute("lang", code);

      const questions = full ? fullAssessment : [0, 1, 2, 3, 7, 8].map((i) => fullAssessment[i]);
      for (const [question, choice] of questions) {
        await expect(page.getByRole("heading", { name: t(question), exact: true })).toBeVisible();
        if (question.startsWith("How many days per week")) {
          await page.locator("main button").getByText(t("3 Days / Week"), { exact: true }).first().click();
        }
        if (full && question.startsWith("Do you have any physical limitations")) {
          await page.locator("main button").getByText(t("Sensitive knees"), { exact: true }).click();
        }
        if (full && question === "Diet preference & intolerances") {
          await page.locator("main button").getByText(t("Vegetarian"), { exact: true }).click();
          await page.locator("main button").getByText(t("Lactose"), { exact: true }).click();
        }
        if (full && question === "Meals per day & food exclusions") {
          await page.locator("main button").getByText(t("3 Meals / Day"), { exact: true }).click();
        }
        const action =
          choice === "Continue" || choice === "Generate My Plan"
            ? page.getByRole("button", { name: t(choice), exact: true })
            : page.locator("main button").getByText(t(choice), { exact: true }).first();
        await action.click();
        if (full && question.startsWith("Do you have any physical limitations")) {
          await expect(page.getByRole("heading", { name: t("Health Data & Medical Consent") })).toBeVisible();
          const restrictions = await page.evaluate(() =>
            JSON.parse(localStorage.getItem("fit_planner_assessment_state") ?? "{}").restrictions
          );
          expect(restrictions).toEqual(["none"]);
          await page.getByRole("checkbox").nth(0).check({ force: true });
          await page.getByRole("checkbox").nth(1).check({ force: true });
          await page.getByRole("button", { name: t("Accept & Continue") }).click();
        }
      }

      await expect(page).toHaveURL(/\/results$/);
      await expect(page.getByRole("heading", { name: t("Your Blueprint") })).toBeVisible();
      const answers = await page.evaluate(() => JSON.parse(localStorage.getItem("fit_planner_assessment_state") ?? "{}"));
      expect(answers).toMatchObject({
        goal: "build_muscle",
        location: "gym",
        daysPerWeek: 3,
        dietType: full ? "vegetarian" : "flexible",
        restrictions: full ? ["knee"] : ["none"],
        foodIntolerances: full ? ["lactose"] : ["none"],
        healthConsentGiven: full
      });
    });
  }
}
