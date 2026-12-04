/**
 * Contract test: the shared fixtures must parse with the vendored SDK parsers.
 * It guards the integration and e2e suites against a broken fixture.
 */
import { describe, expect, it } from "vitest";
import {
  parseDirectResults,
  parseStations,
  parseTrainDetails,
} from "../../src/lib/srbijavoz-sdk/parse";
import {
  directFixtureFor,
  ekartaJson,
  FIXTURE_DATE,
  FIXTURE_DATE_URL,
  noTrainsHtml,
  type RawStation,
  routeUpstream,
  STATION_CODES,
  stations,
  trainDetailsFixtureFor,
  trainDetailsJson,
} from "./index";

const C = STATION_CODES;

function direct(from: string, to: string) {
  return parseDirectResults(directFixtureFor(from, to), "fixture");
}

function summary(trains: ReturnType<typeof direct>) {
  return trains.map((t) => ({
    number: t.trainNumber,
    dep: t.departureTime,
    arr: t.arrivalTime,
    soko: t.soko,
  }));
}

describe("stations fixture", () => {
  it("parses to the eight expected stations", () => {
    const parsed = parseStations(stations as RawStation[]);
    expect(parsed).toEqual([
      { code: "16052", name: "BEOGRAD CENTAR" },
      { code: "16055", name: "BEOGRAD DUNAV" },
      { code: "16003", name: "NOVI BEOGRAD" },
      { code: "16002", name: "ZEMUN" },
      { code: "16808", name: "NOVI SAD" },
      { code: "23450", name: "SUBOTICA" },
      { code: "12551", name: "NIŠ" },
      { code: "22550", name: "ZRENJANIN" },
    ]);
  });

  it("uses codes matching STATION_CODES", () => {
    const codes = parseStations(stations as RawStation[]).map((s) => s.code);
    expect(codes.sort()).toEqual(Object.values(C).sort());
  });
});

describe("direct results fixtures", () => {
  it("Beograd Centar -> Novi Sad has three trains, one Soko", () => {
    const trains = direct(C.beogradCentar, C.noviSad);
    expect(summary(trains)).toEqual([
      { number: "12710", dep: "06:10", arr: "06:58", soko: true },
      { number: "12642", dep: "08:15", arr: "09:20", soko: false },
      { number: "12790", dep: "10:40", arr: "12:05", soko: false },
    ]);
  });

  it("Novi Sad -> Beograd Centar has three trains, one Soko", () => {
    const trains = direct(C.noviSad, C.beogradCentar);
    expect(summary(trains)).toEqual([
      { number: "12711", dep: "07:30", arr: "08:20", soko: true },
      { number: "12643", dep: "09:45", arr: "10:50", soko: false },
      { number: "12791", dep: "12:00", arr: "13:25", soko: false },
    ]);
  });

  it("Beograd Centar -> Subotica has three trains", () => {
    const trains = direct(C.beogradCentar, C.subotica);
    expect(summary(trains).map((t) => t.number)).toEqual(["12545", "12547", "12549"]);
  });

  it("every train is on the fixture date and departs at or after 06:00", () => {
    const all = [
      ...direct(C.beogradCentar, C.noviSad),
      ...direct(C.noviSad, C.beogradCentar),
      ...direct(C.beogradCentar, C.subotica),
    ];
    expect(all).toHaveLength(9);
    for (const t of all) {
      expect(t.departureDate).toBe(FIXTURE_DATE);
      expect(t.arrivalDate).toBe(FIXTURE_DATE);
      expect(t.departureTime >= "06:00").toBe(true);
    }
  });

  it("detailsRef carries ids, date and station codes", () => {
    const [first] = direct(C.beogradCentar, C.noviSad);
    expect(first?.detailsRef).toEqual({
      trainId: "2101",
      trainNumber: "12710",
      date: FIXTURE_DATE,
      fromCode: C.beogradCentar,
      toCode: C.noviSad,
    });
  });

  it("Novi Sad -> Subotica and other pairs have no trains", () => {
    expect(direct(C.noviSad, C.subotica)).toEqual([]);
    expect(direct(C.nis, C.zrenjanin)).toEqual([]);
    expect(parseDirectResults(noTrainsHtml, "fixture")).toEqual([]);
  });
});

describe("train details fixture", () => {
  it("parses with a stop list", () => {
    const details = parseTrainDetails(trainDetailsJson as never, "fixture");
    expect(details.trainNumber).toBe("12710");
    expect(details.trainId).toBe(2101);
    expect(details.stops.length).toBeGreaterThan(2);
    expect(details.stops[0]).toMatchObject({
      code: C.beogradCentar,
      name: "BEOGRAD CENTAR",
      sequence: 1,
      departure: "06:10",
    });
    expect(details.stops.map((s) => s.code)).toContain(C.noviSad);
  });

  it("the per-request payload copies the train number and id", () => {
    const details = parseTrainDetails(
      trainDetailsFixtureFor("12642", "2102") as never,
      "fixture",
    );
    expect(details.trainNumber).toBe("12642");
    expect(details.trainId).toBe(2102);
  });
});

describe("e-karta fixture", () => {
  it("prices only two of the three Beograd Centar -> Novi Sad trains", () => {
    const rows = ekartaJson as { brvoz: number; cenau: number }[];
    expect(rows.map((r) => r.brvoz)).toEqual([12710, 12642]);
    for (const r of rows) expect(r.cenau).toBeGreaterThan(0);
  });
});

describe("routeUpstream", () => {
  const url = (path: string) => new URL(path, "http://localhost");
  const read = (path: string) => {
    const res = routeUpstream(url(path));
    if (!res) throw new Error(`no route for ${path}`);
    return res;
  };

  it("stations: empty term returns []", () => {
    const res = read("/redvoznje/api/stanica/?term=");
    expect(res.contentType).toContain("application/json");
    expect(JSON.parse(res.body)).toEqual([]);
  });

  it("stations: missing term returns []", () => {
    expect(JSON.parse(read("/redvoznje/api/stanica/").body)).toEqual([]);
  });

  it("stations: % returns all eight", () => {
    const body = JSON.parse(read("/redvoznje/api/stanica/?term=%25").body);
    expect(body).toHaveLength(8);
  });

  it("stations: a term filters accent-insensitively", () => {
    const body = JSON.parse(
      read("/redvoznje/api/stanica/?term=nis").body,
    ) as RawStation[];
    expect(body.map((s) => s.naziv)).toEqual(["NIŠ"]);
  });

  it("direct: selects the page by from and to codes", () => {
    const path = (a: string, b: string) =>
      `/redvoznje/direktni/FROM/${a}/TO/${b}/${FIXTURE_DATE_URL}/0000/sr`;
    const res = read(path(C.beogradCentar, C.noviSad));
    expect(res.contentType).toContain("text/html");
    expect(res.body).toBe(directFixtureFor(C.beogradCentar, C.noviSad));
    expect(parseDirectResults(res.body, "u")).toHaveLength(3);
    expect(read(path(C.noviSad, C.subotica)).body).toBe(noTrainsHtml);
  });

  it("train details: uses the request's brojvoza and idvoza", () => {
    const res = read("/redvoznje/api/vozdetalji1?brojvoza=12642&idvoza=2102");
    const details = parseTrainDetails(JSON.parse(res.body), "u");
    expect(details.trainNumber).toBe("12642");
    expect(details.trainId).toBe(2102);
  });

  it("e-karta: priced only for Beograd Centar -> Novi Sad", () => {
    const base = "/ekarta/api/listavozova/ListaVozova_Web";
    const sold = read(`${base}?stanicaod=${C.beogradCentar}&stanicado=${C.noviSad}`);
    expect(JSON.parse(sold.body)).toHaveLength(2);
    const none = read(`${base}?stanicaod=${C.noviSad}&stanicado=${C.beogradCentar}`);
    expect(JSON.parse(none.body)).toEqual([]);
  });

  it("returns null for an unknown path", () => {
    expect(routeUpstream(url("/something/else"))).toBeNull();
  });
});
