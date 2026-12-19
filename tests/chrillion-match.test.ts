import { describe, it, expect } from "vitest";
import { normalize, findAnswer } from "@/lib/chrillion/match";
import data from "@/lib/chrillion/data/prompts.json";

const rows = [
  ["Elf", "slush", 0.3695, 0.432],
  ["The Polar Express", "slush", 0.2, 0.5],
  ["Home Alone", "slush", 0.2, 0.5],
  ["Die Hard", "snowball", 0.05, 1],
  ["Jingle Bells", "slush", 0.1, 0.4],
  ["Jingle Belle", "icicle", 0.01, 2],
] as const;

describe("normalize", () => {
  it("lowercases, strips accents and punctuation, collapses spaces, drops leading articles", () => {
    expect(normalize("  The   Polar Express! ")).toBe("polar express");
    expect(normalize("An Éclair")).toBe("eclair");
    expect(normalize("A Charlie Brown Christmas")).toBe("charlie brown christmas");
    expect(normalize("Singles' Day")).toBe("singles day");
  });
});

describe("findAnswer", () => {
  it("finds an exact normalized hit", () => {
    expect(findAnswer(rows, "polar express")?.[0]).toBe("The Polar Express");
    expect(findAnswer(rows, "  ELF ")?.[0]).toBe("Elf");
  });
  it("finds a one-typo hit for inputs of 6+ characters", () => {
    expect(findAnswer(rows, "Home Alne")?.[0]).toBe("Home Alone");
    expect(findAnswer(rows, "Hoem Alone")?.[0]).toBe("Home Alone");
  });
  it("does not fuzzy match short inputs", () => {
    expect(findAnswer(rows, "Elg")).toBeNull();
    expect(findAnswer(rows, "Elff")).toBeNull();
  });
  it("misses when two rows are within distance 1", () => {
    expect(findAnswer(rows, "Jingle Bell")).toBeNull();
  });
  it("misses on junk", () => {
    expect(findAnswer(rows, "asdfghjkl")).toBeNull();
    expect(findAnswer(rows, "   ")).toBeNull();
  });
});

describe("prompts.json", () => {
  it("has 7 prompts, each with one snowflake row matching its pick", () => {
    expect(data.prompts).toHaveLength(7);
    for (const p of data.prompts) {
      const flakes = p.answers.filter((r) => r[1] === "snowflake");
      expect(flakes).toHaveLength(1);
      expect(flakes[0][0]).toBe(p.snowflake);
      expect(findAnswer(p.answers, p.snowflake)).toBe(flakes[0]);
    }
  });
});
