import { test, expect } from "@playwright/test";

test.skip(!process.env.EUPAGO_UI_TEST, "Run against a server built with NEXT_PUBLIC_PAYMENT_PROVIDER=eupago");

test("channel-gated Eupago checkout, one-time plans, and mobile responsiveness work cleanly", async ({ page }) => {
  const consoleErrors: string[] = [];
  const serverErrors: number[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 500) serverErrors.push(res.status());
  });

  await page.goto("/membership");

  // Unactivated Eupago channels must remain hidden by default
  await expect(page.getByRole("button", { name: "Auto-Renew Subscription" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Credit Card/i })).toHaveCount(0);

  // One-time plans (including 12-Month Pass) & active Portuguese payment methods visible
  await expect(page.getByText("1-Month Plan", { exact: true })).toBeVisible();
  await expect(page.getByText("12-Month Pass", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "MB WAY" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Multibanco" })).toBeVisible();

  await expect(page.getByLabel("Phone number linked to MB WAY")).toBeVisible();
  await page.getByLabel("Phone number linked to MB WAY").fill("912345678");
  await page.getByRole("button", { name: "Multibanco" }).click();
  await expect(page.getByRole("button", { name: "Multibanco" })).toHaveAttribute("aria-pressed", "true");

  // Ensure private testing coupon code is never leaked to client bundle / DOM
  const bodyHtml = await page.content();
  expect(bodyHtml).not.toContain("SHAPE99TEST");

  const width = await page.evaluate(() => document.documentElement.clientWidth);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
  expect(consoleErrors).toEqual([]);
  expect(serverErrors).toEqual([]);
});

test("payment failed, cancelled, and contact support pages render cleanly without overflow", async ({ page }) => {
  await page.goto("/membership/failed");
  await expect(page.getByRole("heading", { name: "Payment Failed" })).toBeVisible();

  await page.goto("/membership/cancelled");
  await expect(page.getByRole("heading", { name: "Checkout Cancelled" })).toBeVisible();

  await page.goto("/contact");
  await expect(page.getByRole("heading", { name: /How can we help\?/i })).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
});
