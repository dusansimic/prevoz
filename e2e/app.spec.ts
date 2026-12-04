import { expect, test } from "./fixtures";

test.describe("app shell", () => {
  test("serves the SPA on a deep link", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Podešavanja presedanja")).toBeVisible();
  });

  test("theme toggle sets html.dark and survives a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).not.toHaveClass(/\bdark\b/);

    await page.getByRole("button", { name: "Uključi tamnu temu" }).click();
    await expect(html).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);

    await page.getByRole("button", { name: "Uključi svetlu temu" }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
  });

  test("logs no console errors on load", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    await expect(page.getByLabel("Polazna stanica")).toBeEnabled();
    expect(errors).toEqual([]);
  });
});
