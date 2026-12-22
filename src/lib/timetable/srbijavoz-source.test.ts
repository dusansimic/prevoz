import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { directFixtureFor, STATION_CODES } from "../../../test/fixtures";
import { TimetableUnavailableError } from "./source";
import { createSrbijavozSource } from "./srbijavoz-source";

const fetchMock = vi.fn<typeof fetch>();
const from = { code: STATION_CODES.beogradCentar, name: "BEOGRAD CENTAR" };
const to = { code: STATION_CODES.noviSad, name: "NOVI SAD" };

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createSrbijavozSource", () => {
  it("asks for the wildcard term, not an empty one (regression guard)", async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    await createSrbijavozSource().listStations();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/redvoznje/api/stanica/?term=%25");
  });

  it("returns the direct trains for a relation and date", async () => {
    fetchMock.mockResolvedValue(new Response(directFixtureFor(from.code, to.code)));
    const trains = await createSrbijavozSource().searchDirect(from, to, "2026-06-15");
    expect(trains.map((t) => t.trainNumber)).toEqual(["12710", "12642", "12790"]);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("15.06.2026");
  });

  it.each([
    ["an HTTP error", () => Promise.resolve(new Response("x", { status: 503 }))],
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["a changed format", () => Promise.resolve(new Response("<h1>Novi sajt</h1>"))],
  ])("reports %s as an unavailable timetable", async (_, answer) => {
    fetchMock.mockImplementation(answer);
    const source = createSrbijavozSource();
    const error = await source.searchDirect(from, to, "2026-06-15").catch((e) => e);
    expect(error).toBeInstanceOf(TimetableUnavailableError);
    expect(error.message).toBe(
      "Red vožnje trenutno nije dostupan. Pokušaj ponovo kasnije.",
    );
    expect(error.cause).toBeInstanceOf(Error);
  });
});
