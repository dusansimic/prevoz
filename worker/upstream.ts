// The two Srbija Voz upstreams, shared by the Worker (production) and the Vite
// proxy (dev and preview), so both send the same requests.

/** Timetable site, served under `/redvoznje`. */
export const TIMETABLE_UPSTREAM = "https://w3.srbvoz.rs";

/** Ticket shop API, served under `/ekarta`. */
export const EKARTA_UPSTREAM = "https://webapi1.srbvoz.rs";

/**
 * Prevoz identifies itself to the upstreams by name. Do not replace this with a
 * browser User-Agent: see AGENTS.md § Networking.
 */
export const USER_AGENT = "Prevoz/1.0";

/** `/ekarta/...` → the upstream's capital-K `/eKarta/...`. */
export function toEkartaPath(path: string): string {
  return path.replace(/^\/ekarta/, "/eKarta");
}

/**
 * How long a successful response may be reused, in seconds. Change the limits
 * here when Srbija Voz states them. Live data (delays) needs the short ones.
 */
const CACHE_SECONDS: ReadonlyArray<readonly [prefix: string, seconds: number]> = [
  ["/redvoznje/api/stanica", 60 * 60],
  ["/redvoznje/direktni/", 2 * 60],
  ["/redvoznje/api/vozdetalji1", 60],
  ["/ekarta/api/listavozova/", 5 * 60],
];

/** `Cache-Control` for a proxied path. Errors and unknown paths are not stored. */
export function cacheControl(path: string, ok: boolean): string {
  const seconds = ok && CACHE_SECONDS.find(([prefix]) => path.startsWith(prefix))?.[1];
  return seconds ? `public, max-age=${seconds}` : "no-store";
}
