import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_LAYOVER_MINUTES,
  DEFAULT_MIN_TRANSFER_MINUTES,
  useSettingsStore,
} from "./settings";

const KEY = "prevoz-settings";

function stored(): { state: Record<string, unknown> } | null {
  const raw = localStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : null;
}

describe("settings store", () => {
  beforeEach(() => {
    useSettingsStore.getState().reset();
    localStorage.clear();
  });

  it("starts with the planner defaults", () => {
    const { minTransferMinutes, maxLayoverMinutes } = useSettingsStore.getState();
    expect(minTransferMinutes).toBe(DEFAULT_MIN_TRANSFER_MINUTES);
    expect(maxLayoverMinutes).toBe(DEFAULT_MAX_LAYOVER_MINUTES);
    expect(DEFAULT_MIN_TRANSFER_MINUTES).toBe(10);
    expect(DEFAULT_MAX_LAYOVER_MINUTES).toBe(240);
  });

  it("updates values with the setters", () => {
    useSettingsStore.getState().setMinTransferMinutes(20);
    useSettingsStore.getState().setMaxLayoverMinutes(90);
    expect(useSettingsStore.getState().minTransferMinutes).toBe(20);
    expect(useSettingsStore.getState().maxLayoverMinutes).toBe(90);
  });

  it("persists changes under prevoz-settings in localStorage", () => {
    useSettingsStore.getState().setMinTransferMinutes(25);
    useSettingsStore.getState().setMaxLayoverMinutes(120);
    expect(stored()?.state).toMatchObject({
      minTransferMinutes: 25,
      maxLayoverMinutes: 120,
    });
  });

  it("resets to the defaults", () => {
    useSettingsStore.getState().setMinTransferMinutes(25);
    useSettingsStore.getState().setMaxLayoverMinutes(120);
    useSettingsStore.getState().reset();
    expect(useSettingsStore.getState().minTransferMinutes).toBe(
      DEFAULT_MIN_TRANSFER_MINUTES,
    );
    expect(useSettingsStore.getState().maxLayoverMinutes).toBe(
      DEFAULT_MAX_LAYOVER_MINUTES,
    );
    expect(stored()?.state).toMatchObject({
      minTransferMinutes: DEFAULT_MIN_TRANSFER_MINUTES,
      maxLayoverMinutes: DEFAULT_MAX_LAYOVER_MINUTES,
    });
  });

  it("rehydrates from pre-seeded localStorage", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        state: { minTransferMinutes: 33, maxLayoverMinutes: 77 },
        version: 0,
      }),
    );
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().minTransferMinutes).toBe(33);
    expect(useSettingsStore.getState().maxLayoverMinutes).toBe(77);
  });

  it("has timetable-order sort defaults", () => {
    const { transferSortBy, transferSortPrimary } = useSettingsStore.getState();
    expect(transferSortBy).toBe("both");
    expect(transferSortPrimary).toBe("departure");
  });

  it("updates and persists the sort settings, and resets them", () => {
    useSettingsStore.getState().setTransferSortBy("arrival");
    useSettingsStore.getState().setTransferSortPrimary("arrival");
    expect(useSettingsStore.getState().transferSortBy).toBe("arrival");
    expect(useSettingsStore.getState().transferSortPrimary).toBe("arrival");
    expect(stored()?.state).toMatchObject({
      transferSortBy: "arrival",
      transferSortPrimary: "arrival",
    });
    useSettingsStore.getState().reset();
    expect(useSettingsStore.getState().transferSortBy).toBe("both");
    expect(useSettingsStore.getState().transferSortPrimary).toBe("departure");
  });

  it("fills sort defaults when old stored state lacks them", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        state: { minTransferMinutes: 33, maxLayoverMinutes: 77 },
        version: 0,
      }),
    );
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().transferSortBy).toBe("both");
    expect(useSettingsStore.getState().transferSortPrimary).toBe("departure");
  });
});
