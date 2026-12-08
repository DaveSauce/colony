import { describe, expect, it } from "vitest";
import { commit } from "../../src/core/commit";
import type { Write } from "../../src/core/types";
import { makeState } from "../helpers/state";

const ranges = { pressure: [0, 10] as [number, number] };
const food = (value: number, subject: string, rule = "r"): Write => ({ path: { colony: "food" }, value, rule, subject, combine: "sum" });

describe("commit", () => {
  it("sums writes in sorted order, so shuffled input gives the same result", () => {
    const s = makeState();
    const writes = [food(0.1, "3"), food(0.2, "1", "a"), food(0.7, "2", "b"), food(1e-9, "0")];
    const a = commit(s, writes, ranges).food;
    const b = commit(s, [...writes].reverse(), ranges).food;
    expect(a).toBe(b);
  });

  it("accepts identical same writes and throws on different ones", () => {
    const s = makeState();
    const w = (v: number): Write => ({ path: { colonist: 2, key: "benchedOn" }, value: v, rule: "fight", subject: "x", combine: "same" });
    expect(commit(s, [w(5), w(5)], ranges).colonists[2]?.benchedOn).toBe(5);
    expect(() => commit(s, [w(5), w(6)], ranges)).toThrow(/conflicting/);
  });

  it("keeps the larger value for max writes", () => {
    const s = makeState((x) => {
      x.pairs["0|1"]!.scar = 2;
    });
    const w = (v: number): Write => ({ path: { pair: "0|1", key: "scar" }, value: v, rule: "fight", subject: "0|1", combine: "max" });
    expect(commit(s, [w(1), w(3)], ranges).pairs["0|1"]!.scar).toBe(3);
    expect(commit(s, [w(1)], ranges).pairs["0|1"]!.scar).toBe(2);
  });

  it("clamps pressures and stores, and never leaves grievance below the scar", () => {
    const s = makeState((x) => {
      x.pairs["0|1"]!.scar = 3;
      x.pairs["0|1"]!.grievance = 4;
    });
    const next = commit(
      s,
      [
        { path: { colonist: 0, key: "strain" }, value: 12, rule: "r", subject: "0", combine: "sum" },
        food(-1000, "colony"),
        { path: { pair: "0|1", key: "grievance" }, value: -2.5, rule: "r", subject: "0|1", combine: "sum" },
      ],
      ranges,
    );
    expect(next.colonists[0]?.strain).toBe(10);
    expect(next.food).toBe(0);
    expect(next.pairs["0|1"]!.grievance).toBe(3);
  });

  it("throws on mixed combine modes for one path", () => {
    const s = makeState();
    expect(() => commit(s, [food(1, "a"), { ...food(1, "b"), combine: "same" }], ranges)).toThrow(/mixed/);
  });
});
