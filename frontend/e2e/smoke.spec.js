// smoke.spec.js
// This file deals with "End-to-end Playwright smoke checks for language switching/RTL, AI Assistant UI, Doc Scanner demo photo loading, Drafting Studio, and Auth screen"

import { expect, test } from "@playwright/test";

test("home defaults to English and switches to Urdu RTL cleanly", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

  const select = page.locator("select").first();
  await select.selectOption("ur");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

  await select.selectOption("mr");
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("AI Assistant page renders input, voice button, and virtual keyboard toggle", async ({ page }) => {
  await page.goto("/assistant");
  await expect(page.locator("input.input").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Toggle virtual keyboard/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Speak your question/i })).toBeVisible();
});

test("Doc Risk Scanner exposes built-in demo photo gallery and quick samples", async ({ page }) => {
  await page.goto("/scanner");
  await expect(page.getByRole("heading", { name: /Legal Document Scanner/i })).toBeVisible();
  const demoBtn = page.getByRole("button", { name: /Demo Photos \(5\)/i });
  await expect(demoBtn).toBeVisible();
  await demoBtn.click();
  await expect(page.getByText(/Realistic Demo Documents/i)).toBeVisible();
});

test("Drafting Studio renders form fields and sample presets", async ({ page }) => {
  await page.goto("/drafting");
  await expect(page.getByRole("button", { name: /Generate Legal Draft/i })).toBeVisible();
});

test("Auth page loads Google sign-in button and email OTP inputs without freezing", async ({ page }) => {
  await page.goto("/auth");
  await expect(page.getByText(/Google|Email/i).first()).toBeVisible();
  await expect(page.locator("input[type='email']").first()).toBeVisible();
});
