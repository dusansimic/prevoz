import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { useSettingsStore } from "@/stores/settings";
import { SettingsPage } from "./SettingsPage";

const MIN_ERROR = "Minimalno vreme presedanja mora biti ceo broj veći od 0.";
const MAX_ERROR =
  "Maksimalno vreme presedanja mora biti ceo broj veći ili jednak minimumu.";

function setup() {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
  const min = screen.getByLabelText("Minimalno vreme presedanja (min)");
  const max = screen.getByLabelText("Maksimalno vreme čekanja (min)");
  return { user, min, max };
}

async function fill(user: ReturnType<typeof userEvent.setup>, el: Element, text: string) {
  await user.clear(el);
  await user.type(el, text);
}

describe("SettingsPage", () => {
  beforeEach(() => {
    useSettingsStore.getState().reset();
    localStorage.clear();
  });

  it("shows the current values", () => {
    useSettingsStore.setState({ minTransferMinutes: 15, maxLayoverMinutes: 100 });
    const { min, max } = setup();
    expect(min).toHaveValue(15);
    expect(max).toHaveValue(100);
  });

  it("saves edited values to the store", async () => {
    const { user, min, max } = setup();
    await fill(user, min, "20");
    await fill(user, max, "90");
    await user.click(screen.getByRole("button", { name: "Sačuvaj" }));

    expect(await screen.findByText("Sačuvano.")).toBeInTheDocument();
    expect(useSettingsStore.getState().minTransferMinutes).toBe(20);
    expect(useSettingsStore.getState().maxLayoverMinutes).toBe(90);
  });

  it.each([
    ["negative", "-5"],
    ["zero", "0"],
    ["decimal", "2.5"],
    ["empty", ""],
  ])("rejects a %s minimum", async (_name, value) => {
    const { user, min } = setup();
    await user.clear(min);
    if (value) await user.type(min, value);
    expect(await screen.findByText(MIN_ERROR)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(screen.queryByText("Sačuvano.")).not.toBeInTheDocument();
    expect(useSettingsStore.getState().minTransferMinutes).toBe(10);
  });

  it("rejects a maximum smaller than the minimum", async () => {
    const { user, max } = setup();
    await fill(user, max, "5");
    expect(await screen.findByText(MAX_ERROR)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(screen.queryByText("Sačuvano.")).not.toBeInTheDocument();
    expect(useSettingsStore.getState().maxLayoverMinutes).toBe(240);
  });

  it("re-validates the maximum when the minimum grows past it", async () => {
    const { user, min } = setup();
    await fill(user, min, "300");
    expect(await screen.findByText(MAX_ERROR)).toBeInTheDocument();
  });

  it("links the hint and the error to their field", async () => {
    const { user, max } = setup();
    const hint = "Duže čekanje na presedanju se ne prikazuje.";
    expect(max).toHaveAccessibleDescription(hint);
    expect(max).not.toHaveAttribute("aria-invalid");

    await fill(user, max, "5");
    expect(max).toHaveAttribute("aria-invalid", "true");
    expect(max).toHaveAccessibleDescription(`${hint} ${MAX_ERROR}`);
    expect(screen.getAllByText(MAX_ERROR)).toHaveLength(1);
  });

  it("focuses the first invalid field on save", async () => {
    const { user, min } = setup();
    await fill(user, min, "0");
    await user.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(min).toHaveFocus());
  });

  it("clears the saved note when a value changes", async () => {
    const { user, min } = setup();
    await user.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByText("Sačuvano.")).toBeInTheDocument();
    await fill(user, min, "12");
    expect(screen.queryByText("Sačuvano.")).not.toBeInTheDocument();
  });

  it("resets to the defaults", async () => {
    useSettingsStore.setState({ minTransferMinutes: 15, maxLayoverMinutes: 100 });
    const { user, min, max } = setup();
    await user.click(screen.getByRole("button", { name: "Vrati na podrazumevano" }));

    expect(min).toHaveValue(10);
    expect(max).toHaveValue(240);
    expect(useSettingsStore.getState().minTransferMinutes).toBe(10);
    expect(useSettingsStore.getState().maxLayoverMinutes).toBe(240);
  });

  it("links back to the search page", () => {
    setup();
    expect(screen.getByRole("link", { name: /Nazad na pretragu/ })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("shows the current sort setting", () => {
    useSettingsStore.setState({ transferSortBy: "arrival" });
    setup();
    expect(screen.getByRole("radio", { name: "Vremenu dolaska" })).toBeChecked();
  });

  it("shows 'Prvo sortiraj po' only when Oba is selected", async () => {
    const { user } = setup();
    expect(screen.getByText("Prvo sortiraj po")).toBeInTheDocument();
    const by = within(screen.getByRole("radiogroup", { name: "Sortiraj po" }));
    await user.click(by.getByRole("radio", { name: "Vremenu polaska" }));
    expect(screen.queryByText("Prvo sortiraj po")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Oba" }));
    expect(screen.getByText("Prvo sortiraj po")).toBeInTheDocument();
  });

  it("saves the sort setting to the store", async () => {
    const { user } = setup();
    const primary = within(screen.getByRole("radiogroup", { name: "Prvo sortiraj po" }));
    await user.click(primary.getByRole("radio", { name: "Vremenu dolaska" }));
    await user.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByText("Sačuvano.")).toBeInTheDocument();
    expect(useSettingsStore.getState().transferSortBy).toBe("both");
    expect(useSettingsStore.getState().transferSortPrimary).toBe("arrival");
  });

  it("resets the sort setting to the default", async () => {
    useSettingsStore.setState({
      transferSortBy: "arrival",
      transferSortPrimary: "arrival",
    });
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Vrati na podrazumevano" }));
    expect(useSettingsStore.getState().transferSortBy).toBe("both");
    expect(useSettingsStore.getState().transferSortPrimary).toBe("departure");
    expect(screen.getByRole("radio", { name: "Oba" })).toBeChecked();
  });
});
