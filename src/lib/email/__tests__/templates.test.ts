import { expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/lib/i18n/messages";
import { getSubscriptionReceiptEmailHtml, getWelcomePlanEmailHtml } from "../templates";

it.each(LANGUAGE_CODES)("renders email templates in %s and escapes inserted account text", (locale) => {
  const plan = getWelcomePlanEmailHtml({
    locale,
    athleteName: "Sam <Athlete>",
    goal: "build_muscle",
    split: "full_body",
    daysPerWeek: 3,
    dashboardUrl: "https://example.com/app/today?a=1&b=2",
  });
  const receipt = getSubscriptionReceiptEmailHtml({
    locale,
    athleteEmail: "demo@example.com",
    planTitle: "Shape Radar <Test>",
    amountFormatted: "€29.00",
    currentPeriodEnd: "02.12.2026",
    dashboardUrl: "https://example.com/app/today",
  });

  expect(plan).toContain(`<html lang="${locale}">`);
  expect(plan).toContain("Sam &lt;Athlete&gt;");
  expect(plan).toContain("?a=1&amp;b=2");
  expect(receipt).toContain(`<html lang="${locale}">`);
  expect(receipt).toContain("Shape Radar &lt;Test&gt;");
  expect(receipt).toContain("€29.00");
  if (locale !== "en") expect(receipt).not.toContain(">Payment Confirmation<");
});
