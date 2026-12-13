import { describe, expect, it } from "vitest";
import { Snapshot } from "../../../src/core/snapshot";
import { emptyToday } from "../../../src/core/step";
import { spike1 as content, everyoneAtWork, makeState, runStep } from "../../helpers/state";

describe("work", () => {
  it("adds wood at 2 a head, halved for weak colonists", () => {
    const s = makeState((x) => {
      x.crews = { fish1: [], fish2: [], wood1: [0, 1, 2, 3], wood2: [4, 5, 6, 7] };
      everyoneAtWork(x);
      x.colonists[0]!.level = "half";
    });
    const r = runStep("work", s, content);
    expect(r.state.wood).toBe(7 * 2 + 1);
    expect(r.state.today.output[0]).toBe(1);
  });

  it("combines the half and Surly multipliers", () => {
    const s = makeState((x) => {
      x.crews = { fish1: [], fish2: [], wood1: [0, 1, 2, 3], wood2: [4, 5, 6, 7] };
      everyoneAtWork(x);
      x.colonists[0]!.level = "half";
      x.colonists[0]!.strain = 10; // Surly at any grit
    });
    // 2 × 0.5 × 0.75 = 0.75, so output is 0 or 1 with an average of 0.75.
    let total = 0;
    for (let seed = 0; seed < 4000; seed++) total += runStep("work", s, content, seed).state.today.output[0] ?? 0;
    expect(total / 4000).toBeCloseTo(0.75, 1);
  });

  it("catches 3 to 7 fish a head, and nothing in a storm", () => {
    const s = makeState((x) => {
      x.crews = { fish1: [0, 1, 2, 3], fish2: [4, 5, 6, 7], wood1: [], wood2: [] };
      everyoneAtWork(x);
    });
    const r = runStep("work", s, content);
    for (let i = 0; i < 8; i++) {
      expect(r.state.today.output[i]).toBeGreaterThanOrEqual(3);
      expect(r.state.today.output[i]).toBeLessThanOrEqual(7);
    }
    // Fresh fish waits in today's catch for rationing; it no longer goes straight to the stores.
    expect(r.state.food).toBe(s.food);
    const storm = runStep("work", { ...s, today: { ...s.today, stormy: true } }, content);
    expect(storm.state.today.catch).toBe(0);
    expect(storm.state.food).toBe(s.food);
  });

  it("gets the heat sign right: quick temper and Surly add, never subtract", () => {
    const hot = makeState((x) => {
      x.colonists[0]!.traits.temper = 1;
      x.colonists[0]!.strain = 10;
      x.pairs["0|1"]!.grievance = 0.5;
    });
    const calm = makeState((x) => {
      x.colonists[0]!.traits.temper = 0;
      x.colonists[0]!.strain = 0;
      x.pairs["0|1"]!.grievance = 0.5;
    });
    const snap = (s: typeof hot) => new Snapshot({ ...s, today: emptyToday() }, content, 1, [0, 1, 2, 3, 4, 5, 6, 7]);
    expect(snap(hot).heat(0, 1)).toBe(4);
    expect(snap(hot).heat(0, 1)).toBeGreaterThanOrEqual(content.tuning.heat?.cold as number);
    expect(snap(calm).heat(0, 1)).toBe(0.5);
    expect(snap(calm).heat(0, 1)).toBeLessThan(content.tuning.heat?.cold as number);
  });
});
