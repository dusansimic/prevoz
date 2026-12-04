import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "./index";

type Env = Parameters<typeof worker.fetch>[1];

const BROWSER_UA =
  "Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0";

const upstreamFetch = vi.fn<typeof fetch>();
const assetsFetch = vi.fn<(request: Request) => Promise<Response>>();
const env = { ASSETS: { fetch: assetsFetch } } as unknown as Env;

function call(path: string): Promise<Response> {
  return worker.fetch(new Request(`https://prevoz.example${path}`), env);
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
  vi.stubGlobal("fetch", upstreamFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("worker /redvoznje proxy", () => {
  it("forwards path and query to the timetable upstream with the browser UA", async () => {
    await call("/redvoznje/x?y=1&z=2");
    const { url, headers } = upstreamCall();
    expect(url).toBe("https://w3.srbvoz.rs/redvoznje/x?y=1&z=2");
    expect(headers.get("user-agent")).toBe(BROWSER_UA);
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
    expect(headers.get("user-agent")).toBe(BROWSER_UA);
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

describe("worker static assets", () => {
  it.each(["/", "/settings", "/assets/x.js"])("serves %s from ASSETS", async (path) => {
    const res = await call(path);
    expect(assetsFetch).toHaveBeenCalledTimes(1);
    expect(new URL(assetsFetch.mock.calls[0]?.[0].url ?? "").pathname).toBe(path);
    expect(upstreamFetch).not.toHaveBeenCalled();
    expect(await res.text()).toBe("asset");
  });
});
