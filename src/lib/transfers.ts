import { diffMinutes, toEpoch } from "@/lib/datetime";
import { timetable } from "@/lib/timetable";
import type { DirectTrain, Station, TransferJourney } from "@/lib/types";

export interface TransferSearchOptions {
  /** Minimum minutes needed to change trains. Default 10. */
  minTransferMinutes?: number;
  /** Skip connections with a layover longer than this. Default 240 (4 h). */
  maxTransferMinutes?: number;
  /** Concurrent upstream searches. Default 4 (be gentle on the site). */
  concurrency?: number;
  /** Called after each candidate station is checked. */
  onProgress?: (done: number, total: number) => void;
  /** Abort an in-flight plan (e.g. the user starts a new search). */
  signal?: AbortSignal;
}

/**
 * Find one-transfer journeys `from → transfer → to` on `dateIso`.
 *
 * `candidates` is the ordered list of transfer stations to try — the caller
 * puts Belgrade stations first, then everything else (see train-service). For
 * each candidate the planner queries direct trains on both legs and pairs each
 * first leg with the earliest second leg that leaves after a valid layover.
 * It returns every valid journey (no cap), sorted by arrival. It skips a
 * candidate that fails, and rejects only when all of them fail.
 */
export async function planOneTransfer(
  from: Station,
  to: Station,
  dateIso: string,
  candidates: Station[],
  options: TransferSearchOptions = {},
): Promise<TransferJourney[]> {
  const {
    minTransferMinutes = 10,
    maxTransferMinutes = 240,
    concurrency = 4,
    onProgress,
    signal,
  } = options;

  const excluded = new Set([from.code, to.code]);
  const seen = new Set<string>();
  const stations = candidates.filter((s) => {
    if (excluded.has(s.code) || seen.has(s.code)) return false;
    seen.add(s.code);
    return true;
  });

  let done = 0;
  const failures: unknown[] = [];
  const perStation = await mapPool(stations, concurrency, async (transfer) => {
    if (signal?.aborted) return [];
    try {
      const leg1 = await timetable.searchDirect(from, transfer, dateIso);
      if (leg1.length === 0 || signal?.aborted) return [];
      const leg2 = await timetable.searchDirect(transfer, to, dateIso);
      if (leg2.length === 0) return [];
      return buildJourneys(from, to, transfer, leg1, leg2, {
        minTransferMinutes,
        maxTransferMinutes,
      });
    } catch (err) {
      // A single unreachable/parse-failing relation should not sink the plan.
      failures.push(err);
      return [];
    } finally {
      done += 1;
      onProgress?.(done, stations.length);
    }
  });

  // Nothing was checked, so "no journeys" would be wrong.
  if (failures.length > 0 && failures.length === stations.length) throw failures[0];

  const journeys = new Map<string, TransferJourney>();
  for (const list of perStation) {
    for (const j of list) journeys.set(j.id, j);
  }

  return [...journeys.values()].sort((a, b) => {
    const arr =
      toEpoch(a.arrivalDate, a.arrivalTime) - toEpoch(b.arrivalDate, b.arrivalTime);
    return arr !== 0 ? arr : a.totalMinutes - b.totalMinutes;
  });
}

export type TransferSortKey = "departure" | "arrival";
export type TransferSortBy = TransferSortKey | "both";

export interface TransferSort {
  by: TransferSortBy;
  /** Primary key when `by` is "both". */
  primary: TransferSortKey;
}

export const DEFAULT_TRANSFER_SORT: TransferSort = { by: "both", primary: "departure" };

function departureEpoch(j: TransferJourney): number {
  return toEpoch(j.departureDate, j.departureTime);
}

function arrivalEpoch(j: TransferJourney): number {
  return toEpoch(j.arrivalDate, j.arrivalTime);
}

/** Returns a new sorted array; input not mutated. */
export function sortJourneys(
  journeys: TransferJourney[],
  sort: TransferSort,
): TransferJourney[] {
  const by: TransferSortBy =
    sort.by === "departure" || sort.by === "arrival" || sort.by === "both"
      ? sort.by
      : DEFAULT_TRANSFER_SORT.by;
  const primary: TransferSortKey =
    sort.primary === "departure" || sort.primary === "arrival"
      ? sort.primary
      : DEFAULT_TRANSFER_SORT.primary;

  const keys: Array<(j: TransferJourney) => number> =
    by === "departure"
      ? [departureEpoch, (j) => j.totalMinutes]
      : by === "arrival"
        ? [arrivalEpoch, (j) => j.totalMinutes]
        : primary === "departure"
          ? [departureEpoch, arrivalEpoch]
          : [arrivalEpoch, departureEpoch];

  return [...journeys].sort((a, b) => {
    for (const key of keys) {
      const diff = key(a) - key(b);
      if (diff !== 0) return diff;
    }
    return a.id.localeCompare(b.id);
  });
}

function buildJourneys(
  from: Station,
  to: Station,
  transfer: Station,
  leg1: DirectTrain[],
  leg2: DirectTrain[],
  bounds: { minTransferMinutes: number; maxTransferMinutes: number },
): TransferJourney[] {
  const out: TransferJourney[] = [];
  for (const first of leg1) {
    let best: DirectTrain | undefined;
    let bestWait = Number.POSITIVE_INFINITY;
    for (const second of leg2) {
      const wait = diffMinutes(
        first.arrivalDate,
        first.arrivalTime,
        second.departureDate,
        second.departureTime,
      );
      if (wait < bounds.minTransferMinutes || wait > bounds.maxTransferMinutes) continue;
      if (wait < bestWait) {
        bestWait = wait;
        best = second;
      }
    }
    if (!best) continue;

    const totalMinutes = diffMinutes(
      first.departureDate,
      first.departureTime,
      best.arrivalDate,
      best.arrivalTime,
    );
    out.push({
      id: `${transfer.code}:${first.trainNumber}@${first.departureTime}>${best.trainNumber}@${best.departureTime}`,
      transfer,
      legs: [
        { train: first, from, to: transfer },
        { train: best, from: transfer, to },
      ],
      departureTime: first.departureTime,
      departureDate: first.departureDate,
      arrivalTime: best.arrivalTime,
      arrivalDate: best.arrivalDate,
      totalMinutes,
      waitMinutes: bestWait,
    });
  }
  return out;
}

/** Run `fn` over `items` with at most `limit` promises in flight. */
async function mapPool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]!);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);
  return results;
}
