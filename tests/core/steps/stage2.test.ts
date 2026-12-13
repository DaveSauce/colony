import { describe, expect, it } from "vitest";
import type { State } from "../../../src/core/types";
import { withOverrides } from "../../../src/core/content";
import { spike1 as content, everyoneAtWork, makeState, runStep } from "../../helpers/state";

const CREWS = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };

function calm(x: State): void {
  x.crews = structuredClone(CREWS);
  everyoneAtWork(x);
  for (const c of x.colonists) {
    c.traits.temper = 0;
    c.traits.greed = 0;
    c.traits.warmth = 0;
    c.traits.forgiveness = 0;
    c.traits.grit = 1;
    c.strain = 0;
  }
  for (let i = 0; i < 8; i++) x.today.rations[i] = 3;
}

describe("work: cold shoulders", () => {
  it("applies the cold shoulder once, logs it at the lowest-ID target, and shows a site debuff", () => {
    const s = makeState((x) => {
      calm(x);
      x.pairs["5|6"]!.grievance = 5;
      x.crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6, 7], wood2: [] };
      everyoneAtWork(x);
      x.pairs["5|7"]!.grievance = 6;
    });
    const r = runStep("work", s, content);
    expect(r.events.filter((e) => e.type === "cold").map((e) => e.actors)).toEqual([[5, 6]]);
    expect(r.state.today.debuff.wood1).toBeCloseTo((100 * 0.2) / 6);
    expect(r.state.today.debuff.fish1).toBe(0);
  });
  it("leaves a colonist working alone out of cold shoulders", () => {
    const s = makeState((x) => {
      calm(x);
      x.today.whereabouts[5] = { kind: "alone", job: "wood" };
      x.pairs["5|6"]!.grievance = 9;
    });
    expect(runStep("work", s, content).events.filter((e) => e.type === "cold")).toHaveLength(0);
  });
});

describe("rationing: favours", () => {
  it("matches gifts by bond, one per giver and receiver", () => {
    const s = makeState((x) => {
      calm(x);
      x.food = 17; // 8 × 1 + top-ups of 2 for colonists 0–3, and 1 food left over
      x.pairs["0|5"]!.bond = 7;
      x.pairs["1|5"]!.bond = 9;
      x.pairs["2|6"]!.bond = 6.5;
      x.pairs["3|6"]!.bond = 5; // below 6 with warmth 0
    });
    const r = runStep("rationing", s, content);
    const got = r.state.today.rations;
    expect([got[0], got[1], got[2], got[3]]).toEqual([3, 2, 2, 3]);
    expect([got[5], got[6]]).toEqual([2, 2]);
    expect(r.events.map((e) => e.actors)).toEqual([
      [1, 5],
      [2, 6],
    ]);
    expect(r.state.pairs["5|1"]!.bond).toBe(1);
  });
});

describe("pressures", () => {
  it("a hungry colonist resents every fed colonist, more if they're greedy", () => {
    const s = makeState((x) => {
      calm(x);
      x.today.rations[0] = 1;
      x.colonists[4]!.traits.greed = 1;
    });
    const r = runStep("pressures", s, withOverrides(content, { "friction.chance": 0 }));
    // 0.3 × (1 + greed) × (0.5 + temper 0) − fade 0.05
    for (const b of [1, 2, 3, 5, 6, 7]) expect(r.state.pairs[`0|${b}`]!.grievance).toBeCloseTo(0.15 - 0.05);
    expect(r.state.pairs["0|4"]!.grievance).toBeCloseTo(0.3 - 0.05);
    expect(r.state.pairs["1|0"]!.grievance).toBe(0);
  });
  it("caps bond at 10, fades it when apart, and grows it at a shared leisure spot", () => {
    const s = makeState((x) => {
      calm(x);
      x.pairs["0|1"]!.bond = 9.99;
      x.pairs["0|3"]!.bond = 2;
      x.today.whereabouts[5] = { kind: "spot", spot: "beach" };
      x.today.whereabouts[6] = { kind: "spot", spot: "beach" };
      x.today.whereabouts[7] = { kind: "spot", spot: "woods" };
    });
    const p = runStep("pressures", s, content).state.pairs;
    expect(p["0|1"]!.bond).toBe(10);
    expect(p["0|3"]!.bond).toBeCloseTo(1.95);
    expect(p["5|6"]!.bond).toBeCloseTo(0.3);
    expect(p["5|7"]!.bond).toBe(0);
  });
  it("never fades grievance below the scar", () => {
    const s = makeState((x) => {
      calm(x);
      x.pairs["0|4"]!.grievance = 3;
      x.pairs["0|4"]!.scar = 3;
    });
    expect(runStep("pressures", s, content).state.pairs["0|4"]!.grievance).toBe(3);
  });
});

describe("clashes", () => {
  it("lets one colonist fight two crew-mates on the same day, benching all three and leaving scars", () => {
    const s = makeState((x) => {
      calm(x);
      x.pairs["0|1"]!.grievance = 8.5;
      x.pairs["2|0"]!.grievance = 9;
    });
    const r = runStep("clashes", s, content);
    expect(r.events.map((e) => [e.type, ...e.actors])).toEqual([
      ["fight", 0, 1],
      ["fight", 0, 2],
    ]);
    for (const i of [0, 1, 2]) expect(r.state.colonists[i]!.benchedOn).toBe(s.day + 1);
    expect(r.state.colonists[0]!.strain).toBe(2);
    expect(r.state.pairs["0|1"]!.scar).toBe(3);
    expect(r.state.pairs["1|0"]!.scar).toBe(3);
    expect(r.state.pairs["0|1"]!.grievance).toBeCloseTo(5.5);
    expect(r.state.pairs["1|0"]!.grievance).toBe(3); // the scar floor
  });
  it("a quick-tempered colonist fights at a lower grievance than a calm one", () => {
    const run = (temper: number) =>
      runStep(
        "clashes",
        makeState((x) => {
          calm(x);
          x.colonists[0]!.traits.temper = temper;
          x.pairs["0|1"]!.grievance = 6.5;
        }),
      ).events.some((e) => e.type === "fight");
    expect(run(1)).toBe(true);
    expect(run(0)).toBe(false);
  });
  it("costs a wood for each arguing woodcutter", () => {
    let seen = false;
    for (let seed = 0; seed < 40 && !seen; seed++) {
      const s = makeState((x) => {
        calm(x);
        x.wood = 10;
        x.pairs["5|6"]!.grievance = 6.5;
      });
      const r = runStep("clashes", s, undefined, seed);
      if (r.events.some((e) => e.type === "argue")) {
        seen = true;
        expect(r.state.wood).toBe(8);
        expect(r.state.pairs["5|6"]!.grievance).toBeCloseTo(5.5);
      }
    }
    expect(seen).toBe(true);
  });
});
