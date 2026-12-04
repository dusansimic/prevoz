/**
 * Shared test fixtures. One source for both MSW (integration tests) and
 * Playwright (e2e). Works in Node: files are read with node:fs relative to
 * this module.
 *
 * Scenario (all dates are FIXTURE_DATE, departures at or after 06:00):
 * - Beograd Centar -> Novi Sad: 12710 (Soko), 12642, 12790.
 * - Novi Sad -> Beograd Centar: 12711 (Soko), 12643, 12791.
 * - Beograd Centar -> Subotica: 12545 (Soko), 12547, 12549.
 * - Novi Sad -> Subotica: no direct trains. A transfer in Beograd Centar works.
 * - Every other pair: "no trains" page.
 * - E-karta prices exist only for Beograd Centar -> Novi Sad: 12710, 12642.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The date used in every fixture, ISO format. */
export const FIXTURE_DATE = "2026-06-15";
/** Same date in the upstream URL format (dd.MM.yyyy). */
export const FIXTURE_DATE_URL = "15.06.2026";

export const STATION_CODES = {
  beogradCentar: "16052",
  beogradDunav: "16055",
  noviBeograd: "16003",
  zemun: "16002",
  noviSad: "16808",
  subotica: "23450",
  nis: "12551",
  zrenjanin: "22550",
} as const;

/** Upstream station shape, as served by `/api/stanica/`. */
export interface RawStation {
  naziv: string;
  sifra: string;
}

function read(name: string): string {
  return readFileSync(fileURLToPath(new URL(name, import.meta.url)), "utf8");
}

function readJson<T>(name: string): T {
  return JSON.parse(read(name)) as T;
}

export const stations: RawStation[] = readJson("./stations.json");
export const noTrainsHtml: string = read("./direct-none.html");
export const trainDetailsJson: unknown[] = readJson("./vozdetalji1.json");
export const ekartaJson: unknown[] = readJson("./ekarta.json");

const directPages: Record<string, string> = {
  [`${STATION_CODES.beogradCentar}:${STATION_CODES.noviSad}`]: read(
    "./direct-beograd-novisad.html",
  ),
  [`${STATION_CODES.noviSad}:${STATION_CODES.beogradCentar}`]: read(
    "./direct-novisad-beograd.html",
  ),
  [`${STATION_CODES.beogradCentar}:${STATION_CODES.subotica}`]: read(
    "./direct-beograd-subotica.html",
  ),
};

/** HTML of the direct-results page for a relation. Unknown pair: "no trains". */
export function directFixtureFor(fromCode: string, toCode: string): string {
  return directPages[`${fromCode}:${toCode}`] ?? noTrainsHtml;
}

/** Fold case and diacritics for a simple `term` match like the upstream. */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
}

/**
 * `/api/stanica/?term=` result, like the real upstream (SQL `LIKE`): an empty
 * term returns `[]`, the `%` wildcard returns the full directory.
 */
export function stationsFixtureFor(term: string): RawStation[] {
  const t = fold(term.trim());
  if (!t) return [];
  if (t === "%") return stations;
  return stations.filter((s) => fold(s.naziv).includes(t));
}

/**
 * `/api/vozdetalji1` result. The stop list is fixed. The train number and id
 * come from the request, so every train gets a matching payload.
 */
export function trainDetailsFixtureFor(
  trainNumber?: string,
  trainId?: string,
): unknown[] {
  const [base] = trainDetailsJson as Record<string, unknown>[];
  return [
    {
      ...base,
      BROJVOZA: trainNumber ? trainNumber.padEnd(10) : base?.BROJVOZA,
      IDVOZA: trainId ? Number(trainId) : base?.IDVOZA,
    },
  ];
}

/** `ListaVozova_Web` result. Only Beograd Centar -> Novi Sad is sold online. */
export function ekartaFixtureFor(fromCode: string, toCode: string): unknown[] {
  const sold =
    fromCode === STATION_CODES.beogradCentar && toCode === STATION_CODES.noviSad;
  return sold ? ekartaJson : [];
}

export interface FixtureResponse {
  body: string;
  contentType: string;
}

/**
 * Route one `/redvoznje/...` or `/ekarta/...` request URL to a fixture.
 * Both mocking layers call this, so routing logic lives here only.
 * Returns `null` for a path that is not a known API path.
 */
export function routeUpstream(url: URL): FixtureResponse | null {
  const path = decodeURIComponent(url.pathname);
  const json = (value: unknown): FixtureResponse => ({
    body: JSON.stringify(value),
    contentType: "application/json; charset=utf-8",
  });

  if (path.startsWith("/redvoznje/api/stanica")) {
    return json(stationsFixtureFor(url.searchParams.get("term") ?? ""));
  }
  if (path.startsWith("/redvoznje/direktni/")) {
    // /redvoznje/direktni/<name>/<code>/<name>/<code>/<dd.MM.yyyy>/<HHmm>/<lang>
    const seg = path.split("/");
    return {
      body: directFixtureFor(seg[4] ?? "", seg[6] ?? ""),
      contentType: "text/html; charset=utf-8",
    };
  }
  if (path.startsWith("/redvoznje/api/vozdetalji1")) {
    return json(
      trainDetailsFixtureFor(
        url.searchParams.get("brojvoza") ?? undefined,
        url.searchParams.get("idvoza") ?? undefined,
      ),
    );
  }
  if (path.startsWith("/ekarta/api/listavozova/ListaVozova_Web")) {
    return json(
      ekartaFixtureFor(
        url.searchParams.get("stanicaod") ?? "",
        url.searchParams.get("stanicado") ?? "",
      ),
    );
  }
  return null;
}
