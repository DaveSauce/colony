import { describe, expect, it } from "vitest";
import { makeState, runStep } from "../../helpers/state";

describe("attendance: skips and disobedience", () => {
  it("never skips below the threshold, and skips about 30% of the time above it", () => {
    let skips = 0;
    for (let seed = 0; seed < 2000; seed++) {
      const s = makeState((x) => {
        x.day = 3;
        x.colonists[1]!.restDays = [];
        x.colonists[1]!.strain = 7;
        x.colonists[1]!.traits.diligence = 0.4; // threshold 6.8
        x.colonists[2]!.restDays = [];
        x.colonists[2]!.strain = 6.7;
        x.colonists[2]!.traits.diligence = 0.4;
      });
      const r = runStep("attendance", s, undefined, seed);
      if (r.state.today.skipped.includes(1)) skips++;
      expect(r.state.today.skipped).not.toContain(2);
    }
    expect(skips / 2000).toBeGreaterThan(0.26);
    expect(skips / 2000).toBeLessThan(0.34);
  });

  it("a disobeying colonist works their preferred job alone, and has shown a complaint", () => {
    // Find a seed where colonist 0 doesn't skip, then check disobedience.
    for (let seed = 0; seed < 50; seed++) {
      const s = makeState((x) => {
        x.day = 3;
        x.crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
        x.colonists[0]!.restDays = [];
        x.colonists[0]!.prefers = "wood";
        x.colonists[0]!.strain = 9;
        x.colonists[0]!.traits.diligence = 0.2; // disobeys at 8.4
      });
      const r = runStep("attendance", s, undefined, seed);
      if (r.state.today.skipped.includes(0)) continue;
      expect(r.state.today.whereabouts[0]).toEqual({ kind: "alone", job: "wood" });
      expect(r.state.colonists[0]!.complained).toBe(true);
      expect(r.events.map((e) => e.type)).toEqual(["disobey"]);
      return;
    }
    throw new Error("no seed without a skip");
  });

  it("a colonist with no preference never disobeys", () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = makeState((x) => {
        x.day = 3;
        x.colonists[0]!.restDays = [];
        x.colonists[0]!.prefers = null;
        x.colonists[0]!.strain = 10;
        x.colonists[0]!.traits.diligence = 0;
      });
      expect(runStep("attendance", s, undefined, seed).state.today.whereabouts[0]?.kind).not.toBe("alone");
    }
  });
});
