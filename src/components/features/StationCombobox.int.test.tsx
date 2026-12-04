import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Station } from "@/lib/types";
import { stations as rawStations } from "../../../test/fixtures";
import { server } from "../../../test/msw/server";
import { StationCombobox } from "./StationCombobox";

const stations: Station[] = rawStations.map((s) => ({ code: s.sifra, name: s.naziv }));

function Harness({
  onChange,
  initial = null,
}: {
  onChange: (station: Station | null) => void;
  initial?: Station | null;
}) {
  const [value, setValue] = useState<Station | null>(initial);
  return (
    <StationCombobox
      stations={stations}
      value={value}
      onChange={(s) => {
        setValue(s);
        onChange(s);
      }}
    />
  );
}

async function open(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("combobox"));
  return screen.getByPlaceholderText("Pretraži stanice…");
}

afterEach(() => {
  server.events.removeAllListeners();
});

describe("StationCombobox", () => {
  it("shows the placeholder and lists all stations when opened", async () => {
    const user = userEvent.setup();
    render(<Harness onChange={() => {}} />);
    expect(screen.getByRole("combobox")).toHaveTextContent("Izaberi stanicu…");
    await open(user);
    expect(screen.getAllByRole("option")).toHaveLength(stations.length);
  });

  it("filters accent-insensitively: nis shows NIŠ", async () => {
    const user = userEvent.setup();
    render(<Harness onChange={() => {}} />);
    await user.type(await open(user), "nis");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option", { name: "NIŠ" })).toBeInTheDocument();
  });

  it("filters by partial name: novi shows both Novi stations", async () => {
    const user = userEvent.setup();
    render(<Harness onChange={() => {}} />);
    await user.type(await open(user), "novi");
    const names = screen.getAllByRole("option").map((o) => o.textContent);
    expect(names.sort()).toEqual(["NOVI BEOGRAD", "NOVI SAD"]);
  });

  it("shows an empty note when nothing matches", async () => {
    const user = userEvent.setup();
    render(<Harness onChange={() => {}} />);
    await user.type(await open(user), "qqqq");
    expect(screen.getByText("Nema rezultata.")).toBeInTheDocument();
  });

  it("calls onChange with the selected station and shows its name", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.type(await open(user), "nis");
    await user.click(screen.getByRole("option", { name: "NIŠ" }));

    expect(onChange).toHaveBeenCalledWith({ code: "12551", name: "NIŠ" });
    expect(screen.getByRole("combobox")).toHaveTextContent("NIŠ");
    expect(screen.queryByPlaceholderText("Pretraži stanice…")).not.toBeInTheDocument();
  });

  it("clears the value when the selected station is picked again", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const nis: Station = { code: "12551", name: "NIŠ" };
    render(<Harness onChange={onChange} initial={nis} />);
    await open(user);
    await user.click(screen.getByRole("option", { name: "NIŠ" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("makes no network request while typing", async () => {
    const user = userEvent.setup();
    const requests: string[] = [];
    server.events.on("request:start", ({ request }) => requests.push(request.url));
    render(<Harness onChange={() => {}} />);
    await user.type(await open(user), "novi sad");
    expect(requests).toEqual([]);
  });

  it("is disabled while loading", () => {
    render(<StationCombobox stations={[]} value={null} onChange={() => {}} loading />);
    expect(screen.getByRole("combobox")).toBeDisabled();
  });
});
