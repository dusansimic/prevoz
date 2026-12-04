import type { Page } from "@playwright/test";

/** Pick a station in one of the two comboboxes ("Polazna stanica" / "Odredišna stanica"). */
export async function selectStation(
  page: Page,
  label: "Polazna stanica" | "Odredišna stanica",
  name: string,
): Promise<void> {
  await page.getByLabel(label).click();
  await page.getByRole("option", { name, exact: true }).click();
}

/**
 * Set the travel date. Desktop uses a calendar popover, mobile a native date
 * input. Only days of the current month are supported on desktop.
 */
export async function selectDate(page: Page, iso: string): Promise<void> {
  const control = page.locator("#date");
  const tag = await control.evaluate((el) => el.tagName);
  if (tag === "INPUT") {
    await control.fill(iso);
    return;
  }
  await control.click();
  const day = String(Number(iso.slice(8, 10)));
  const month = new Date(`${iso}T12:00:00Z`).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
  // Day buttons are named like "Tuesday, June 16th, 2026"; the text is the day.
  await page.getByRole("button", { name: new RegExp(`${month} ${day}\\w\\w, `) }).click();
}

export interface SearchOptions {
  transfers?: boolean;
  /** ISO date `YYYY-MM-DD`; default is the date already in the form (today). */
  date?: string;
}

/** Fill the search form and submit it. */
export async function runSearch(
  page: Page,
  from: string,
  to: string,
  options: SearchOptions = {},
): Promise<void> {
  await selectStation(page, "Polazna stanica", from);
  await selectStation(page, "Odredišna stanica", to);
  if (options.date) await selectDate(page, options.date);
  if (options.transfers) {
    await page.getByLabel("Traži i putovanja sa jednim presedanjem").check();
  }
  await page.getByRole("button", { name: "Pretraži vozove" }).click();
}
