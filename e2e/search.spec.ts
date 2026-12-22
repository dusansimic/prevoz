import type { Locator, Page } from "@playwright/test";
import { expect, type MockUpstream, test } from "./fixtures";
import { runSearch, selectStation } from "./helpers";

const DIRECT_HEADING = "Direktni vozovi";

const summaryButton = (page: Page) =>
  page.getByRole("button", { name: /Izmeni pretragu/ });
const editSheet = (page: Page) => page.getByRole("dialog", { name: "Izmeni pretragu" });
const resultsHeading = (page: Page) => page.getByRole("heading", { level: 1 });

/** Long station names and a four-digit fare for every train. */
async function stressData(page: Page, mockUpstream: MockUpstream): Promise<void> {
  const stations = [
    { sifra: "16052", naziv: "BEOGRAD CENTAR PROKOP GLAVNA STANICA" },
    { sifra: "16808", naziv: "SREMSKA MITROVICA TERETNA STANICA" },
    { sifra: "23450", naziv: "PETROVARADINSKOSTANIČNOSTAJALIŠTE" },
  ];
  const fares = [12710, 12642, 12790, 12711, 12643, 12791, 12545, 12547, 12549].map(
    (brvoz) => ({ brvoz, cenau: 1320, vrsta_saobracaja: "U" }),
  );
  await mockUpstream.override(/\/redvoznje\/api\/stanica/, (route) =>
    route.fulfill({ json: stations }),
  );
  await mockUpstream.override(/ListaVozova_Web/, (route) =>
    route.fulfill({ json: fares }),
  );
  await page.goto("/");
}

/** Pairs of the parts of a result button that overlap. */
async function overlaps(button: Locator): Promise<string[]> {
  return button.evaluate((element) => {
    const parts = [...element.querySelectorAll("span, svg.lucide-chevron-down")]
      .filter(
        (node) =>
          node.matches("svg") ||
          // Only leaf text: a clock may sit in a wrapper with the same text.
          (node.children.length === 0 &&
            /^(\d\d:\d\d( – \d\d:\d\d)?|Voz \d+|od .*RSD)$/.test(node.textContent ?? "")),
      )
      .map((node) => ({
        name: node.textContent || "chevron",
        box: node.getBoundingClientRect(),
      }))
      .filter(({ box }) => box.width > 0);
    return parts.flatMap((a, i) =>
      parts
        .slice(i + 1)
        .filter(
          (b) =>
            a.box.left < b.box.right - 0.5 &&
            b.box.left < a.box.right - 0.5 &&
            a.box.top < b.box.bottom - 0.5 &&
            b.box.top < a.box.bottom - 0.5,
        )
        .map((b) => `${a.name} / ${b.name}`),
    );
  });
}

async function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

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
    await expect(page.getByText(/Red vožnje trenutno nije dostupan/)).toHaveCount(0);
  });

  test("shows an error when the direct search fails", async ({ page, mockUpstream }) => {
    // Registered after page.goto in beforeEach: routes still apply to new requests.
    await mockUpstream.fail(/\/redvoznje\/direktni\//, 500);
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");

    await expect(page.getByText(/Red vožnje trenutno nije dostupan/)).toBeVisible();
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

test.describe("search form", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("swaps a partial selection", async ({ page }) => {
    await selectStation(page, "Polazna stanica", "NIŠ");
    await page.getByRole("button", { name: "Zameni stanice" }).click();

    await expect(page.getByLabel("Polazna stanica")).toHaveText("Izaberi stanicu…");
    await expect(page.getByLabel("Odredišna stanica")).toHaveText("NIŠ");
  });
});

test.describe("narrow layout", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");
  });

  test("replaces the form with the summary and focuses the results", async ({ page }) => {
    await expect(resultsHeading(page)).toBeFocused();
    await expect(summaryButton(page)).toHaveAccessibleName(
      /Izmeni pretragu: BEOGRAD CENTAR do NOVI SAD pon, 15\. 06\. 2026\. · direktni/,
    );
    await expect(page.getByRole("combobox")).toHaveCount(0);
  });

  test("closes the picker and then the edit sheet", async ({ page }) => {
    await summaryButton(page).click();
    await expect(
      editSheet(page).getByRole("heading", { name: "Izmeni pretragu" }),
    ).toBeFocused();
    await expect(page.locator("#date")).toHaveAttribute("type", "date");

    await page.locator("#from").click();
    const picker = page.getByRole("dialog", { name: "Polazna stanica" });
    await expect(picker.getByPlaceholder("Pretraži stanice…")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(picker).toHaveCount(0);
    await expect(editSheet(page)).toBeVisible();
    await expect(page.locator("#from")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(summaryButton(page)).toBeFocused();
  });

  test("drops a cancelled draft and searches a submitted one", async ({ page }) => {
    await summaryButton(page).click();
    await selectStation(page, "Odredišna stanica", "SUBOTICA");
    await editSheet(page).getByRole("button", { name: "Zatvori" }).click();
    await expect(summaryButton(page)).toContainText("NOVI SAD");
    await expect(page.getByRole("button", { name: /Voz 12710/ })).toBeVisible();

    await summaryButton(page).click();
    await expect(page.locator("#to")).toHaveText("NOVI SAD");
    await selectStation(page, "Odredišna stanica", "SUBOTICA");
    await editSheet(page).getByRole("button", { name: "Pretraži vozove" }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(summaryButton(page)).toContainText("SUBOTICA");
    await expect(resultsHeading(page)).toBeFocused();
    await expect(page.getByRole("button", { name: /Voz 12545/ })).toBeVisible();
  });
});

test.describe("layout from 640 to 1023", () => {
  test.use({ viewport: { width: 800, height: 900 } });

  test("uses touch controls in the edit sheet, and crossing 1024 closes it", async ({
    page,
  }) => {
    let requests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/redvoznje/direktni/")) requests++;
    });
    await page.goto("/");
    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");

    await summaryButton(page).click();
    await expect(page.locator("#date")).toHaveAttribute("type", "date");
    await selectStation(page, "Odredišna stanica", "SUBOTICA");

    await page.setViewportSize({ width: 1280, height: 832 });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("#to")).toHaveText("NOVI SAD");
    await expect(page.getByRole("button", { name: /Voz 12710/ })).toBeVisible();

    await page.setViewportSize({ width: 800, height: 900 });
    await expect(summaryButton(page)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(requests).toBe(1);
  });
});

test.describe("wide layout", () => {
  test.use({ viewport: { width: 1280, height: 832 } });

  test("moves the form to the left of the results", async ({ page }) => {
    await page.goto("/");
    const form = page.locator("form");
    const before = await form.boundingBox();
    // Centered, at most 480px wide.
    expect(before?.width).toBeLessThanOrEqual(480);
    expect((before?.x ?? 0) * 2 + (before?.width ?? 0)).toBeCloseTo(1280, -1);

    await runSearch(page, "BEOGRAD CENTAR", "NOVI SAD");
    const card = page.getByRole("button", { name: /Voz 12710/ });
    await expect(card).toBeVisible();
    await expect(resultsHeading(page)).toBeVisible();
    await expect(summaryButton(page)).toHaveCount(0);

    const after = await form.boundingBox();
    const results = await card.boundingBox();
    expect((after?.x ?? 0) + (after?.width ?? 0)).toBeLessThan(results?.x ?? 0);
  });
});

test.describe("sticky summary", () => {
  test.use({ viewport: { width: 390, height: 600 } });

  test("does not cover the focused element", async ({ page }) => {
    await page.goto("/");
    await runSearch(page, "NOVI SAD", "SUBOTICA", { transfers: true });
    const legs = page.getByRole("button", { name: /Voz \d+/ });
    await expect(legs).toHaveCount(6);

    await legs.last().focus();
    const summary = summaryButton(page);
    await expect(summary).toBeInViewport();
    // Backwards, so each step scrolls the focused leg up toward the summary.
    for (let i = 4; i >= 0; i--) {
      await page.keyboard.press("Shift+Tab");
      await expect(legs.nth(i)).toBeFocused();
      const bottom = (await summary.boundingBox()) ?? { y: 0, height: 0 };
      const leg = await legs.nth(i).boundingBox();
      expect(leg?.y).toBeGreaterThanOrEqual(bottom.y + bottom.height);
    }
  });
});

test("shows the fare and the stops of one leg", async ({ page, mockUpstream }) => {
  await stressData(page, mockUpstream);
  await runSearch(
    page,
    "SREMSKA MITROVICA TERETNA STANICA",
    "PETROVARADINSKOSTANIČNOSTAJALIŠTE",
    { transfers: true },
  );

  const leg = page.getByRole("button", { name: /Voz 12711/ });
  await expect(leg).toContainText(/od 1\.320 RSD/);
  await leg.click();
  await expect(leg).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("listitem")).toHaveCount(6);
});

for (const width of [320, 360, 390, 412]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("results fit without overlap", async ({ page, mockUpstream }) => {
      await stressData(page, mockUpstream);
      const relations: [string, string][] = [
        ["BEOGRAD CENTAR PROKOP GLAVNA STANICA", "SREMSKA MITROVICA TERETNA STANICA"],
        ["SREMSKA MITROVICA TERETNA STANICA", "PETROVARADINSKOSTANIČNOSTAJALIŠTE"],
      ];
      for (const [from, to] of relations) {
        await page.goto("/");
        await runSearch(page, from, to, { transfers: true });
        await expect(page.getByRole("progressbar")).toHaveCount(0);
        const buttons = page.getByRole("button", { name: /Voz \d+/ });
        await expect(buttons.first()).toContainText(/od 1\.320 RSD/);

        for (const button of await buttons.all()) {
          expect(await overlaps(button)).toEqual([]);
        }
        expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
      }
    });
  });
}
