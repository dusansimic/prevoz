import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Station } from "@/lib/srbijavoz-sdk/types";

const mocks = vi.hoisted(() => ({
  searchStations: vi.fn<(term: string) => Promise<Station[]>>(),
  searchDirect: vi.fn(),
  getTrainDetails: vi.fn(),
  fetchEkartaTrains:
    vi.fn<
      (
        from: string,
        to: string,
        date: string,
      ) => Promise<{ brvoz: number; cenau: number; vrsta_saobracaja: string }[]>
    >(),
  planOneTransfer: vi.fn(),
}));

vi.mock("@/lib/sdk", () => ({
  sv: {
    searchStations: mocks.searchStations,
    searchDirect: mocks.searchDirect,
    getTrainDetails: mocks.getTrainDetails,
  },
}));
vi.mock("@/lib/ekarta", () => ({ fetchEkartaTrains: mocks.fetchEkartaTrains }));
vi.mock("@/lib/transfers", () => ({ planOneTransfer: mocks.planOneTransfer }));

type Service = typeof import("@/services/train-service");

/** Fresh module per test: the service keeps module-level caches. */
async function load(): Promise<Service> {
  vi.resetModules();
  return import("@/services/train-service");
}

const st = (code: string, name: string): Station => ({ code, name });

const DIRECTORY: Station[] = [
  st("1", "ZEMUN"),
  st("2", "BEOGRAD DUNAV"),
  st("3", "NIŠ"),
  st("4", "BEOGRAD CENTAR"),
  st("5", "ČAČAK"),
  st("6", "NOVI SAD"),
  st("7", "NOVI BEOGRAD"),
];

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.searchStations.mockResolvedValue(DIRECTORY);
});

describe("isBelgradeStation", () => {
  it("is true for names starting with BEOGRAD", async () => {
    const { isBelgradeStation } = await load();
    expect(isBelgradeStation(st("4", "BEOGRAD CENTAR"))).toBe(true);
    expect(isBelgradeStation(st("4", "  beograd dunav "))).toBe(true);
  });

  it("is false for other stations, even with Beograd inside the name", async () => {
    const { isBelgradeStation } = await load();
    expect(isBelgradeStation(st("6", "NOVI SAD"))).toBe(false);
    expect(isBelgradeStation(st("7", "NOVI BEOGRAD"))).toBe(false);
  });
});

describe("getStations", () => {
  it("asks the SDK for the wildcard term, not an empty one (regression guard)", async () => {
    const { getStations, ALL_STATIONS_TERM } = await load();
    await getStations();
    expect(ALL_STATIONS_TERM).toBe("%");
    expect(mocks.searchStations).toHaveBeenCalledTimes(1);
    expect(mocks.searchStations).toHaveBeenCalledWith("%");
  });

  it("caches: two awaits make one SDK call", async () => {
    const { getStations } = await load();
    const [a, b] = [await getStations(), await getStations()];
    expect(a).toBe(b);
    expect(mocks.searchStations).toHaveBeenCalledTimes(1);
  });

  it("shares one in-flight request between concurrent callers", async () => {
    const { getStations } = await load();
    await Promise.all([getStations(), getStations()]);
    expect(mocks.searchStations).toHaveBeenCalledTimes(1);
  });

  it("retries after a rejection", async () => {
    const { getStations } = await load();
    mocks.searchStations.mockRejectedValueOnce(new Error("network"));
    await expect(getStations()).rejects.toThrow("network");
    await expect(getStations()).resolves.toEqual(DIRECTORY);
    expect(mocks.searchStations).toHaveBeenCalledTimes(2);
  });
});

describe("filterStations", () => {
  it("puts Belgrade stations first, then sorts alphabetically in Serbian", async () => {
    const { filterStations } = await load();
    const names = (await filterStations("")).map((s) => s.name);
    expect(names).toEqual([
      "BEOGRAD CENTAR",
      "BEOGRAD DUNAV",
      "ČAČAK",
      "NIŠ",
      "NOVI BEOGRAD",
      "NOVI SAD",
      "ZEMUN",
    ]);
  });

  it("keeps the input order when belgradeFirst is false", async () => {
    const { filterStations } = await load();
    const names = (await filterStations("", { belgradeFirst: false })).map((s) => s.name);
    expect(names).toEqual(DIRECTORY.map((s) => s.name));
  });

  it("matches accent-insensitively and case-insensitively", async () => {
    const { filterStations } = await load();
    expect((await filterStations("nis")).map((s) => s.name)).toEqual(["NIŠ"]);
    expect((await filterStations("CACAK")).map((s) => s.name)).toEqual(["ČAČAK"]);
    expect((await filterStations("  Novi ")).map((s) => s.name)).toEqual([
      "NOVI BEOGRAD",
      "NOVI SAD",
    ]);
  });

  it("matches the term anywhere in the name", async () => {
    const { filterStations } = await load();
    expect((await filterStations("dunav")).map((s) => s.name)).toEqual(["BEOGRAD DUNAV"]);
  });

  it("returns everything for a blank term and nothing for no match", async () => {
    const { filterStations } = await load();
    expect(await filterStations("   ")).toHaveLength(DIRECTORY.length);
    expect(await filterStations("xyz")).toEqual([]);
  });

  it("respects the limit", async () => {
    const { filterStations } = await load();
    const names = (await filterStations("", { limit: 2 })).map((s) => s.name);
    expect(names).toEqual(["BEOGRAD CENTAR", "BEOGRAD DUNAV"]);
  });

  it("does not mutate the cached directory", async () => {
    const { filterStations, getStations } = await load();
    await filterStations("");
    const cached = await getStations();
    expect(cached.map((s) => s.name)).toEqual(DIRECTORY.map((s) => s.name));
  });
});

describe("getEkartaOffers", () => {
  it("maps String(brvoz) to cenau", async () => {
    const { getEkartaOffers } = await load();
    mocks.fetchEkartaTrains.mockResolvedValue([
      { brvoz: 12710, cenau: 480, vrsta_saobracaja: "U" },
      { brvoz: 12642, cenau: 350, vrsta_saobracaja: "U" },
    ]);
    const offers = await getEkartaOffers("16052", "16808", "2026-06-15");
    expect(offers.get("12710")).toBe(480);
    expect(offers.get("12642")).toBe(350);
    expect(offers.has("12790")).toBe(false);
    expect(mocks.fetchEkartaTrains).toHaveBeenCalledWith("16052", "16808", "2026-06-15");
  });

  it("fetches once per relation key", async () => {
    const { getEkartaOffers } = await load();
    mocks.fetchEkartaTrains.mockResolvedValue([]);
    await Promise.all([
      getEkartaOffers("1", "2", "2026-06-15"),
      getEkartaOffers("1", "2", "2026-06-15"),
    ]);
    await getEkartaOffers("1", "2", "2026-06-15");
    expect(mocks.fetchEkartaTrains).toHaveBeenCalledTimes(1);

    await getEkartaOffers("2", "1", "2026-06-15");
    await getEkartaOffers("1", "2", "2026-06-16");
    expect(mocks.fetchEkartaTrains).toHaveBeenCalledTimes(3);
  });

  it("returns an empty map on failure and refetches on the next call", async () => {
    const { getEkartaOffers } = await load();
    mocks.fetchEkartaTrains.mockRejectedValueOnce(new Error("e-karta HTTP 500"));
    const failed = await getEkartaOffers("1", "2", "2026-06-15");
    expect(failed.size).toBe(0);

    mocks.fetchEkartaTrains.mockResolvedValueOnce([
      { brvoz: 1, cenau: 100, vrsta_saobracaja: "U" },
    ]);
    const retried = await getEkartaOffers("1", "2", "2026-06-15");
    expect(retried.get("1")).toBe(100);
    expect(mocks.fetchEkartaTrains).toHaveBeenCalledTimes(2);
  });
});

describe("planTransfers", () => {
  it("passes only Belgrade candidates, alphabetically ordered", async () => {
    const { planTransfers } = await load();
    mocks.planOneTransfer.mockResolvedValue([]);
    const from = st("6", "NOVI SAD");
    const to = st("9", "SUBOTICA");
    await planTransfers(from, to, "2026-06-15");

    expect(mocks.planOneTransfer).toHaveBeenCalledTimes(1);
    const [f, t, date, candidates] = mocks.planOneTransfer.mock.calls[0] ?? [];
    expect(f).toBe(from);
    expect(t).toBe(to);
    expect(date).toBe("2026-06-15");
    expect((candidates as Station[]).map((s) => s.name)).toEqual([
      "BEOGRAD CENTAR",
      "BEOGRAD DUNAV",
    ]);
  });

  it("forwards options and returns the planner result", async () => {
    const { planTransfers } = await load();
    const result = [{ id: "j" }];
    mocks.planOneTransfer.mockResolvedValue(result);
    const options = { minTransferMinutes: 5, maxTransferMinutes: 120 };
    const out = await planTransfers(
      st("6", "NOVI SAD"),
      st("9", "SUBOTICA"),
      "d",
      options,
    );
    expect(mocks.planOneTransfer.mock.calls[0]?.[4]).toBe(options);
    expect(out).toBe(result);
  });
});

describe("passthrough helpers", () => {
  it("searchDirect calls the SDK with named params", async () => {
    const { searchDirect } = await load();
    mocks.searchDirect.mockResolvedValue([]);
    const from = st("1", "A");
    const to = st("2", "B");
    await searchDirect(from, to, "2026-06-15");
    expect(mocks.searchDirect).toHaveBeenCalledWith({ from, to, date: "2026-06-15" });
  });
});
