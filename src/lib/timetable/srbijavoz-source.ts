import { createLimiter } from "@/lib/limiter";
import { SrbijaVoz } from "@/lib/srbijavoz-sdk";
import { type TimetableSource, TimetableUnavailableError } from "./source";

// Where SDK requests are sent. Defaults to the same-origin `/redvoznje` proxy
// (vite.config.ts in dev, worker/index.ts in production). On a static host there
// is no such proxy, so set `VITE_API_BASE` at build time to an external one.
const API_BASE = import.meta.env.VITE_API_BASE ?? "/redvoznje";

/**
 * Search term that returns the full station directory. The upstream filters
 * with SQL `LIKE`, and it returns an empty list for an empty term (so the SDK's
 * `getStations()` returns nothing). The `%` wildcard matches every station.
 */
const ALL_STATIONS_TERM = "%";

/**
 * Request limit for one visitor. A transfer search checks many stations, so it
 * must not send all its requests at the same time.
 */
const LIMIT = { maxConcurrent: 4, minIntervalMs: 100 };

/** The `w3.srbvoz.rs/redvoznje` timetable, through the vendored SDK. */
export function createSrbijavozSource(): TimetableSource {
  const sv = new SrbijaVoz({
    baseUrl: API_BASE,
    lang: "sr",
    // The browser's `fetch` throws "Illegal invocation" when called with a
    // receiver other than `window`; the SDK stores it as an instance field, so
    // hand it a wrapper bound to the global scope.
    fetch: (input, init) => fetch(input, init),
  });
  const limit = createLimiter(LIMIT);

  /** Any failure (network, HTTP status, changed format) means "no timetable". */
  async function ask<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await limit(request);
    } catch (err) {
      throw new TimetableUnavailableError(err);
    }
  }

  return {
    listStations: () => ask(() => sv.searchStations(ALL_STATIONS_TERM)),
    searchDirect: (from, to, date) => ask(() => sv.searchDirect({ from, to, date })),
    getTrainDetails: (ref) => ask(() => sv.getTrainDetails(ref)),
  };
}
