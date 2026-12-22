/** Result rows and their details, rendered from typed data. */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import { describe, expect, it } from "vitest";
import type { DirectTrain, Station, TransferJourney } from "@/lib/types";
import { trainDetailsJson } from "../../../test/fixtures";
import { server } from "../../../test/msw/server";
import { DirectResults } from "./DirectResults";
import { TransferResults } from "./TransferResults";

const DAY = "2026-06-15";
const NEXT_DAY = "2026-06-16";
const NOVI_SAD: Station = { code: "16808", name: "NOVI SAD" };
const CENTAR: Station = { code: "16052", name: "BEOGRAD CENTAR" };
const SUBOTICA: Station = { code: "23450", name: "SUBOTICA" };

function at(time: string): number {
  return new Date(`${DAY}T${time}:00+02:00`).getTime();
}

function train(overrides: Partial<DirectTrain> = {}): DirectTrain {
  const trainNumber = overrides.trainNumber ?? "12710";
  return {
    trainNumber,
    departureTime: "06:10",
    departureDate: DAY,
    arrivalTime: "06:58",
    arrivalDate: DAY,
    duration: "00:48",
    delay: "",
    rank: "REGIO VOZ",
    soko: false,
    offers: ["Drugi razred", "Bicikla - Ograničen broj mesta"],
    note: "",
    detailsRef: {
      trainId: "2101",
      trainNumber,
      date: DAY,
      fromCode: NOVI_SAD.code,
      toCode: CENTAR.code,
    },
    ...overrides,
  };
}

/** Novi Sad → Beograd Centar (12711) → Subotica (12545). */
function journey(
  first: Partial<DirectTrain> = {},
  second: Partial<DirectTrain> = {},
): TransferJourney {
  const one = train({ trainNumber: "12711", arrivalTime: "06:30", ...first });
  const two = train({ trainNumber: "12545", departureTime: "06:40", ...second });
  return {
    id: `${one.trainNumber}-${two.trainNumber}`,
    transfer: CENTAR,
    legs: [
      { train: one, from: NOVI_SAD, to: CENTAR },
      { train: two, from: CENTAR, to: SUBOTICA },
    ],
    departureTime: one.departureTime,
    departureDate: one.departureDate,
    arrivalTime: two.arrivalTime,
    arrivalDate: two.arrivalDate,
    totalMinutes: 48,
    waitMinutes: 10,
  };
}

function renderDirect(item: DirectTrain, now: number | null = null) {
  return render(
    <DirectResults
      trains={[item]}
      fromCode={NOVI_SAD.code}
      toCode={CENTAR.code}
      dateIso={DAY}
      now={now}
      showAll
    />,
  );
}

function renderTransfer(item: TransferJourney, now: number | null = null) {
  return render(<TransferResults journeys={[item]} now={now} showAll />);
}

function row(number: string) {
  return screen.getByRole("button", { name: new RegExp(`Voz ${number}`) });
}

function serveDetails(delay: string) {
  const [base] = trainDetailsJson as Record<string, unknown>[];
  server.use(
    http.get("*/redvoznje/api/vozdetalji1*", () =>
      HttpResponse.json([{ ...base, KASNI: delay }]),
    ),
  );
}

describe("U toku", () => {
  it.each([
    { when: "before departure", now: at("06:09"), badges: 0 },
    { when: "at departure", now: at("06:10"), badges: 2 },
    { when: "during the transfer wait", now: at("06:35"), badges: 2 },
    { when: "at arrival", now: at("06:58"), badges: 0 },
    { when: "for another date", now: null, badges: 0 },
  ])("$when: $badges of a train and a journey are marked", ({ now, badges }) => {
    renderDirect(train(), now);
    renderTransfer(journey(), now);

    expect(screen.getAllByRole("button", { name: /Voz / })).toHaveLength(3);
    expect(screen.queryAllByText("U toku")).toHaveLength(badges);
  });
});

describe("delay", () => {
  it("shows the published text on a direct train", () => {
    renderDirect(train({ delay: "cca 10 min." }));
    expect(within(row("12710")).getByText("Kašnjenje: cca 10 min.")).toBeInTheDocument();
  });

  it("shows the published text on the delayed transfer leg only", () => {
    renderTransfer(journey({}, { delay: "cca 10 min." }));
    expect(within(row("12545")).getByText("Kašnjenje: cca 10 min.")).toBeInTheDocument();
    expect(row("12711")).not.toHaveTextContent("Kašnjenje");
  });

  it.each([
    { row: "", details: "12 min", shown: ["12 min"] },
    { row: "5 min", details: "12 min", shown: ["5 min", "12 min"] },
    { row: "12 min", details: "12 min", shown: ["12 min"] },
    { row: "", details: "", shown: [] },
  ])("row '$row' and details '$details' show $shown", async ({
    row: rowDelay,
    details,
    shown,
  }) => {
    serveDetails(details);
    const user = userEvent.setup();
    renderDirect(train({ delay: rowDelay }));
    await user.click(row("12710"));
    await screen.findAllByRole("listitem");

    expect(screen.queryAllByText(/Kašnjenje/).map((node) => node.textContent)).toEqual(
      shown.map((delay) => `Kašnjenje: ${delay}`),
    );
  });
});

describe("trips after midnight", () => {
  const overnight = {
    departureTime: "23:20",
    arrivalTime: "00:45",
    arrivalDate: NEXT_DAY,
  };

  it("shows the arrival date beside the arrival time of a direct train", () => {
    renderDirect(train(overnight));

    const short = screen.getByText("16.06.");
    expect(short).toHaveAttribute("aria-hidden", "true");
    expect(short.parentElement).toHaveTextContent(/^00:45 16\.06\./);
    // Screen readers get the full date instead of the short one.
    expect(row("12710")).toHaveAccessibleName(/00:45 16\. 06\. 2026\./);
  });

  it("dates the transfer legs that arrive or leave on the next day", () => {
    renderTransfer(
      journey(
        { departureTime: "23:30", arrivalTime: "00:20", arrivalDate: NEXT_DAY },
        {
          departureTime: "00:50",
          departureDate: NEXT_DAY,
          arrivalTime: "01:40",
          arrivalDate: NEXT_DAY,
        },
      ),
    );

    const first = within(row("12711"));
    expect(first.getByText("Dolazak")).toHaveTextContent("16.06.16. 06. 2026.");
    expect(first.queryByText("Polazak")).not.toBeInTheDocument();
    const second = within(row("12545"));
    expect(second.getByText("Polazak")).toHaveTextContent("16.06.16. 06. 2026.");
    expect(second.queryByText("Dolazak")).not.toBeInTheDocument();
    expect(row("12545")).toHaveAccessibleName(/Polazak 16\. 06\. 2026\./);
  });

  it("shows no dates for a same-day trip", () => {
    renderDirect(train());
    renderTransfer(journey());

    expect(screen.queryByText(/\d\d\.\s?\d\d\./)).not.toBeInTheDocument();
    expect(screen.queryByText(/^(Polazak|Dolazak)$/)).not.toBeInTheDocument();
  });
});

describe("train details that fail to load", () => {
  const local = "REGIO VOZ · Drugi razred · Bicikla - Ograničen broj mesta";

  async function openFailing(number: string) {
    server.use(
      http.get(
        "*/redvoznje/api/vozdetalji1*",
        () => new HttpResponse("x", { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    await user.click(row(number));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Red vožnje trenutno nije dostupan",
    );
  }

  it("keeps the rank and offers of a direct train", async () => {
    renderDirect(train());
    await openFailing("12710");

    expect(screen.getByText(local)).toBeVisible();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });

  it("keeps the endpoints, rank and offers of a transfer leg", async () => {
    renderTransfer(journey());
    await openFailing("12545");

    expect(screen.getByText("BEOGRAD CENTAR → SUBOTICA")).toBeVisible();
    expect(screen.getByText(local)).toBeVisible();
  });
});
