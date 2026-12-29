import { describe, expect, it } from "vitest";
import type { State } from "../../../src/core/types";
import { content as current, spike1 as content, everyoneAtWork, makeState, runStep } from "../../helpers/state";

function day(edit: (s: State) => void, c = content) {
  const s = makeState((x) => {
    everyoneAtWork(x);
    for (let i = 0; i < 8; i++) x.today.rations[i] = 3;
    for (const c of x.colonists) {
      c.prefers = null;
      c.traits.grit = 0.5;
      c.traits.diligence = 0.5;
      c.strain = 5;
    }
    edit(x);
  });
  const r = runStep("strain", s, c);
  return { c: r.state.colonists[0]!, events: r.events };
}

describe("strain", () => {
  it("fades by 0.5 on a full ration and does nothing else on an ordinary day", () => {
    expect(day(() => {}).c.strain).toBeCloseTo(4.5);
  });
  it("adds 2 × (1.5 − grit) on a short day", () => {
    expect(day((x) => (x.today.rations[0] = 1)).c.strain).toBeCloseTo(5 + 2);
  });
  it("adds 1.5 × (1.5 − grit) after more than 6 days without rest", () => {
    const r = day((x) => (x.colonists[0]!.daysSinceRest = 6));
    expect(r.c.daysSinceRest).toBe(7);
    expect(r.c.strain).toBeCloseTo(5 + 1.5 - 0.5);
  });
  it("adds 1 × (1.5 − diligence) for a disliked job", () => {
    const r = day((x) => {
      x.crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
      everyoneAtWork(x);
      x.colonists[0]!.prefers = "wood";
    });
    expect(r.c.strain).toBeCloseTo(5 + 1 - 0.5);
  });
  it("relieves 4 × (1 − diligence) on a rest day, and resets the days since rest", () => {
    const lazy = day((x) => {
      x.today.resting = [0];
      x.today.whereabouts[0] = { kind: "spot", spot: "beach" };
      x.colonists[0]!.traits.diligence = 0;
      x.colonists[0]!.daysSinceRest = 5;
    });
    expect(lazy.c.strain).toBeCloseTo(5 - 0.5 - 4);
    expect(lazy.c.daysSinceRest).toBe(0);
    const keen = day((x) => {
      x.today.resting = [0];
      x.today.whereabouts[0] = { kind: "spot", spot: "beach" };
      x.colonists[0]!.traits.diligence = 1;
    });
    expect(keen.c.strain).toBeCloseTo(5 - 0.5);
  });
  it("adds 0.1 for each present crew-mate the colonist holds a grudge of 4 against", () => {
    const r = day((x) => {
      x.crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
      everyoneAtWork(x);
      x.pairs["0|1"]!.grievance = 4;
      x.pairs["0|2"]!.grievance = 4;
      x.pairs["0|3"]!.grievance = 9; // different site
    });
    expect(r.c.strain).toBeCloseTo(5 + 0.2 - 0.5);
  });
  it("clamps strain to 0–10", () => {
    expect(day((x) => (x.colonists[0]!.strain = 0.2)).c.strain).toBe(0);
    expect(day((x) => ((x.colonists[0]!.strain = 9.9), (x.today.rations[0] = 0))).c.strain).toBe(10);
  });
  it("reveals a job complaint the first time a Surly colonist works a disliked job", () => {
    const edit = (x: State) => {
      x.crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
      everyoneAtWork(x);
      x.colonists[0]!.prefers = "wood";
      x.colonists[0]!.strain = 6;
      x.colonists[0]!.traits.grit = 0.5; // Surly at 5
    };
    const r = day(edit);
    expect(r.c.complained).toBe(true);
    expect(r.events.map((e) => [e.type, e.job])).toEqual([["complaint", "fish"]]);
    expect(day((x) => (edit(x), (x.colonists[0]!.complained = true))).events).toHaveLength(0);
    expect(day((x) => (edit(x), (x.colonists[0]!.strain = 2))).c.complained).toBe(false);
  });

  it("emits surly-turn, with that day's gains, only on the day a colonist tips into Surly", () => {
    // grit 0.5: the Surly line is 4 + 2 × 0.5 = 5.
    const wet = (x: State) => {
      x.today.rainy = true;
      x.colonists[0]!.strain = 4.5;
    };
    const r = day(wet, current);
    const turns = r.events.filter((e) => e.type === "surly" && e.actors[0] === 0);
    expect(turns).toHaveLength(1);
    expect(turns[0]!.cause.rain).toBeGreaterThan(0);
    expect(turns[0]!.cause.strain).toBeCloseTo(r.c.strain);
    // Already Surly: no new event.
    const again = day((x) => {
      wet(x);
      x.colonists[0]!.strain = 6;
    }, current);
    expect(again.events.filter((e) => e.type === "surly" && e.actors[0] === 0)).toHaveLength(0);
  });

  it("counts a wet night only while there is no shelter", () => {
    const s = (built: boolean) =>
      runStep(
        "strain",
        makeState((x) => {
          x.today.rainy = true;
          if (built) x.shelters = [[0, 1, 2, 3, 4, 5, 6, 7]];
        }),
        content,
      ).state.wetNights;
    expect([s(false), s(true)]).toEqual([1, 0]);
  });
});
