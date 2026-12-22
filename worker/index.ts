// Cloudflare Worker (static-assets model). Serves the built SPA from the ASSETS
// binding and proxies the two Srbija Voz upstreams on the same origin, so the
// timetable client (`/redvoznje`) and the e-karta client (`/ekarta`) work with no
// CORS and no env vars.

import {
  EKARTA_UPSTREAM,
  TIMETABLE_UPSTREAM,
  toEkartaPath,
  USER_AGENT,
} from "./upstream";

interface Env {
  ASSETS: Fetcher;
}

/** Fetch an upstream URL and pass the content-type back. */
async function proxyUpstream(target: string): Promise<Response> {
  const res = await fetch(target, {
    headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
  });
  const headers = new Headers();
  const contentType = res.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  return new Response(res.body, { status: res.status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/redvoznje")) {
      return proxyUpstream(`${TIMETABLE_UPSTREAM}${url.pathname}${url.search}`);
    }

    if (url.pathname.startsWith("/ekarta")) {
      return proxyUpstream(
        `${EKARTA_UPSTREAM}${toEkartaPath(url.pathname)}${url.search}`,
      );
    }

    // Everything else: static assets, with SPA fallback (see wrangler.toml).
    return env.ASSETS.fetch(request);
  },
};
