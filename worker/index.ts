// Cloudflare Worker (static-assets model). Serves the built SPA from the ASSETS
// binding and proxies the two Srbija Voz upstreams on the same origin, so the
// timetable client (`/redvoznje`) and the e-karta client (`/ekarta`) work with no
// CORS and no env vars.

import {
  cacheControl,
  EKARTA_UPSTREAM,
  TIMETABLE_UPSTREAM,
  toEkartaPath,
  USER_AGENT,
} from "./upstream";

interface Env {
  ASSETS: Fetcher;
}

/**
 * Answer from the edge cache, or fetch the upstream URL and store a good answer.
 * All visitors share the cache, so equal searches reach the upstream once.
 */
async function proxyUpstream(
  url: URL,
  target: string,
  ctx: ExecutionContext,
): Promise<Response> {
  const cache = caches.default;
  const cached = await cache.match(url.href);
  if (cached) return cached;

  const res = await fetch(target, {
    headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
  });
  const headers = new Headers({
    "cache-control": cacheControl(url.pathname, res.ok),
  });
  const contentType = res.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const response = new Response(res.body, { status: res.status, headers });
  if (headers.get("cache-control") !== "no-store") {
    ctx.waitUntil(cache.put(url.href, response.clone()));
  }
  return response;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, search } = url;

    if (pathname.startsWith("/redvoznje")) {
      return proxyUpstream(url, `${TIMETABLE_UPSTREAM}${pathname}${search}`, ctx);
    }

    if (pathname.startsWith("/ekarta")) {
      const target = `${EKARTA_UPSTREAM}${toEkartaPath(pathname)}${search}`;
      return proxyUpstream(url, target, ctx);
    }

    // Everything else: static assets, with SPA fallback (see wrangler.toml).
    return env.ASSETS.fetch(request);
  },
};
