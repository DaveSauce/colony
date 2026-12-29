import { describe, expect, it } from "vitest";
import { withOverrides } from "../../../src/core/content";
import type { State } from "../../../src/core/types";
import { content, everyoneAtWork, makeState, runStep } from "../../helpers/state";

function fed(x: State, caught: number, food: number): void {
  everyoneAtWork(x);
  for (const c of x.colonists) c.traits.greed = 0;
  x.today.catch = caught;
  x.food = food;
}

describe("food: fresh fish and stores", () => {
  it("eats fresh fish first, then stores", () => {
    const r = runStep("rationing", makeState((x) => fed(x, 10, 100)));
    expect(r.state.today.meals).toEqual({ caught: 10, eatenFresh: 10, eatenStores: 14, dried: 0, spoiled: 0 });
    expect(r.state.food).toBe(86);
  });

  it("spoils leftover fish without a rack, and dries it with one, up to the rack's capacity", () => {
    const none = runStep("rationing", makeState((x) => fed(x, 50, 100)));
    expect(none.state.today.meals).toMatchObject({ eatenFresh: 24, eatenStores: 0, dried: 0, spoiled: 26 });
    expect(none.state.food).toBe(100);
    const rack = runStep("rationing", makeState((x) => (fed(x, 50, 100), (x.structures = ["rack"]))));
    expect(rack.state.today.meals).toMatchObject({ dried: 20, spoiled: 6 });
    expect(rack.state.food).toBe(120);
  });

  it("the work step no longer adds fish to the stores", () => {
    const s = makeState((x) => everyoneAtWork(x));
    expect(runStep("work", s).state.food).toBe(s.food);
  });
});

describe("rain and the shelter", () => {
  it("every storm brings rain; rain also falls on its own", () => {
    const s = makeState((x) => (x.stormDaysLeft = 2));
    expect(runStep("storm", s).state.today.rainy).toBe(true);
    let rainy = 0;
    for (let seed = 0; seed < 2000; seed++) {
      const calm = withOverrides(content, { "storm.chance": 0 });
      if (runStep("storm", makeState(undefined, seed), calm, seed).state.today.rainy) rainy++;
    }
    expect(rainy / 2000).toBeGreaterThan(0.35);
    expect(rainy / 2000).toBeLessThan(0.45);
  });

  it("rain adds strain unless the shelter is built", () => {
    const wet = (x: State) => {
      everyoneAtWork(x);
      x.today.rainy = true;
      for (let i = 0; i < 8; i++) x.today.rations[i] = 3;
      for (const c of x.colonists) c.strain = 5;
    };
    const open = runStep("strain", makeState(wet));
    // Two shelters of 4, so no one is crowded.
    const sheltered = runStep("strain", makeState((x) => (wet(x), (x.shelters = [[0, 1, 2, 3], [4, 5, 6, 7]]))));
    for (let i = 0; i < 8; i++) {
      expect(open.state.colonists[i]!.strain - sheltered.state.colonists[i]!.strain).toBeCloseTo(1.5);
    }
  });
});

describe("building", () => {
  it("spends wood and adds the structure", () => {
    const s = makeState((x) => (x.wood = 15));
    const r = runStep("orders", s, content, 1, { build: "rack" });
    expect(r.state.wood).toBe(5);
    expect(r.state.structures).toEqual(["rack"]);
    expect(r.events.map((e) => [e.type, e.what])).toEqual([["built", "rack"]]);
  });

  it("refuses a build without enough wood, or one already built", () => {
    expect(() => runStep("orders", makeState((x) => (x.wood = 9)), content, 1, { build: "rack" })).toThrow(/needs 10 wood/);
    expect(() =>
      runStep("orders", makeState((x) => ((x.wood = 99), (x.structures = ["rack"]))), content, 1, { build: "rack" }),
    ).toThrow(/already built/);
  });
});
