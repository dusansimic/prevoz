import { expect, test } from "./fixtures";
import { runSearch } from "./helpers";

const DIRECT_HEADING = "Direktni vozovi";

test.describe("search", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("shows the three direct trains in departure order", async ({ page }) => {
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");

    const cards = page.getByRole("button", { name: /Voz \d+/ });
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText("Voz 12710");
    await expect(cards.nth(0)).toContainText("06:10");
    await expect(cards.nth(1)).toContainText("Voz 12642");
    await expect(cards.nth(1)).toContainText("08:15");
    await expect(cards.nth(2)).toContainText("Voz 12790");
    await expect(cards.nth(2)).toContainText("10:40");
  });

  test("opens the train details with the stop list", async ({ page }) => {
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");

    const card = page.getByRole("button", { name: /Voz 12710/ });
    await card.click();
    await expect(card).toHaveAttribute("aria-expanded", "true");

    const stops = page.getByRole("listitem");
    await expect(stops).toHaveCount(6);
    for (const name of ["STARA PAZOVA", "PETROVARADIN", "ZEMUN"]) {
      await expect(stops.filter({ hasText: name })).toHaveCount(1);
    }
  });

  test("shows the e-karta price badge only for trains sold online", async ({ page }) => {
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");

    await expect(page.getByRole("button", { name: /Voz 12710/ })).toContainText(/od 480/);
    await expect(page.getByRole("button", { name: /Voz 12642/ })).toContainText(/od 410/);
    await expect(page.getByRole("button", { name: /Voz 12790/ })).not.toContainText(
      /\bod \d/,
    );
  });

  test("finds a one-transfer journey through Beograd Centar", async ({ page }) => {
    await runSearch(page, "NOVI SAD", "SUBOTICA", { transfers: true });

    await expect(
      page.getByText("Nema direktnih vozova za izabranu relaciju i datum."),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Sa jednim presedanjem" }),
    ).toBeVisible();
    await expect(page.getByText("Presedanje: BEOGRAD CENTAR").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Voz 12711/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Voz 12545/ })).toBeVisible();
  });

  test("shows empty notes when no trains run", async ({ page }) => {
    await runSearch(page, "ZEMUN", "NIŠ", { transfers: true });

    await expect(
      page.getByText("Nema direktnih vozova za izabranu relaciju i datum."),
    ).toBeVisible();
    await expect(
      page.getByText("Nije pronađeno putovanje sa jednim presedanjem."),
    ).toBeVisible();
    await expect(page.getByText(/Greška:/)).toHaveCount(0);
  });

  test("shows an error when the direct search fails", async ({ page, mockUpstream }) => {
    // Registered after page.goto in beforeEach: routes still apply to new requests.
    await mockUpstream.fail(/\/redvoznje\/direktni\//, 500);
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");

    await expect(page.getByText(/Greška:/)).toBeVisible();
    await expect(page.getByRole("heading", { name: DIRECT_HEADING })).toBeVisible();
  });

  test("shows the 'Prikaži sve' switch only for today", async ({ page }) => {
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");
    await expect(page.getByRole("switch", { name: "Prikaži sve" })).toBeVisible();

    // Tomorrow has no trains in the fixtures; the switch must still be gone.
    await page.goto("/");
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD", { date: "2026-06-16" });
    await expect(page.getByRole("heading", { name: DIRECT_HEADING })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Prikaži sve" })).toHaveCount(0);
  });
});
