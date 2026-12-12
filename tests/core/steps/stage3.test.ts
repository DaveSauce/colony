import { describe, expect, it } from "vitest";
import { withOverrides } from "../../../src/core/content";
import type { State } from "../../../src/core/types";
import { content, everyoneAtWork, makeState, runStep } from "../../helpers/state";

/** Everyone on fish1, nobody attracted to anyone, no partners, no affairs. */
function blank(x: State): void {
  x.crews = { fish1: [0, 1, 2, 3, 4, 5, 6, 7], fish2: [], wood1: [], wood2: [] };
  everyoneAtWork(x);
  for (const c of x.colonists) {
    c.type = 0;
    c.likesType = 9;
    c.partner = null;
    c.traits.morality = 1;
    c.traits.infidelity = 0;
  }
  x.affairs = [];
}

const ALWAYS_FLIRT = withOverrides(content, { "flirt.chance": 1 });

describe("flirting", () => {
  it("forms a couple from a mutual flirt once bond reaches 6", () => {
    const s = makeState((x) => {
      blank(x);
      x.colonists[0]!.likesType = 1;
      x.colonists[1]!.likesType = 1;
      x.colonists[0]!.type = 1;
      x.colonists[1]!.type = 1;
      x.pairs["0|1"]!.bond = 5;
      x.pairs["1|0"]!.bond = 5;
    });
    const r = runStep("flirting", s, ALWAYS_FLIRT);
    expect(r.events.filter((e) => e.type === "couple").map((e) => e.actors)).toEqual([[0, 1]]);
    expect(r.state.colonists[0]!.partner).toBe(1);
    expect(r.state.colonists[1]!.partner).toBe(0);
  });

  it("gives a colonist wanted by two candidates to the higher mutual bond", () => {
    const s = makeState((x) => {
      blank(x);
      for (const i of [0, 1, 2]) {
        x.colonists[i]!.type = 1;
        x.colonists[i]!.likesType = 1;
      }
      for (const [a, b, bond] of [
        [0, 1, 6],
        [0, 2, 8],
        [1, 2, 3],
      ] as const) {
        x.pairs[`${a}|${b}`]!.bond = bond;
        x.pairs[`${b}|${a}`]!.bond = bond;
      }
    });
    const r = runStep("flirting", s, ALWAYS_FLIRT);
    expect(r.events.filter((e) => e.type === "couple").map((e) => e.actors)).toEqual([[0, 2]]);
    expect(r.state.colonists[1]!.partner).toBeNull();
  });

  it("logs a rejection, then harassment from a low-morality flirter on the second", () => {
    const s = makeState((x) => {
      blank(x);
      x.colonists[0]!.likesType = 1;
      x.colonists[1]!.type = 1;
      x.colonists[0]!.traits.morality = 0.1;
      x.pairs["0|1"]!.bond = 5;
      x.pairs["0|1"]!.rejections = 1;
    });
    const r = runStep("flirting", s, ALWAYS_FLIRT);
    expect(r.events.map((e) => e.type)).toEqual(["rejected", "harass"]);
    expect(r.state.pairs["1|0"]!.grievance).toBeCloseTo(s.pairs["1|0"]!.grievance + 1 + 2);
  });

  it("does nothing before stage 3", () => {
    const s = makeState((x) => {
      blank(x);
      x.colonists[0]!.likesType = 1;
      x.colonists[1]!.type = 1;
      x.pairs["0|1"]!.bond = 5;
    });
    expect(runStep("flirting", s, ALWAYS_FLIRT, 1, {}, 2).events).toEqual([]);
  });
});

describe("affairs and jealousy", () => {
  it("a discovered affair hurts the partner's view of both lovers and ends the affair", () => {
    const s = makeState((x) => {
      blank(x);
      x.colonists[0]!.partner = 1;
      x.colonists[1]!.partner = 0;
      x.colonists[1]!.traits.forgiveness = 1;
      x.affairs = ["0|2"];
    });
    const r = runStep("affairs", s, withOverrides(content, { "affair-discovery.base": 1 }));
    expect(r.events.map((e) => [e.type, e.actors])).toEqual([["discovered", [1, 0, 2]]]);
    expect(r.state.affairs).toEqual([]);
    expect(r.state.pairs["1|0"]!.scar).toBeGreaterThanOrEqual(3);
    expect(r.state.pairs["1|2"]!.grievance).toBeCloseTo(s.pairs["1|2"]!.grievance + 5);
    expect(r.state.colonists[1]!.partner).toBe(0); // forgiveness 1: no breakup
  });

  it("strains a couple kept apart and makes a partner jealous of a rival they can see", () => {
    const s = makeState((x) => {
      blank(x);
      x.crews = { fish1: [0, 2], fish2: [1], wood1: [3, 4, 5, 6, 7], wood2: [] };
      everyoneAtWork(x);
      x.colonists[0]!.partner = 1;
      x.colonists[1]!.partner = 0;
      x.colonists[0]!.likesType = 1;
      x.colonists[2]!.type = 1;
      x.colonists[1]!.traits.jealousy = 1;
      x.pairs["0|2"]!.flirted = true;
      for (const c of x.colonists) c.strain = 0;
    });
    const r = runStep("jealousy", s);
    expect(r.state.colonists[0]!.strain).toBeCloseTo(0.3);
    expect(r.state.colonists[1]!.strain).toBeCloseTo(0.3);
    // Colonist 1 is on fish2, away from both 0 and 2, so cannot see it.
    expect(r.events.filter((e) => e.type === "jealous")).toEqual([]);

    const together = structuredClone(s);
    together.crews = { fish1: [0, 1, 2], fish2: [], wood1: [3, 4, 5, 6, 7], wood2: [] };
    everyoneAtWork(together);
    expect(runStep("jealousy", together).events.filter((e) => e.type === "jealous").map((e) => e.actors)).toEqual([[1, 2]]);
  });
});
