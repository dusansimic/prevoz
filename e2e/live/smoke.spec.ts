import { expect, test } from "@playwright/test";
import { runSearch } from "../helpers";

// No mocks: real upstream, real clock. Upstream can be slow or empty.
test.setTimeout(120_000);

function tomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

test("real upstream: station list and a direct search render", async ({ page }) => {
  await page.goto("/");

  await page.getByLabel("Polazna stanica").click({ timeout: 60_000 });
  await expect(
    page.getByRole("option", { name: "BEOGRAD CENTAR", exact: true }),
  ).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press("Escape");

  // Calendar popover only offers days of the shown month, so use the native
  // input where possible and fall back to today when tomorrow is not pickable.
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const sameMonth = tomorrow.getMonth() === new Date().getMonth();
  const mobile = (await page.locator("#date").evaluate((el) => el.tagName)) === "INPUT";
  const date = sameMonth || mobile ? tomorrowIso() : undefined;

  await runSearch(page, "BEOGRAD CENTAR", "SUBOTICA", { date });

  const section = page.getByRole("heading", { name: "Direktni vozovi" });
  await expect(section).toBeVisible();
  const trainCard = page.getByRole("button", { name: /Voz \d+/ });
  const emptyNote = page.getByText("Nema direktnih vozova za izabranu relaciju i datum.");
  await expect(trainCard.first().or(emptyNote)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Greška:/)).toHaveCount(0);
});
