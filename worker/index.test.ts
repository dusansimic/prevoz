import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "./index";

type Env = Parameters<typeof worker.fetch>[1];

const upstreamFetch = vi.fn<typeof fetch>();
const assetsFetch = vi.fn<(request: Request) => Promise<Response>>();
const cacheMatch = vi.fn<(key: string) => Promise<Response | undefined>>();
const cachePut = vi.fn<(key: string, response: Response) => Promise<void>>();
const ctx = { waitUntil: vi.fn() } as unknown as ExecutionContext;
const env = { ASSETS: { fetch: assetsFetch } } as unknown as Env;

function call(path: string): Promise<Response> {
  return worker.fetch(new Request(`https://prevoz.example${path}`), env, ctx);
}

function upstreamCall(): { url: string; headers: Headers } {
  const [input, init] = upstreamFetch.mock.calls[0] ?? [];
  return { url: String(input), headers: new Headers(init?.headers) };
}

beforeEach(() => {
  upstreamFetch.mockReset();
  assetsFetch.mockReset();
  upstreamFetch.mockResolvedValue(new Response("{}", { status: 200 }));
  assetsFetch.mockResolvedValue(new Response("asset"));
  cacheMatch.mockReset().mockResolvedValue(undefined);
  cachePut.mockReset().mockResolvedValue();
  vi.stubGlobal("fetch", upstreamFetch);
  vi.stubGlobal("caches", { default: { match: cacheMatch, put: cachePut } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("worker /redvoznje proxy", () => {
  it("forwards path and query to the timetable upstream with the Prevoz UA", async () => {
    await call("/redvoznje/x?y=1&z=2");
    const { url, headers } = upstreamCall();
    expect(url).toBe("https://w3.srbvoz.rs/redvoznje/x?y=1&z=2");
    expect(headers.get("user-agent")).toBe("Prevoz/1.0");
    expect(assetsFetch).not.toHaveBeenCalled();
  });

  it("forwards a path without a query", async () => {
    await call("/redvoznje/api/stanica/");
    expect(upstreamCall().url).toBe("https://w3.srbvoz.rs/redvoznje/api/stanica/");
  });
});

describe("worker /ekarta proxy", () => {
  it("rewrites the path to /eKarta and keeps the query", async () => {
    await call("/ekarta/api/listavozova/ListaVozova_Web?stanicaod=16052&datum=6-15-2026");
    const { url, headers } = upstreamCall();
    expect(url).toBe(
      "https://webapi1.srbvoz.rs/eKarta/api/listavozova/ListaVozova_Web?stanicaod=16052&datum=6-15-2026",
    );
    expect(headers.get("user-agent")).toBe("Prevoz/1.0");
    expect(assetsFetch).not.toHaveBeenCalled();
  });
});

describe("worker response handling", () => {
  it("passes status and content-type through and drops other headers", async () => {
    upstreamFetch.mockResolvedValue(
      new Response("<p>x</p>", {
        status: 404,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "set-cookie": "a=b",
          "x-upstream": "yes",
          "access-control-allow-origin": "*",
        },
      }),
    );
    const res = await call("/redvoznje/missing");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("x-upstream")).toBeNull();
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(await res.text()).toBe("<p>x</p>");
  });

  it("passes a 500 status through", async () => {
    upstreamFetch.mockResolvedValue(new Response("err", { status: 500 }));
    const res = await call("/ekarta/api/x");
    expect(res.status).toBe(500);
  });
});

describe("worker cache", () => {
  it.each([
    ["/redvoznje/api/stanica/?term=%25", 3600],
    ["/redvoznje/direktni/A/1/B/2/15.06.2026/0000/sr", 120],
    ["/redvoznje/api/vozdetalji1?idvoza=1", 60],
    ["/ekarta/api/listavozova/ListaVozova_Web?stanicaod=1", 300],
  ])("stores a good answer for %s", async (path, seconds) => {
    upstreamFetch.mockResolvedValue(new Response("data"));
    const res = await call(path);
    expect(res.headers.get("cache-control")).toBe(`public, max-age=${seconds}`);
    const [key, stored] = cachePut.mock.calls[0] ?? [];
    expect(key).toBe(`https://prevoz.example${path}`);
    expect(await stored?.text()).toBe("data");
    expect(await res.text()).toBe("data");
  });

  it("answers from the cache without an upstream request", async () => {
    cacheMatch.mockResolvedValue(new Response("cached"));
    const res = await call("/redvoznje/api/stanica/?term=%25");
    expect(await res.text()).toBe("cached");
    expect(upstreamFetch).not.toHaveBeenCalled();
  });

  it.each([
    ["an error", "/redvoznje/api/stanica/?term=%25", 503],
    ["an unknown path", "/redvoznje/other", 200],
  ])("does not store %s", async (_, path, status) => {
    upstreamFetch.mockResolvedValue(new Response("x", { status }));
    const res = await call(path);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(cachePut).not.toHaveBeenCalled();
  });
});

describe("worker static assets", () => {
  it.each(["/", "/settings", "/assets/x.js"])("serves %s from ASSETS", async (path) => {
    const res = await call(path);
    expect(assetsFetch).toHaveBeenCalledTimes(1);
    expect(new URL(assetsFetch.mock.calls[0]?.[0].url ?? "").pathname).toBe(path);
    expect(upstreamFetch).not.toHaveBeenCalled();
    expect(await res.text()).toBe("asset");
  });
});
