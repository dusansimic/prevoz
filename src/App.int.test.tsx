import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw/http";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { server } from "../test/msw/server";

type User = ReturnType<typeof userEvent.setup>;

function setNow(iso: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
}

/** Fresh module graph per test: service caches (stations, e-karta) reset. */
async function renderApp(path = "/") {
  window.history.pushState({}, "", path);
  const { default: App } = await import("./App");
  return render(<App />);
}

async function pickStation(user: User, label: string, name: string) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name }));
}

async function search(user: User, from: string, to: string) {
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: "Polazna stanica" })).toBeEnabled(),
  );
  await pickStation(user, "Polazna stanica", from);
  await pickStation(user, "Odredišna stanica", to);
  await user.click(screen.getByRole("button", { name: "Pretraži vozove" }));
}

const HIDDEN = "Sva putovanja su završena. Uključi „Prikaži sve“.";
const NO_DIRECT = "Nema direktnih vozova za izabranu relaciju i datum.";

function summary() {
  return screen.getByRole("button", { name: /Izmeni pretragu/ });
}

/** Run a test below with the layout of 1024px and above. */
function useWideLayout() {
  const narrow = window.matchMedia;
  window.matchMedia = (query) => ({
    ...narrow(query),
    matches: query.includes("min-width: 1024px"),
  });
  onTestFinished(() => {
    window.matchMedia = narrow;
  });
}

async function enableTransfers(user: User) {
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: "Polazna stanica" })).toBeEnabled(),
  );
  await user.click(
    screen.getByRole("switch", { name: "Traži i putovanja sa jednim presedanjem" }),
  );
}

describe("App", () => {
  // First import transforms the whole component tree; keep it out of test time.
  beforeAll(async () => {
    await import("./App");
  }, 30_000);

  beforeEach(() => {
    vi.resetModules();
    setNow("2026-06-15T04:00:00+02:00");
  });

  afterEach(() => {
    vi.useRealTimers();
    document.documentElement.classList.remove("dark");
  });

  it("shows the header and the empty state", async () => {
    await renderApp();
    expect(screen.getByRole("link", { name: /Prevoz/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Kuda putuješ?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pretraži vozove" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Datum" })).toBeInTheDocument();
    expect(screen.getByText("15. 06. 2026.")).toBeInTheDocument();
  });

  it("shows the station load error", async () => {
    server.use(
      http.get("*/redvoznje/api/stanica*", () => new HttpResponse("x", { status: 500 })),
    );
    await renderApp();
    expect(
      await screen.findByText(/Red vožnje trenutno nije dostupan/),
    ).toBeInTheDocument();
  });

  it("direct search shows trains and prices only for priced trains", async () => {
    const user = userEvent.setup();
    await renderApp();
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");

    const card = async (n: string) =>
      within(await screen.findByRole("button", { name: new RegExp(`Voz ${n}`) }));

    const first = await card("12710");
    expect(first.getByText("06:10")).toBeInTheDocument();
    expect(first.getByText("06:58")).toBeInTheDocument();
    expect(first.getByText("Soko")).toBeInTheDocument();
    const second = await card("12642");
    expect(second.getByText("08:15")).toBeInTheDocument();
    const third = await card("12790");
    expect(third.getByText("12:05")).toBeInTheDocument();

    expect(await first.findByText(/^od .*480 RSD$/)).toBeInTheDocument();
    expect(await second.findByText(/^od .*410 RSD$/)).toBeInTheDocument();
    expect(third.queryByText(/^od /)).not.toBeInTheDocument();
  });

  it("hides departed trains today and shows them with Prikaži sve", async () => {
    setNow("2026-06-15T07:00:00+02:00");
    const user = userEvent.setup();
    await renderApp();
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");

    expect(await screen.findByRole("button", { name: /Voz 12642/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Voz 12710/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("switch", { name: "Prikaži sve" }));
    expect(await screen.findByRole("button", { name: /Voz 12710/ })).toBeInTheDocument();
  });

  it("marks a running train only when the searched date is today", async () => {
    setNow("2026-06-15T06:30:00+02:00");
    const user = userEvent.setup();
    await renderApp();
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");
    const running = () => screen.findByRole("button", { name: /Voz 12710/ });
    expect(await running()).toHaveTextContent("U toku");

    // The fixtures answer any date with the same trains, so only the date differs.
    await user.click(summary());
    const sheet = within(screen.getByRole("dialog", { name: "Izmeni pretragu" }));
    fireEvent.change(sheet.getByLabelText("Datum"), { target: { value: "2026-06-16" } });
    await user.click(sheet.getByRole("button", { name: "Pretraži vozove" }));

    expect(summary()).toHaveAccessibleName(/16\. 06\. 2026\./);
    expect(await running()).not.toHaveTextContent("U toku");
  });

  it("expands a train to its stop list", async () => {
    const user = userEvent.setup();
    await renderApp();
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");
    const button = await screen.findByRole("button", { name: /Voz 12710/ });
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    await waitFor(() =>
      expect(screen.getAllByText(/\d{2}:\d{2}/).length).toBeGreaterThan(6),
    );
  });

  it("transfers toggle shows a journey via Beograd", async () => {
    const user = userEvent.setup();
    await renderApp();
    await enableTransfers(user);
    await search(user, "NOVI SAD", "SUBOTICA");

    expect(
      await screen.findByText("Nema direktnih vozova za izabranu relaciju i datum."),
    ).toBeInTheDocument();
    expect(screen.getByText("Sa jednim presedanjem")).toBeInTheDocument();
    const badges = await screen.findAllByText("Presedanje: BEOGRAD CENTAR", undefined, {
      timeout: 5000,
    });
    expect(badges).toHaveLength(3);
    // The wait and the transfer station belong to the same journey.
    const wait = screen.getByText("Čekanje 40 min");
    expect(
      within(wait.parentElement as HTMLElement).getByText("Presedanje: BEOGRAD CENTAR"),
    ).toBeInTheDocument();
  });

  it("shows the empty note when there are no trains", async () => {
    const user = userEvent.setup();
    await renderApp();
    await search(user, "NIŠ", "ZEMUN");
    expect(
      await screen.findByText("Nema direktnih vozova za izabranu relaciju i datum."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sa jednim presedanjem")).not.toBeInTheDocument();
  });

  it("keeps the direct trains when transfer planning fails", async () => {
    const user = userEvent.setup();
    await renderApp();
    const service = await import("@/services/train-service");
    vi.spyOn(service, "planTransfers").mockRejectedValue(new Error("boom"));
    await enableTransfers(user);
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");

    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
    expect(screen.getByRole("button", { name: /Voz 12710/ })).toBeInTheDocument();
    expect(
      screen.queryByText("Nije pronađeno putovanje sa jednim presedanjem."),
    ).not.toBeInTheDocument();
  });

  it("shows an error when the direct search fails", async () => {
    server.use(
      http.get("*/redvoznje/direktni/*", () => new HttpResponse("boom", { status: 500 })),
    );
    const user = userEvent.setup();
    await renderApp();
    await enableTransfers(user);
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");
    expect(
      await screen.findByText(/Red vožnje trenutno nije dostupan/, undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
    // No "no service" note for the failed or the unattempted search.
    expect(screen.queryByText(NO_DIRECT)).not.toBeInTheDocument();
    expect(
      screen.queryByText("Nije pronađeno putovanje sa jednim presedanjem."),
    ).not.toBeInTheDocument();
  });

  it("does not allow the same station twice", async () => {
    const user = userEvent.setup();
    await renderApp();
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Polazna stanica" })).toBeEnabled(),
    );
    await pickStation(user, "Polazna stanica", "NIŠ");
    await pickStation(user, "Odredišna stanica", "NIŠ");
    expect(
      screen.getByText("Polazna i odredišna stanica ne mogu biti iste."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pretraži vozove" })).toBeDisabled();
  });

  it("replaces the form with the route summary and focuses the results", async () => {
    const user = userEvent.setup();
    await renderApp();
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(summary()).toHaveAccessibleName(
      /Izmeni pretragu: BEOGRAD CENTAR\s*do\s*NOVI SAD\s*pon, 15\. 06\. 2026\.\s*· direktni/,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it("drops the edit draft on close and searches it on submit", async () => {
    const user = userEvent.setup();
    await renderApp();
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");

    await user.click(summary());
    const sheet = () => screen.getByRole("dialog", { name: "Izmeni pretragu" });
    expect(screen.getByRole("heading", { name: "Izmeni pretragu" })).toHaveFocus();
    await user.click(within(sheet()).getByRole("button", { name: "Zameni stanice" }));
    await user.click(within(sheet()).getByRole("button", { name: "Zatvori" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(summary()).toHaveFocus();
    expect(summary()).toHaveAccessibleName(/BEOGRAD CENTAR\s*do\s*NOVI SAD/);

    await user.click(summary());
    // In the sheet the date is the native input, seeded with the searched date.
    expect(within(sheet()).getByLabelText("Datum")).toHaveValue("2026-06-15");
    await user.click(within(sheet()).getByRole("button", { name: "Zameni stanice" }));
    await user.click(within(sheet()).getByRole("button", { name: "Pretraži vozove" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(summary()).toHaveAccessibleName(/NOVI SAD\s*do\s*BEOGRAD CENTAR/);
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    expect(await screen.findByRole("button", { name: /Voz 12711/ })).toBeInTheDocument();
  });

  it("keeps the form next to the results on a wide screen", async () => {
    useWideLayout();
    const user = userEvent.setup();
    await renderApp();
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");

    expect(await screen.findByRole("button", { name: /Voz 12710/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Polazna stanica" })).toHaveTextContent(
      "BEOGRAD CENTAR",
    );
    expect(screen.getByRole("combobox", { name: "Odredišna stanica" })).toHaveTextContent(
      "NOVI SAD",
    );
    expect(
      screen.queryByRole("button", { name: /Izmeni pretragu/ }),
    ).not.toBeInTheDocument();
  });

  it("tells completed trips apart from no service", async () => {
    setNow("2026-06-15T23:00:00+02:00");
    const user = userEvent.setup();
    await renderApp();
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");

    expect(await screen.findByText(HIDDEN)).toBeInTheDocument();
    expect(screen.queryByText(NO_DIRECT)).not.toBeInTheDocument();
  });

  it("keeps direct trains available while it plans transfers", async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    // Hold back every leg of the transfer search.
    server.use(
      http.get("*/redvoznje/direktni/*", async ({ request }) => {
        const url = decodeURIComponent(request.url);
        if (!url.includes("/16052/") || !url.includes("/16808/")) await gate;
      }),
    );
    const user = userEvent.setup();
    await renderApp();
    await enableTransfers(user);
    await search(user, "BEOGRAD CENTAR", "NOVI SAD");

    expect(await screen.findByRole("button", { name: /Voz 12710/ })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: /^Tražim veze/ })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Tražim veze…");

    release();
    await waitFor(
      () => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument(),
      {
        timeout: 5000,
      },
    );
    expect(screen.getByRole("button", { name: /Voz 12710/ })).toBeInTheDocument();
  });

  it("navigates to settings from the header and back", async () => {
    const user = userEvent.setup();
    await renderApp();
    await user.click(screen.getByRole("link", { name: "Podešavanja" }));
    expect(await screen.findByText("Podešavanja presedanja")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/settings");

    await user.click(screen.getByRole("link", { name: /Nazad na pretragu/ }));
    expect(
      await screen.findByRole("heading", { name: "Kuda putuješ?" }),
    ).toBeInTheDocument();
  });

  it("deep link to /settings renders the settings page", async () => {
    await renderApp("/settings");
    expect(screen.getByText("Podešavanja presedanja")).toBeInTheDocument();
  });

  it("theme toggle in the header switches dark mode", async () => {
    const user = userEvent.setup();
    await renderApp();
    await user.click(screen.getByRole("button", { name: "Uključi tamnu temu" }));
    expect(document.documentElement).toHaveClass("dark");
  });
});
