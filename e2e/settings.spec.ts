import { expect, test } from "./fixtures";

test.describe("settings", () => {
  test("opens from the header and goes back to search", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Podešavanja" }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByText("Podešavanja presedanja")).toBeVisible();

    await page.getByRole("link", { name: "Nazad na pretragu" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("keeps saved values after a reload", async ({ page }) => {
    await page.goto("/settings");
    const min = page.getByLabel("Minimalno vreme presedanja (min)");
    const max = page.getByLabel("Maksimalno vreme čekanja (min)");

    await min.fill("15");
    await max.fill("120");
    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page.getByText("Sačuvano.")).toBeVisible();

    await page.reload();
    await expect(min).toHaveValue("15");
    await expect(max).toHaveValue("120");
  });

  test("rejects a maximum below the minimum", async ({ page }) => {
    await page.goto("/settings");
    await page.getByLabel("Minimalno vreme presedanja (min)").fill("30");
    await page.getByLabel("Maksimalno vreme čekanja (min)").fill("10");
    await expect(page.getByText(/Maksimalno vreme presedanja mora biti/)).toBeVisible();
  });

  test("resets to the default values", async ({ page }) => {
    await page.goto("/settings");
    const min = page.getByLabel("Minimalno vreme presedanja (min)");
    const max = page.getByLabel("Maksimalno vreme čekanja (min)");
    const defaultMin = await min.inputValue();
    const defaultMax = await max.inputValue();

    await min.fill("17");
    await max.fill("99");
    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page.getByText("Sačuvano.")).toBeVisible();

    await page.getByRole("button", { name: "Vrati na podrazumevano" }).click();
    await expect(min).toHaveValue(defaultMin);
    await expect(max).toHaveValue(defaultMax);

    await page.reload();
    await expect(min).toHaveValue(defaultMin);
    await expect(max).toHaveValue(defaultMax);
  });

  test("keeps the saved sort order after a reload", async ({ page }) => {
    await page.goto("/settings");
    const by = page.getByRole("radiogroup", { name: "Sortiraj po", exact: true });
    await expect(by.getByRole("radio", { name: "Oba" })).toBeChecked();
    const primary = page.getByRole("radiogroup", { name: "Prvo sortiraj po" });
    await expect(primary.getByRole("radio", { name: "Vremenu polaska" })).toBeChecked();

    await primary.getByRole("radio", { name: "Vremenu dolaska" }).click();
    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(page.getByText("Sačuvano.")).toBeVisible();

    await page.reload();
    await expect(
      page
        .getByRole("radiogroup", { name: "Prvo sortiraj po" })
        .getByRole("radio", { name: "Vremenu dolaska" }),
    ).toBeChecked();

    await page
      .getByRole("radiogroup", { name: "Sortiraj po", exact: true })
      .getByRole("radio", { name: "Vremenu polaska" })
      .click();
    await expect(page.getByRole("radiogroup", { name: "Prvo sortiraj po" })).toHaveCount(
      0,
    );
  });

  test("saves and resets with the keyboard on a small screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/settings");
    const min = page.getByLabel("Minimalno vreme presedanja (min)");

    await min.fill("15");
    await page.getByRole("button", { name: "Sačuvaj" }).press("Enter");
    await expect(page.getByRole("status")).toHaveText("Sačuvano.");

    await page.getByRole("button", { name: "Vrati na podrazumevano" }).press("Enter");
    await expect(min).toHaveValue("10");

    const lastRadio = page
      .getByRole("radiogroup", { name: "Prvo sortiraj po" })
      .getByRole("radio", { name: "Vremenu dolaska" });
    await lastRadio.focus();
    await expect(lastRadio).toBeInViewport({ ratio: 1 });
  });

  test("focuses the first invalid field on save", async ({ page }) => {
    await page.goto("/settings");
    const max = page.getByLabel("Maksimalno vreme čekanja (min)");
    await max.fill("5");
    await page.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(max).toBeFocused();
    await expect(max).toHaveAttribute("aria-invalid", "true");
  });
});
