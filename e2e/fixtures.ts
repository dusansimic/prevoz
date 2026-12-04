import { test as base, expect, type Page, type Route } from "@playwright/test";
import { routeUpstream } from "../test/fixtures";

/** Fixed "now" for every e2e test: only `Date` is faked, timers stay real. */
export const FIXED_NOW = new Date("2026-06-15T04:00:00+02:00");

type Handler = (route: Route) => Promise<void> | void;

async function fulfillFromFixtures(route: Route): Promise<void> {
  const hit = routeUpstream(new URL(route.request().url()));
  if (!hit) {
    await route.fulfill({ status: 404, body: "Not found" });
    return;
  }
  await route.fulfill({
    status: 200,
    contentType: hit.contentType,
    body: hit.body,
  });
}

export interface MockUpstream {
  /**
   * Replace the handler for URLs that match `pattern` (glob or RegExp), for
   * example `override(/\/redvoznje\/direktni\//, (r) => r.fulfill({ status: 500 }))`.
   * Later overrides win. Call it before `page.goto`.
   */
  override(pattern: string | RegExp, handler: Handler): Promise<void>;
  /** Shortcut: answer matching requests with an HTTP error status. */
  fail(pattern: string | RegExp, status?: number): Promise<void>;
}

async function install(page: Page): Promise<MockUpstream> {
  await page.clock.setFixedTime(FIXED_NOW);
  await page.route("**/redvoznje/**", fulfillFromFixtures);
  await page.route("**/ekarta/**", fulfillFromFixtures);
  const override: MockUpstream["override"] = async (pattern, handler) => {
    await page.route(pattern, handler);
  };
  return {
    override,
    fail: (pattern, status = 500) =>
      override(pattern, (route) => route.fulfill({ status, body: "Mocked error" })),
  };
}

export const test = base.extend<{ mockUpstream: MockUpstream }>({
  mockUpstream: [
    async ({ page }, use) => {
      await use(await install(page));
    },
    { auto: true },
  ],
});

export { expect };
