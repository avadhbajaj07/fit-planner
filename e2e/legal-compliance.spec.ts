import { test, expect } from "@playwright/test";

test("legal pages, footer and registration consent", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("Rúben André Martins Garradas");
  await expect(footer.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
  await expect(footer.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");

  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Termos e Condições" })).toBeVisible();
  await expect(page.getByText("Rúben André Martins Garradas")).toBeVisible();
  await page.getByRole("link", { name: "Política de Privacidade" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { name: "Política de Privacidade" })).toBeVisible();

  await page.goto("/auth/signup");
  const terms = page.getByRole("checkbox", { name: /terms and conditions/i });
  const privacy = page.getByRole("checkbox", { name: /privacy policy/i });
  await expect(terms).not.toBeChecked();
  await expect(privacy).not.toBeChecked();
  const createAccount = page.getByRole("button", { name: /create account & save plan/i });
  await expect(createAccount).toBeDisabled();
  await terms.check();
  await privacy.check();
  await expect(createAccount).toBeEnabled();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.evaluate(() => document.body.clientWidth));
});

test("membership consent starts unchecked and legal links work", async ({ page }) => {
  await page.goto("/membership");
  const terms = page.getByRole("checkbox", { name: /terms and conditions/i });
  const privacy = page.getByRole("checkbox", { name: /privacy policy/i });
  await expect(terms).not.toBeChecked();
  await expect(privacy).not.toBeChecked();
  await expect(page.getByRole("link", { name: "Terms and Conditions" }).first()).toHaveAttribute("href", "/terms");
  await expect(page.getByRole("link", { name: "Privacy Policy" }).first()).toHaveAttribute("href", "/privacy");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", await page.evaluate(() => document.body.clientWidth));
});
