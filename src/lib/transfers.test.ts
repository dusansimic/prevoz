import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DirectTrain, Station } from "@/lib/srbijavoz-sdk/types";
import {
  DEFAULT_TRANSFER_SORT,
  planOneTransfer,
  sortJourneys,
  type TransferSort,
} from "@/lib/transfers";
import type { TransferJourney } from "@/lib/types";

const { searchDirect } = vi.hoisted(() => ({
  searchDirect:
    vi.fn<(from: Station, to: Station, dateIso: string) => Promise<DirectTrain[]>>(),
}));

vi.mock("@/lib/timetable", () => ({ timetable: { searchDirect } }));

const DAY = "2026-06-15";
const NEXT_DAY = "2026-06-16";

function station(code: string, name = `ST ${code}`): Station {
  return { code, name };
}

function train(
  number: string,
  dep: string,
  arr: string,
  opts: { depDate?: string; arrDate?: string } = {},
): DirectTrain {
  const depDate = opts.depDate ?? DAY;
  const arrDate = opts.arrDate ?? depDate;
  return {
    trainNumber: number,
    departureTime: dep,
    departureDate: depDate,
    arrivalTime: arr,
    arrivalDate: arrDate,
    duration: "00:00",
    delay: "",
    rank: "REGIO VOZ",
    soko: false,
    offers: [],
    note: "",
    detailsRef: {
      trainId: number,
      trainNumber: number,
      date: depDate,
      fromCode: "0",
      toCode: "0",
    },
  };
}

type Result = DirectTrain[] | Error;

/** Fake `searchDirect` keyed by `from>to` station codes. Unknown pair: no trains. */
function fakeRelations(relations: Record<string, Result>): void {
  searchDirect.mockImplementation(async (from, to) => {
    const result = relations[`${from.code}>${to.code}`] ?? [];
    if (result instanceof Error) throw result;
    return result;
  });
}

const A = station("A", "A");
const B = station("B", "B");
const X = station("X", "X");
const Y = station("Y", "Y");
const Z = station("Z", "Z");

beforeEach(() => {
  searchDirect.mockReset();
});

describe("planOneTransfer candidates", () => {
  it("skips origin, destination and duplicate candidates", async () => {
    fakeRelations({});
    await planOneTransfer(A, B, DAY, [A, B, X, X, Y]);
    const calls = searchDirect.mock.calls.map(([from, to]) => `${from.code}>${to.code}`);
    expect(calls.sort()).toEqual(["A>X", "A>Y"]);
  });

  it("passes the date to the SDK", async () => {
    fakeRelations({});
    await planOneTransfer(A, B, DAY, [X]);
    expect(searchDirect.mock.calls[0]?.[2]).toBe(DAY);
  });

  it("returns an empty list without candidates", async () => {
    fakeRelations({});
    expect(await planOneTransfer(A, B, DAY, [])).toEqual([]);
    expect(searchDirect).not.toHaveBeenCalled();
  });
});

describe("planOneTransfer pairing", () => {
  it("builds a journey with correct totals and legs", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "09:30", "10:45")],
    });
    const [journey, ...rest] = await planOneTransfer(A, B, DAY, [X]);
    expect(rest).toEqual([]);
    expect(journey).toMatchObject({
      transfer: X,
      departureTime: "08:00",
      departureDate: DAY,
      arrivalTime: "10:45",
      arrivalDate: DAY,
      totalMinutes: 165,
      waitMinutes: 30,
    });
    expect(
      journey?.legs.map((l) => [l.from.code, l.to.code, l.train.trainNumber]),
    ).toEqual([
      ["A", "X", "1"],
      ["X", "B", "2"],
    ]);
  });

  it("pairs each first leg with the earliest valid second leg", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00"), train("3", "10:00", "11:00")],
      "X>B": [
        train("late", "13:00", "14:00"),
        train("early", "09:20", "10:20"),
        train("tooSoon", "09:05", "10:05"),
        train("before", "08:30", "09:30"),
        train("mid", "11:30", "12:30"),
      ],
    });
    const journeys = await planOneTransfer(A, B, DAY, [X]);
    const pairs = journeys.map((j) => j.legs.map((l) => l.train.trainNumber).join(">"));
    expect(pairs).toContain("1>early");
    expect(pairs).toContain("3>mid");
    expect(pairs).toHaveLength(2);
    expect(journeys.find((j) => j.legs[0].train.trainNumber === "1")?.waitMinutes).toBe(
      20,
    );
  });

  it("accepts a layover equal to the minimum (inclusive)", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "09:10", "10:00")],
    });
    const journeys = await planOneTransfer(A, B, DAY, [X], { minTransferMinutes: 10 });
    expect(journeys).toHaveLength(1);
    expect(journeys[0]?.waitMinutes).toBe(10);
  });

  it("rejects a layover below the minimum", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "09:09", "10:00")],
    });
    expect(await planOneTransfer(A, B, DAY, [X], { minTransferMinutes: 10 })).toEqual([]);
  });

  it("accepts a layover equal to the maximum (inclusive)", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "10:00", "11:00")],
    });
    const journeys = await planOneTransfer(A, B, DAY, [X], {
      maxTransferMinutes: 60,
    });
    expect(journeys).toHaveLength(1);
    expect(journeys[0]?.waitMinutes).toBe(60);
  });

  it("rejects a layover above the maximum", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "10:01", "11:00")],
    });
    expect(await planOneTransfer(A, B, DAY, [X], { maxTransferMinutes: 60 })).toEqual([]);
  });

  it("uses the default bounds of 10 and 240 minutes", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "09:09", "10:00"), train("3", "13:01", "14:00")],
      "A>Y": [train("4", "08:00", "09:00")],
      "Y>B": [train("5", "13:00", "14:00")],
    });
    const journeys = await planOneTransfer(A, B, DAY, [X, Y]);
    expect(journeys.map((j) => j.transfer.code)).toEqual(["Y"]);
    expect(journeys[0]?.waitMinutes).toBe(240);
  });

  it("handles an overnight leg that arrives on the next day", async () => {
    fakeRelations({
      "A>X": [train("1", "22:00", "23:30", { arrDate: DAY })],
      "X>B": [train("2", "00:20", "02:00", { depDate: NEXT_DAY })],
    });
    const [journey] = await planOneTransfer(A, B, DAY, [X]);
    expect(journey).toMatchObject({
      departureDate: DAY,
      arrivalDate: NEXT_DAY,
      arrivalTime: "02:00",
      waitMinutes: 50,
      totalMinutes: 240,
    });
  });

  it("handles a first leg that itself crosses midnight", async () => {
    fakeRelations({
      "A>X": [train("1", "23:00", "00:30", { arrDate: NEXT_DAY })],
      "X>B": [train("2", "00:50", "01:50", { depDate: NEXT_DAY })],
    });
    const [journey] = await planOneTransfer(A, B, DAY, [X]);
    expect(journey?.waitMinutes).toBe(20);
    expect(journey?.totalMinutes).toBe(170);
  });
});

describe("planOneTransfer search flow", () => {
  it("does not query the second leg when the first leg is empty", async () => {
    fakeRelations({ "X>B": [train("2", "10:00", "11:00")] });
    const journeys = await planOneTransfer(A, B, DAY, [X]);
    expect(journeys).toEqual([]);
    expect(searchDirect).toHaveBeenCalledTimes(1);
    expect(searchDirect.mock.calls[0]?.[1].code).toBe("X");
  });

  it("skips a relation that throws and keeps the others", async () => {
    fakeRelations({
      "A>X": new Error("upstream down"),
      "A>Y": [train("1", "08:00", "09:00")],
      "Y>B": [train("2", "09:30", "10:30")],
      "A>Z": [train("3", "08:00", "09:00")],
      "Z>B": new Error("parse failed"),
    });
    const journeys = await planOneTransfer(A, B, DAY, [X, Y, Z]);
    expect(journeys.map((j) => j.transfer.code)).toEqual(["Y"]);
  });

  it("rejects when every relation fails", async () => {
    fakeRelations({ "A>X": new Error("down"), "A>Y": new Error("down") });
    await expect(planOneTransfer(A, B, DAY, [X, Y])).rejects.toThrow("down");
  });

  it("does not query the second leg after an abort", async () => {
    const controller = new AbortController();
    searchDirect.mockImplementation(async () => {
      controller.abort();
      return [train("1", "08:00", "09:00")];
    });
    await planOneTransfer(A, B, DAY, [X], { signal: controller.signal });
    expect(searchDirect).toHaveBeenCalledTimes(1);
  });

  it("makes no requests when the signal is already aborted", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "09:30", "10:30")],
    });
    const controller = new AbortController();
    controller.abort();
    const journeys = await planOneTransfer(A, B, DAY, [X, Y], {
      signal: controller.signal,
    });
    expect(journeys).toEqual([]);
    expect(searchDirect).not.toHaveBeenCalled();
  });

  it("calls onProgress once per candidate with correct totals", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "09:30", "10:30")],
      "A>Y": new Error("fail"),
    });
    const onProgress = vi.fn<(done: number, total: number) => void>();
    // A, B and the duplicate X are not counted in the total.
    await planOneTransfer(A, B, DAY, [A, X, X, Y, Z, B], {
      onProgress,
      concurrency: 1,
    });
    expect(onProgress.mock.calls).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it("never exceeds the concurrency limit", async () => {
    let inFlight = 0;
    let peak = 0;
    searchDirect.mockImplementation(async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return [];
    });
    const candidates = Array.from({ length: 8 }, (_, i) => station(`C${i}`));
    await planOneTransfer(A, B, DAY, candidates, { concurrency: 3 });
    expect(searchDirect).toHaveBeenCalledTimes(8);
    expect(peak).toBe(3);
  });
});

describe("planOneTransfer ordering and limits", () => {
  it("sorts by arrival time", async () => {
    fakeRelations({
      "A>X": [train("1", "08:00", "09:00")],
      "X>B": [train("2", "09:30", "12:00")],
      "A>Y": [train("3", "08:00", "09:00")],
      "Y>B": [train("4", "09:30", "10:30")],
    });
    const journeys = await planOneTransfer(A, B, DAY, [X, Y]);
    expect(journeys.map((j) => j.transfer.code)).toEqual(["Y", "X"]);
  });

  it("breaks arrival ties by total minutes", async () => {
    fakeRelations({
      "A>X": [train("1", "07:00", "08:00")],
      "X>B": [train("2", "08:30", "12:00")],
      "A>Y": [train("3", "09:00", "10:00")],
      "Y>B": [train("4", "10:30", "12:00")],
    });
    const journeys = await planOneTransfer(A, B, DAY, [X, Y]);
    expect(journeys.map((j) => j.totalMinutes)).toEqual([180, 300]);
    expect(journeys.map((j) => j.transfer.code)).toEqual(["Y", "X"]);
  });

  it("sorts by date across midnight, not only by clock time", async () => {
    fakeRelations({
      "A>X": [train("1", "22:00", "23:00")],
      "X>B": [train("2", "23:30", "01:00", { arrDate: NEXT_DAY })],
      "A>Y": [train("3", "08:00", "09:00")],
      "Y>B": [train("4", "09:30", "10:30")],
    });
    const journeys = await planOneTransfer(A, B, DAY, [X, Y]);
    expect(journeys.map((j) => j.transfer.code)).toEqual(["Y", "X"]);
  });

  it("returns every valid journey (no cap)", async () => {
    const relations: Record<string, Result> = {};
    const candidates: Station[] = [];
    for (let i = 0; i < 20; i++) {
      const s = station(`C${i}`);
      candidates.push(s);
      relations[`A>${s.code}`] = [train(`a${i}`, "08:00", "09:00")];
      relations[`${s.code}>B`] = [train(`b${i}`, "09:30", "10:30")];
    }
    const late = station("LATE");
    candidates.push(late);
    relations[`A>${late.code}`] = [train("a-late", "21:00", "22:00")];
    relations[`${late.code}>B`] = [train("b-late", "22:30", "23:30")];
    fakeRelations(relations);
    const journeys = await planOneTransfer(A, B, DAY, candidates);
    expect(journeys).toHaveLength(21);
    expect(journeys.at(-1)?.transfer.code).toBe("LATE");
  });

  it("dedupes journeys with the same id", async () => {
    const dup = train("1", "08:00", "09:00");
    fakeRelations({
      "A>X": [dup, { ...dup }],
      "X>B": [train("2", "09:30", "10:30")],
    });
    const journeys = await planOneTransfer(A, B, DAY, [X]);
    expect(journeys).toHaveLength(1);
    expect(journeys[0]?.id).toBe("X:1@08:00>2@09:30");
  });
});

function journey(
  id: string,
  dep: string,
  arr: string,
  opts: { depDate?: string; arrDate?: string } = {},
): TransferJourney {
  const depDate = opts.depDate ?? DAY;
  const arrDate = opts.arrDate ?? depDate;
  const toMin = (d: string, t: string) => Date.parse(`${d}T${t}:00Z`) / 60000;
  return {
    id,
    transfer: X,
    legs: [] as unknown as TransferJourney["legs"],
    departureTime: dep,
    departureDate: depDate,
    arrivalTime: arr,
    arrivalDate: arrDate,
    totalMinutes: toMin(arrDate, arr) - toMin(depDate, dep),
    waitMinutes: 10,
  };
}

const ids = (list: TransferJourney[]) => list.map((j) => j.id);

describe("sortJourneys", () => {
  const a = journey("a", "05:20", "11:00");
  const b = journey("b", "06:47", "09:30");
  const c = journey("c", "08:47", "10:00");
  const input = [a, b, c];

  it("sorts by departure", () => {
    expect(ids(sortJourneys(input, { by: "departure", primary: "arrival" }))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("sorts by arrival", () => {
    expect(ids(sortJourneys(input, { by: "arrival", primary: "departure" }))).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("sorts by both, departure first", () => {
    const tie = journey("t", "05:20", "10:00");
    expect(ids(sortJourneys([a, tie], { by: "both", primary: "departure" }))).toEqual([
      "t",
      "a",
    ]);
  });

  it("sorts by both, arrival first", () => {
    const tie = journey("t", "07:00", "09:30");
    expect(ids(sortJourneys([b, tie], { by: "both", primary: "arrival" }))).toEqual([
      "b",
      "t",
    ]);
  });

  it("breaks full ties by total minutes, then id", () => {
    const longer = journey("z", "05:00", "10:00");
    const shorter = journey("y", "05:00", "10:00");
    const other = journey("x", "05:00", "10:00");
    expect(
      ids(
        sortJourneys([longer, shorter, other], { by: "departure", primary: "arrival" }),
      ),
    ).toEqual(["x", "y", "z"]);
    const quick = journey("q", "05:00", "09:00");
    const slow = journey("s", "04:00", "09:00");
    expect(
      ids(sortJourneys([slow, quick], { by: "arrival", primary: "departure" })),
    ).toEqual(["q", "s"]);
  });

  it("orders journeys across midnight correctly", () => {
    const late = journey("late", "23:30", "01:10", { arrDate: NEXT_DAY });
    const early = journey("early", "23:50", "00:30", { arrDate: NEXT_DAY });
    const morning = journey("morning", "06:00", "07:00");
    expect(
      ids(sortJourneys([late, morning, early], { by: "arrival", primary: "departure" })),
    ).toEqual(["morning", "early", "late"]);
    expect(
      ids(sortJourneys([late, morning, early], { by: "departure", primary: "arrival" })),
    ).toEqual(["morning", "late", "early"]);
  });

  it("does not mutate the input", () => {
    const copy = [...input];
    const out = sortJourneys(input, { by: "arrival", primary: "departure" });
    expect(input).toEqual(copy);
    expect(out).not.toBe(input);
  });

  it("falls back to the default for unknown values", () => {
    const bad = { by: "nope", primary: "nope" } as unknown as TransferSort;
    expect(ids(sortJourneys([c, b, a], bad))).toEqual(
      ids(sortJourneys([c, b, a], DEFAULT_TRANSFER_SORT)),
    );
  });
});
