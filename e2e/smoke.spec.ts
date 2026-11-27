import { expect, test } from "@playwright/test";

test.describe("RxGuard smoke", () => {
  test("home page loads with the disclaimer and hero", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("interact");
    await expect(page.getByRole("note", { name: "Medical disclaimer" })).toContainText(
      "Not medical advice",
    );
    await expect(page.getByRole("tab", { name: /Medications/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("demo mode shows pre-computed interaction results without a key", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page.getByRole("tab", { name: /Interactions/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByText("Demo results")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Additive bleeding risk" })).toBeVisible();
    await page.getByRole("tab", { name: /Schedule/ }).click();
    await expect(page.getByRole("list", { name: "Today's doses" })).toBeVisible();
  });

  test("settings drawer opens, lists providers and closes with Escape", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /AI settings/ }).click();
    const dialog = page.getByRole("dialog", { name: "AI settings" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radio", { name: /Anthropic/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(dialog.getByRole("button", { name: "Test connection" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("theme toggle switches between light and dark", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: "Dark theme" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByRole("radio", { name: "Light theme" }).click();
    await expect(page.locator("html")).toHaveClass(/light/);
  });
});
