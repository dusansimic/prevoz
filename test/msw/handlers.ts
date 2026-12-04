import { HttpResponse, http } from "msw/http";
import { routeUpstream } from "../fixtures";

/**
 * Default handlers. Routing is shared with Playwright through
 * `routeUpstream` in test/fixtures. Match on path only: jsdom resolves
 * relative URLs against `http://localhost/`.
 */
function serve({ request }: { request: Request }): Response {
  const hit = routeUpstream(new URL(request.url));
  if (!hit) return new HttpResponse("Not found", { status: 404 });
  return new HttpResponse(hit.body, { headers: { "content-type": hit.contentType } });
}

export const handlers = [http.get("*/redvoznje/*", serve), http.get("*/ekarta/*", serve)];
