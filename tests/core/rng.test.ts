import { describe, expect, it } from "vitest";
import { pick, rand, randInt, sr } from "../../src/core/rng";

describe("rng", () => {
  it("gives the same value for the same key, and a new one when draw changes", () => {
    expect(rand(7, "fish", 3, "work-output", 2, -1, 0)).toBe(rand(7, "fish", 3, "work-output", 2, -1, 0));
    expect(rand(7, "fish", 3, "work-output", 2, -1, 0)).not.toBe(rand(7, "fish", 3, "work-output", 2, -1, 1));
  });

  it("changes the value when only the stream changes", () => {
    expect(rand(7, "fish", 3, "x", 2)).not.toBe(rand(7, "social", 3, "x", 2));
  });

  it("is uniform: 100,000 draws fall in 10 buckets of 9% to 11% each", () => {
    const buckets = new Array<number>(10).fill(0);
    for (let k = 0; k < 100_000; k++) {
      const b = Math.floor(rand(k % 997, "weather", Math.floor(k / 997), "storm") * 10);
      buckets[b] = (buckets[b] ?? 0) + 1;
    }
    for (const n of buckets) {
      expect(n).toBeGreaterThanOrEqual(9000);
      expect(n).toBeLessThanOrEqual(11000);
    }
  });

  it("randInt is inclusive, sr rounds stochastically, pick picks from the list", () => {
    const seen = new Set<number>();
    for (let k = 0; k < 500; k++) seen.add(randInt(3, 7, k, "fish", 0, "t"));
    expect([...seen].sort()).toEqual([3, 4, 5, 6, 7]);
    let total = 0;
    for (let k = 0; k < 10_000; k++) total += sr(2.25, k, "fish", 0, "t");
    expect(total / 10_000).toBeCloseTo(2.25, 1);
    expect(sr(3, 1, "fish", 0, "t")).toBe(3);
    expect(["a", "b"]).toContain(pick(["a", "b"], 1, "social", 0, "t"));
  });
});
