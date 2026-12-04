import { act, renderHook, waitFor } from "@testing-library/react";
import { delay } from "msw";
import { HttpResponse, http } from "msw/http";
import { beforeEach, describe, expect, it } from "vitest";
import type { Station } from "@/lib/types";
import { useSettingsStore } from "@/stores/settings";
import { directFixtureFor, STATION_CODES } from "../../test/fixtures";
import { server } from "../../test/msw/server";
import { type SearchState, useTrainSearch } from "./use-train-search";

const DATE = "2026-06-15";
const beogradCentar: Station = {
  code: STATION_CODES.beogradCentar,
  name: "BEOGRAD CENTAR",
};
const noviSad: Station = { code: STATION_CODES.noviSad, name: "NOVI SAD" };
const subotica: Station = { code: STATION_CODES.subotica, name: "SUBOTICA" };

/** Slow every direct-search response so intermediate states can render. */
function slowDirect(ms: number) {
  server.use(
    http.get("*/redvoznje/direktni/*", async ({ request }) => {
      const seg = decodeURIComponent(new URL(request.url).pathname).split("/");
      await delay(ms);
      return new HttpResponse(directFixtureFor(seg[4] ?? "", seg[6] ?? ""), {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }),
  );
}

/** Render the hook and record every state it passes through. */
function setup() {
  const history: SearchState[] = [];
  const hook = renderHook(() => {
    const value = useTrainSearch();
    history.push(value.state);
    return value;
  });
  return { ...hook, history };
}

const numbers = (state: SearchState) => state.direct.map((t) => t.trainNumber);

describe("useTrainSearch", () => {
  beforeEach(() => {
    useSettingsStore.getState().reset();
  });

  it("starts idle", () => {
    const { result } = setup();
    expect(result.current.state.status).toBe("idle");
    expect(result.current.state.query).toBeNull();
  });

  it("direct only: searching, then done with parsed trains", async () => {
    const { result, history } = setup();
    act(() => {
      void result.current.search({
        from: beogradCentar,
        to: noviSad,
        dateIso: DATE,
        withTransfers: false,
      });
    });
    expect(result.current.state.status).toBe("searching");

    await waitFor(() => expect(result.current.state.status).toBe("done"));
    expect(numbers(result.current.state)).toEqual(["12710", "12642", "12790"]);
    expect(result.current.state.direct[0]).toMatchObject({
      departureTime: "06:10",
      arrivalTime: "06:58",
      soko: true,
    });
    expect(result.current.state.requestedTransfers).toBe(false);
    expect(result.current.state.transfers).toEqual([]);
    expect(history.some((s) => s.planningTransfers)).toBe(false);
  });

  it("with transfers: direct shown while planning, final journeys via Beograd", async () => {
    slowDirect(30);
    const { result, history } = setup();
    act(() => {
      void result.current.search({
        from: noviSad,
        to: subotica,
        dateIso: DATE,
        withTransfers: true,
      });
    });

    await waitFor(() => expect(result.current.state.status).toBe("done"));
    const { transfers, direct, planningTransfers, progress } = result.current.state;
    expect(direct).toEqual([]);
    expect(planningTransfers).toBe(false);
    expect(progress).toBeNull();
    expect(transfers).toHaveLength(3);
    for (const journey of transfers) {
      expect(journey.transfer.name).toBe("BEOGRAD CENTAR");
      expect(journey.legs[0].from.code).toBe(noviSad.code);
      expect(journey.legs[1].to.code).toBe(subotica.code);
    }
    expect(transfers.map((j) => j.waitMinutes).sort((a, b) => a - b)).toEqual([
      40, 70, 95,
    ]);

    expect(history.some((s) => s.planningTransfers)).toBe(true);
    expect(history.some((s) => s.progress && s.progress.total > 0)).toBe(true);
  });

  it("with transfers: direct trains are visible before planning ends", async () => {
    slowDirect(30);
    const { result, history } = setup();
    act(() => {
      void result.current.search({
        from: beogradCentar,
        to: subotica,
        dateIso: DATE,
        withTransfers: true,
      });
    });
    await waitFor(() => expect(result.current.state.status).toBe("done"));
    expect(history.some((s) => s.planningTransfers && numbers(s).length === 3)).toBe(
      true,
    );
    expect(result.current.state.requestedTransfers).toBe(true);
  });

  it("upstream 500 sets the error state", async () => {
    server.use(
      http.get("*/redvoznje/direktni/*", () => new HttpResponse("boom", { status: 500 })),
    );
    const { result } = setup();
    act(() => {
      void result.current.search({
        from: beogradCentar,
        to: noviSad,
        dateIso: DATE,
        withTransfers: false,
      });
    });
    await waitFor(() => expect(result.current.state.status).toBe("error"), {
      timeout: 5000,
    });
    expect(result.current.state.error).toEqual(expect.any(String));
    expect(result.current.state.error).not.toBe("");
    expect(result.current.state.planningTransfers).toBe(false);
  });

  it("newer search wins: a stale slow response is ignored", async () => {
    let slowDone = false;
    server.use(
      http.get("*/redvoznje/direktni/*", async ({ request }) => {
        const seg = decodeURIComponent(new URL(request.url).pathname).split("/");
        const from = seg[4] ?? "";
        const to = seg[6] ?? "";
        if (from === STATION_CODES.beogradCentar && to === STATION_CODES.noviSad) {
          await delay(300);
          slowDone = true;
        }
        return new HttpResponse(directFixtureFor(from, to), {
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      }),
    );

    const { result } = setup();
    act(() => {
      void result.current.search({
        from: beogradCentar,
        to: noviSad,
        dateIso: DATE,
        withTransfers: false,
      });
    });
    act(() => {
      void result.current.search({
        from: beogradCentar,
        to: subotica,
        dateIso: DATE,
        withTransfers: false,
      });
    });

    await waitFor(() => expect(result.current.state.status).toBe("done"));
    expect(numbers(result.current.state)).toEqual(["12545", "12547", "12549"]);

    await waitFor(() => expect(slowDone).toBe(true));
    await act(async () => {
      await delay(50);
    });
    expect(numbers(result.current.state)).toEqual(["12545", "12547", "12549"]);
    expect(result.current.state.query?.to.code).toBe(subotica.code);
  });

  it("reset returns to idle and drops a pending search", async () => {
    server.use(
      http.get("*/redvoznje/direktni/*", async () => {
        await delay(100);
        return new HttpResponse(directFixtureFor("", ""), {
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      }),
    );
    const { result } = setup();
    act(() => {
      void result.current.search({
        from: beogradCentar,
        to: noviSad,
        dateIso: DATE,
        withTransfers: false,
      });
    });
    act(() => result.current.reset());
    expect(result.current.state.status).toBe("idle");

    await act(async () => {
      await delay(250);
    });
    expect(result.current.state.status).toBe("idle");
    expect(result.current.state.query).toBeNull();
  });

  it("respects the max layover from the settings store", async () => {
    useSettingsStore.setState({ maxLayoverMinutes: 50 });
    const { result } = setup();
    act(() => {
      void result.current.search({
        from: noviSad,
        to: subotica,
        dateIso: DATE,
        withTransfers: true,
      });
    });
    await waitFor(() => expect(result.current.state.status).toBe("done"));
    expect(result.current.state.transfers.map((j) => j.waitMinutes)).toEqual([40]);
  });

  it("returns no journeys when the layover limit is too tight", async () => {
    useSettingsStore.setState({ maxLayoverMinutes: 30 });
    const { result } = setup();
    act(() => {
      void result.current.search({
        from: noviSad,
        to: subotica,
        dateIso: DATE,
        withTransfers: true,
      });
    });
    await waitFor(() => expect(result.current.state.status).toBe("done"));
    expect(result.current.state.transfers).toEqual([]);
  });

  it("respects the min transfer time from the settings store", async () => {
    useSettingsStore.setState({ minTransferMinutes: 60 });
    const { result } = setup();
    act(() => {
      void result.current.search({
        from: noviSad,
        to: subotica,
        dateIso: DATE,
        withTransfers: true,
      });
    });
    await waitFor(() => expect(result.current.state.status).toBe("done"));
    expect(result.current.state.transfers.every((j) => j.waitMinutes >= 60)).toBe(true);
    expect(result.current.state.transfers.length).toBeLessThan(3);
  });
});
