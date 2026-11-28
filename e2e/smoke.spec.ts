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
    await expect(
      page.getByText("No RxGuard server. Data goes only to the services you choose."),
    ).toBeVisible();
  });

  test("demo runs in a sandbox and exiting restores the user's own list", async ({ page }) => {
    await page.goto("/");
    // Start with one medication of the user's own.
    await page.getByLabel("Search RxNorm").fill("Zz my own med");
    await page.getByRole("option", { name: /Add “Zz my own med” manually/ }).click();
    await page.getByRole("button", { name: "Add to my list" }).click();
    await expect(page.getByRole("list", { name: "Your medications" })).toContainText(
      "Zz my own med",
    );

    await page.getByRole("button", { name: "Try the demo" }).first().click();
    await expect(page.getByRole("region", { name: "Demo mode" })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Interactions/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByText("Demo results")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Additive bleeding risk" })).toBeVisible();
    await page.getByRole("tab", { name: /Schedule/ }).click();
    await expect(page.getByRole("list", { name: "Today's doses" })).toBeVisible();

    await page.getByRole("button", { name: "Exit demo" }).click();
    await expect(page.getByRole("region", { name: "Demo mode" })).toBeHidden();
    await page.getByRole("tab", { name: /Medications/ }).click();
    const list = page.getByRole("list", { name: "Your medications" });
    await expect(list).toContainText("Zz my own med");
    await expect(list).not.toContainText("Warfarin");
  });

  test("weight entered in lb shows on the wallet card and follows the units setting", async ({
    browser,
  }) => {
    // A US browser with nothing saved defaults to Imperial.
    const context = await browser.newContext({ locale: "en-US" });
    const page = await context.newPage();
    await page.goto("/");
    await page.getByLabel("Search RxNorm").fill("Zz weight med");
    await page.getByRole("option", { name: /Add “Zz weight med” manually/ }).click();
    await page.getByRole("button", { name: "Add to my list" }).click();

    await page.getByRole("tab", { name: /Profile/ }).click();
    const units = page.getByRole("radiogroup", { name: "Weight units" });
    await expect(units.getByRole("radio", { name: "lb" })).toHaveAttribute("aria-checked", "true");
    const weight = page.getByLabel("Weight (lb)");
    await weight.fill("2000");
    await weight.blur();
    await expect(page.getByRole("alert").filter({ hasText: "Enter a weight" })).toHaveText(
      "Enter a weight between 2.3 and 1,102.3 lb.",
    );
    await weight.fill("176");
    await weight.blur();
    await expect(page.getByRole("alert").filter({ hasText: "Enter a weight" })).toHaveCount(0);

    // Switching converts the value instead of clearing it.
    await units.getByRole("radio", { name: "kg" }).click();
    await expect(page.getByLabel("Weight (kg)")).toHaveValue("79.8");
    await units.getByRole("radio", { name: "lb" }).click();
    await expect(page.getByLabel("Weight (lb)")).toHaveValue("176");

    await page.getByRole("tab", { name: /Wallet card/ }).click();
    const card = page.locator("#wallet-card");
    await expect(card).toContainText("176 lb");

    // The Settings toggle drives the same preference.
    await page.getByRole("button", { name: /^Settings/ }).click();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await dialog.getByRole("radio", { name: "Metric (kg)" }).click();
    await page.keyboard.press("Escape");
    await expect(card).toContainText("79.8 kg");
    await expect(card).not.toContainText(" lb");

    // The preference and the metric value persist across reloads.
    await page.reload();
    await page.getByRole("tab", { name: /Profile/ }).click();
    await expect(page.getByLabel("Weight (kg)")).toHaveValue("79.8");
    await context.close();
  });

  test("a browser outside the US defaults to metric units", async ({ browser }) => {
    const context = await browser.newContext({ locale: "en-GB" });
    const page = await context.newPage();
    await page.goto("/");
    await page.getByRole("tab", { name: /Profile/ }).click();
    await expect(
      page.getByRole("radiogroup", { name: "Weight units" }).getByRole("radio", { name: "kg" }),
    ).toHaveAttribute("aria-checked", "true");
    await context.close();
  });

  test("settings drawer opens with providers and data controls, closes with Escape", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Settings/ }).click();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radio", { name: /Anthropic/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(dialog.getByRole("button", { name: "Test connection" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Export backup" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Delete all my data" })).toBeVisible();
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

test.describe("content pages", () => {
  test("privacy page describes the data flow", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
    await expect(page.getByText(/no analytics, no tracking and no cookies/)).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://rxguard.app/privacy",
    );
  });

  test("terms page has the disclaimer and an accessibility statement", async ({ page }) => {
    await page.goto("/terms");
    await expect(page.getByRole("heading", { level: 1, name: "Terms of use" })).toBeVisible();
    await expect(page.getByText(/not been cleared or approved/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Accessibility statement" })).toBeVisible();
  });

  test("support page shows sponsor links, exact addresses and QR codes", async ({ page }) => {
    await page.goto("/support");
    await expect(page.getByRole("heading", { level: 1, name: "Support RxGuard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "GitHub Sponsors" })).toHaveAttribute(
      "href",
      "https://github.com/sponsors/drmedhealth",
    );
    await expect(page.getByRole("link", { name: "Ko-fi" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Buy Me a Coffee" })).toBeVisible();
    await expect(page.getByText("bc1q9zzd3725w54uxh6wuty4cw2ua0myk8m42hr86t")).toBeVisible();
    await expect(page.getByText("0xDaE66ac4dB7FF14EE7ceEEBaAa6d5a916fB30E0d")).toBeVisible();
    await expect(page.getByRole("img", { name: /QR code for the Bitcoin/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /QR code for the Ethereum/ })).toBeVisible();
    await expect(page.getByText(/Forks may change them/)).toBeVisible();
  });

  test("unknown routes show the branded 404 with noindex", async ({ page }) => {
    const response = await page.goto("/definitely-not-a-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(page).toHaveTitle(/Page not found/);
    const robots = await page
      .locator('meta[name="robots"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute("content") ?? ""));
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toContain("noindex");
    await page.getByRole("link", { name: "Back to RxGuard" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("interact");
  });
});

test.describe("mobile (390px)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("has a working menu and no horizontal page scroll", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("navigation", { name: "Mobile" });
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "Support" }).click();
    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByRole("heading", { level: 1, name: "Support RxGuard" })).toBeVisible();
  });

  test("tab strip keeps the active tab in view", async ({ page }) => {
    await page.goto("/");
    const tab = page.getByRole("tab", { name: /Wallet card/ });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(tab).toBeInViewport();
  });
});

test.describe("narrow phones (320px)", () => {
  test.use({ viewport: { width: 320, height: 700 } });

  test("no horizontal page scroll on any page or workspace tab", async ({ page }) => {
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    for (const path of ["/", "/privacy", "/terms", "/support"]) {
      await page.goto(path);
      expect(await overflow(), path).toBeLessThanOrEqual(0);
    }
    await page.goto("/");
    await page.getByRole("button", { name: "Try the demo" }).first().click();
    for (const name of ["Medications", "Interactions", "Schedule", "Profile", "Wallet card"]) {
      await page.getByRole("tab", { name: new RegExp(name) }).click();
      await expect(page.getByRole("tab", { name: new RegExp(name) })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(await overflow(), name).toBeLessThanOrEqual(0);
    }
  });
});
