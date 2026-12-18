import { expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/lib/i18n/messages";
import {
  getAccountWelcomeEmailHtml,
  getPasswordResetEmailHtml,
  getSubscriptionReceiptEmailHtml,
  getWelcomePlanEmailHtml
} from "../templates";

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

it("renders branded account welcome and password reset emails with escaped values", () => {
  const welcome = getAccountWelcomeEmailHtml({
    athleteName: "Ruben <Coach>",
    email: "ruben@example.com",
    actionUrl: "https://www.shaperadar.com/api/auth/verify?token=abc&x=1",
    requiresVerification: true
  });
  expect(welcome).toContain("Ruben &lt;Coach&gt;");
  expect(welcome).toContain("Confirm Email & Activate Account");
  expect(welcome).toContain("token=abc&amp;x=1");

  const reset = getPasswordResetEmailHtml({
    athleteName: "Ruben <Coach>",
    resetUrl: "https://www.shaperadar.com/auth/reset-password?token=xyz",
    expiresMinutes: 60
  });
  expect(reset).toContain("Reset Your Password");
  expect(reset).toContain("Ruben &lt;Coach&gt;");
  expect(reset).toContain("60 minutes");
});
