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
