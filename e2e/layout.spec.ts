/** Phone layouts: the on-screen keyboard, large text and landscape. */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { selectStation } from "./helpers";

/** A touch screen, so the station picker is full screen. */
const phone = (width: number, height: number) => ({
  viewport: { width, height },
  isMobile: true,
  hasTouch: true,
});

function screenSize(page: Page): { width: number; height: number } {
  const size = page.viewportSize();
  if (!size) throw new Error("no viewport");
  return size;
}

/** What an on-screen keyboard does: it shrinks and moves the visual viewport. */
async function setVisibleArea(page: Page, height: number, offsetTop: number) {
  await page.evaluate(
    (area) => {
      const viewport = window.visualViewport;
      if (!viewport) throw new Error("no visualViewport");
      Object.defineProperties(viewport, {
        height: { configurable: true, get: () => area.height },
        offsetTop: { configurable: true, get: () => area.offsetTop },
      });
      viewport.dispatchEvent(new Event("resize"));
    },
    { height, offsetTop },
  );
}

/**
 * Scroll with the wheel, as a user can (a clipped box does not scroll), then
 * require the whole control on the screen, on top and large enough for its text.
 */
async function expectReachable(page: Page, control: Locator): Promise<void> {
  const { width, height } = screenSize(page);
  await expect(async () => {
    const box = await control.boundingBox();
    if (box && (box.y < 0 || box.y + box.height > height)) {
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, box.y + box.height / 2 - height / 2);
    }
    await expect(control).toBeInViewport({ ratio: 0.99, timeout: 1000 });
  }).toPass();

  const state = await control.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return {
      covered: !element.contains(hit),
      clipped:
        element.scrollWidth > element.clientWidth + 1 ||
        element.scrollHeight > element.clientHeight + 1,
    };
  });
  expect(state).toEqual({ covered: false, clipped: false });
}

/** Neither the page nor an open dialog scrolls sideways. */
async function expectNoOverflow(page: Page): Promise<void> {
  // With `isMobile`, wide content also widens `innerWidth`: use the screen width.
  const overflow = await page.evaluate(
    (width) =>
      Math.max(
        document.documentElement.scrollWidth - width,
        ...[...document.querySelectorAll("dialog[open] > div")].map(
          (box) => box.scrollWidth - box.clientWidth,
        ),
      ),
    screenSize(page).width,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("station picker above the keyboard", () => {
  test.use(phone(390, 844));

  test("follows the visible area and back", async ({ page, mockUpstream }) => {
    const stations = Array.from({ length: 30 }, (_, i) => ({
      sifra: String(10000 + i),
      naziv: `STANICA ${i + 1}`,
    }));
    await mockUpstream.override(/\/redvoznje\/api\/stanica/, (route) =>
      route.fulfill({ json: stations }),
    );
    await page.goto("/");
    await page.getByLabel("Polazna stanica").click();
    const picker = page.getByRole("dialog", { name: "Polazna stanica" });
    const input = picker.getByPlaceholder("Pretraži stanice…");
    await expect(input).toBeFocused();
    const box = () => picker.boundingBox();

    await setVisibleArea(page, 420, 120);
    await expect.poll(box).toMatchObject({ y: 120, height: 420 });

    const last = picker.getByRole("option", { name: "STANICA 30" });
    await expect(last).not.toBeInViewport();
    await picker.getByRole("listbox").hover();
    await page.mouse.wheel(0, 5000);
    await expect(last).toBeInViewport({ ratio: 0.99 });
    const row = await last.boundingBox();
    expect(row?.y).toBeGreaterThanOrEqual(120);
    expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(540);
    // Only the list scrolled: the search field stays in the visible area.
    expect((await input.boundingBox())?.y).toBeGreaterThanOrEqual(120);

    await setVisibleArea(page, 844, 0);
    await expect.poll(box).toMatchObject({ y: 0, height: 844 });
  });
});

const tightScreens = [
  { name: "200% text at 390px", size: phone(390, 844), fontSize: "200%" },
  { name: "landscape 844x390", size: phone(844, 390), fontSize: "100%" },
];

for (const { name, size, fontSize } of tightScreens) {
  test.describe(name, () => {
    test.use(size);

    async function open(page: Page, path: string): Promise<void> {
      await page.goto(path);
      await page.addStyleTag({ content: `html { font-size: ${fontSize} }` });
    }

    test("home, results and edit sheet keep their controls", async ({ page }) => {
      const swap = page.getByRole("button", { name: "Zameni stanice" });
      const submit = page.getByRole("button", { name: "Pretraži vozove" });
      const close = (dialog: string) =>
        page
          .getByRole("dialog", { name: dialog })
          .getByRole("button", { name: "Zatvori" });

      await open(page, "/");
      await expectNoOverflow(page);
      await page.getByLabel("Polazna stanica").click();
      await expectNoOverflow(page);
      await expectReachable(page, close("Polazna stanica"));
      await close("Polazna stanica").click();
      await selectStation(page, "Polazna stanica", "BEOGRAD CENTAR");
      await selectStation(page, "Odredišna stanica", "NOVI SAD");
      await expectReachable(page, swap);
      await expectReachable(page, submit);
      await submit.click();

      const fares = page.getByRole("button", { name: /Voz \d+.*od \d+ RSD/ });
      await expect(fares).toHaveCount(2);
      await expectNoOverflow(page);
      const summary = page.getByRole("button", { name: /Izmeni pretragu/ });
      await expectReachable(page, summary);
      await summary.click();

      await expectNoOverflow(page);
      await expectReachable(page, close("Izmeni pretragu"));
      await expectReachable(page, swap);
      await expectReachable(page, submit);
      await page.getByLabel("Odredišna stanica").click();
      await expectNoOverflow(page);
      await expectReachable(page, close("Odredišna stanica"));
    });

    test("settings can be saved", async ({ page }) => {
      await open(page, "/settings");
      await expectNoOverflow(page);
      const save = page.getByRole("button", { name: "Sačuvaj" });
      await expectReachable(page, save);
      await save.click();
      await expect(page.getByRole("status")).toHaveText("Sačuvano.");
      await expectNoOverflow(page);
    });
  });
}
