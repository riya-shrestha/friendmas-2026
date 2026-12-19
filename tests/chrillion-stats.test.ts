import { describe, it, expect } from "vitest";
import { compareKeys, higherThanPct, rankPlayers, distribution, bucketIndex, median } from "@/lib/chrillion/stats";

describe("chrillion ranking", () => {
  it("ranks by total, then hidden depth, then who finished first", () => {
    const ranked = rankPlayers([
      { id: 3, total: 100, depth: 1 },
      { id: 1, total: 200, depth: 0 },
      { id: 2, total: 100, depth: 2 },
      { id: 4, total: 100, depth: 2 },
    ]);
    expect(ranked.map((p) => [p.id, p.rank])).toEqual([
      [1, 1],
      [2, 2],
      [4, 3],
      [3, 4],
    ]);
  });
  it("compares keys element by element", () => {
    expect(compareKeys([10, 0.5], [10, 0.2])).toBeGreaterThan(0);
    expect(compareKeys([10, 0.5], [30, 0])).toBeLessThan(0);
    expect(compareKeys([10, 0.5], [10, 0.5])).toBe(0);
  });
});

describe("chrillion percentiles", () => {
  it("counts the share strictly below, rounded down", () => {
    expect(higherThanPct([285, 0], [[355, 0], [70, 0]])).toBe(50);
    expect(higherThanPct([100, 0], [[10, 0], [10, 0], [10, 0]])).toBe(100);
    expect(higherThanPct([100, 0], [[10, 0], [10, 0], [100, 0]])).toBe(66);
  });
  it("breaks a tie with the hidden depth", () => {
    expect(higherThanPct([60, 2], [[60, 1]])).toBe(100);
    expect(higherThanPct([60, 1], [[60, 2]])).toBe(0);
  });
  it("is null when nobody else played", () => {
    expect(higherThanPct([60, 1], [])).toBeNull();
  });
});

describe("chrillion distribution", () => {
  it("groups totals in hundreds, with 600 to 700 in the last group", () => {
    const d = distribution([0, 99, 100, 285, 700, 650]);
    expect(d).toHaveLength(7);
    expect(d.map((b) => b.count)).toEqual([2, 1, 1, 0, 0, 0, 2]);
    expect(bucketIndex(285)).toBe(2);
    expect(bucketIndex(700)).toBe(6);
  });
  it("finds the median", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([10, 20])).toBe(15);
  });
});
