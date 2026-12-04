import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchEkartaTrains } from "@/lib/ekarta";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    ...init,
  });
}

function requestedUrl(): URL {
  const arg = fetchMock.mock.calls[0]?.[0];
  return new URL(String(arg), "http://localhost");
}

describe("fetchEkartaTrains", () => {
  it("calls the /ekarta proxy with the expected path and query", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    await fetchEkartaTrains("16052", "16808", "2026-06-15");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = requestedUrl();
    expect(url.pathname).toBe("/ekarta/api/listavozova/ListaVozova_Web");
    expect(url.searchParams.get("stanicaod")).toBe("16052");
    expect(url.searchParams.get("stanicado")).toBe("16808");
    expect(url.searchParams.get("datum")).toBe("6-15-2026");
    expect(url.searchParams.get("brojputnika")).toBe("1");
    expect(url.searchParams.get("razred")).toBe("2");
  });

  it("formats the date as unpadded month-day-year", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    await fetchEkartaTrains("1", "2", "2026-07-05");
    expect(requestedUrl().searchParams.get("datum")).toBe("7-5-2026");
  });

  it("returns the parsed JSON body", async () => {
    const trains = [{ brvoz: 12710, cenau: 480, vrsta_saobracaja: "U" }];
    fetchMock.mockResolvedValue(jsonResponse(trains));
    await expect(fetchEkartaTrains("16052", "16808", "2026-06-15")).resolves.toEqual(
      trains,
    );
  });

  it("throws an HTTP error on a non-OK response", async () => {
    fetchMock.mockResolvedValue(new Response("boom", { status: 500 }));
    await expect(fetchEkartaTrains("16052", "16808", "2026-06-15")).rejects.toThrow(
      "e-karta HTTP 500",
    );
  });
});
