import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  diffMinutes,
  formatDayMonth,
  formatDuration,
  formatMinutes,
  formatSerbianDate,
  formatShortDate,
  formatWeekday,
  fromIsoDate,
  todayIso,
  toEkartaDate,
  toEpoch,
  toIsoDate,
} from "./datetime";

describe("toIsoDate", () => {
  it("pads month and day", () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
  it("handles double digits", () => {
    expect(toIsoDate(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });
});

describe("todayIso", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  it("has ISO shape and equals toIsoDate(now)", () => {
    vi.setSystemTime(new Date(2026, 6, 11, 10, 30));
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(todayIso()).toBe(toIsoDate(new Date()));
    expect(todayIso()).toBe("2026-07-11");
  });
});

describe("fromIsoDate", () => {
  it("returns local midnight", () => {
    const d = fromIsoDate("2026-07-11");
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(6);
    expect(d.getDate()).toBe(11);
    expect(d.getHours()).toBe(0);
    expect(d.getMinutes()).toBe(0);
  });
});

describe("toEpoch", () => {
  it("parses a valid pair", () => {
    expect(toEpoch("2026-07-11", "09:05")).toBe(new Date(2026, 6, 11, 9, 5).getTime());
  });
  it("accepts unpadded hours", () => {
    expect(toEpoch("2026-07-11", "9:05")).toBe(toEpoch("2026-07-11", "09:05"));
  });
  it("falls back to 00:00 for invalid time", () => {
    expect(toEpoch("2026-07-11", "abc")).toBe(new Date(2026, 6, 11, 0, 0).getTime());
  });
  it("handles the DST gap (2026-03-29, 02:30 does not exist)", () => {
    expect(toEpoch("2026-03-29", "02:30")).toBe(toEpoch("2026-03-29", "03:30"));
  });
});

describe("diffMinutes", () => {
  it("same day", () => {
    expect(diffMinutes("2026-07-11", "10:00", "2026-07-11", "11:35")).toBe(95);
  });
  it("across midnight", () => {
    expect(diffMinutes("2026-07-11", "23:30", "2026-07-12", "00:15")).toBe(45);
  });
  it("is negative when b is before a", () => {
    expect(diffMinutes("2026-07-11", "11:00", "2026-07-11", "10:00")).toBe(-60);
  });
  it("spring-forward day loses one hour (2026-03-29)", () => {
    expect(diffMinutes("2026-03-29", "01:00", "2026-03-29", "04:00")).toBe(120);
  });
  it("across the DST night", () => {
    expect(diffMinutes("2026-03-28", "23:00", "2026-03-29", "07:00")).toBe(420);
  });
});

describe("formatMinutes", () => {
  it.each([
    [0, "0 min"],
    [40, "40 min"],
    [60, "1 h"],
    [95, "1 h 35 min"],
  ])("%i -> %s", (input, out) => {
    expect(formatMinutes(input)).toBe(out);
  });
});

describe("formatDuration", () => {
  it.each([
    ["00:48", "48 min"],
    ["01:05", "1 h 5 min"],
    ["26:00", "26 h"],
  ])("%s -> %s", (input, out) => {
    expect(formatDuration(input)).toBe(out);
  });
  it.each(["", "abc", "1:75", "2 h"])("keeps malformed %j", (input) => {
    expect(formatDuration(input)).toBe(input);
  });
});

describe("toEkartaDate", () => {
  it("converts to unpadded M-D-YYYY", () => {
    expect(toEkartaDate("2026-07-05")).toBe("7-5-2026");
    expect(toEkartaDate("2026-12-31")).toBe("12-31-2026");
  });
  it("returns invalid input unchanged", () => {
    expect(toEkartaDate("nope")).toBe("nope");
    expect(toEkartaDate("2026-7-5")).toBe("2026-7-5");
  });
});

describe("formatShortDate", () => {
  it("formats dd.MM.", () => {
    expect(formatShortDate("2026-07-05")).toBe("05.07.");
  });
  it("returns invalid input unchanged", () => {
    expect(formatShortDate("nope")).toBe("nope");
  });
});

describe("formatSerbianDate", () => {
  it("formats a Date", () => {
    expect(formatSerbianDate(new Date(2026, 6, 11))).toBe("11. 07. 2026.");
  });
  it("formats an ISO string", () => {
    expect(formatSerbianDate("2026-01-05")).toBe("05. 01. 2026.");
  });
});

describe("formatWeekday and formatDayMonth", () => {
  it("uses Serbian Latin names", () => {
    expect(formatWeekday("2026-06-15")).toBe("pon");
    expect(formatWeekday(new Date(2026, 5, 18))).toBe("čet");
    expect(formatDayMonth("2026-06-15")).toBe("15. jun");
  });
});
