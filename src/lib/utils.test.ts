import { describe, expect, it } from "vitest";
import { cn, foldText, formatRsd } from "@/lib/utils";

describe("foldText", () => {
  it("strips Serbian diacritics", () => {
    expect(foldText("čćšž")).toBe("ccsz");
    expect(foldText("NIŠ")).toBe("nis");
  });

  it("maps đ and Đ to d", () => {
    expect(foldText("đ")).toBe("d");
    expect(foldText("Đorđe")).toBe("dorde");
    expect(foldText("ĐURĐEVAC")).toBe("durdevac");
  });

  it("lowercases", () => {
    expect(foldText("BEOGRAD Centar")).toBe("beograd centar");
  });

  it("trims whitespace", () => {
    expect(foldText("  Novi Sad \n")).toBe("novi sad");
  });

  it("returns an empty string for blank input", () => {
    expect(foldText("   ")).toBe("");
    expect(foldText("")).toBe("");
  });
});

describe("formatRsd", () => {
  it("adds the RSD suffix", () => {
    expect(formatRsd(513)).toMatch(/^513 RSD$/);
  });

  it("uses no decimals", () => {
    expect(formatRsd(480.4)).toMatch(/^480 RSD$/);
    expect(formatRsd(480.6)).toMatch(/^481 RSD$/);
  });

  it("groups thousands", () => {
    // ICU-safe: the separator can be a dot, a comma or a space-like character.
    expect(formatRsd(1234567)).toMatch(/^1\D?234\D?567 RSD$/);
    expect(formatRsd(1234567)).not.toMatch(/^1234567 RSD$/);
  });
});

describe("cn", () => {
  it("merges conflicting Tailwind classes, last one wins", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(cn("text-sm text-red-500", "text-blue-500")).toBe("text-sm text-blue-500");
  });

  it("keeps non-conflicting classes", () => {
    expect(cn("p-2", "m-2")).toBe("p-2 m-2");
  });

  it("drops falsy values and supports conditionals", () => {
    expect(cn("a", false, null, undefined, { b: true, c: false })).toBe("a b");
  });
});
