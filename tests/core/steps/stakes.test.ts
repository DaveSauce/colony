import { describe, expect, it } from "vitest";
import { withOverrides } from "../../../src/core/content";
import type { State } from "../../../src/core/types";
import { content, everyoneAtWork, makeState, runStep, spike1 } from "../../helpers/state";

function calm(x: State): void {
  x.crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
  everyoneAtWork(x);
  x.day = 3;
  for (const c of x.colonists) {
    c.restDays = [];
    c.strain = 0;
    c.traits.temper = 0;
  }
}

describe("relationship stakes (spike 1 tuning switches them off)", () => {
  it("refuse: a colonist won't work beside a crew-mate they resent enough", () => {
    const s = makeState((x) => {
      calm(x);
      x.pairs["5|6"]!.grievance = 8;
    });
    expect(runStep("attendance", s, spike1).events.filter((e) => e.type === "refuse")).toEqual([]);
    const r = runStep("attendance", s, withOverrides(content, { "refuse.at": 7 }));
    expect(r.events.filter((e) => e.type === "refuse").map((e) => e.actors)).toEqual([[5, 6]]);
    expect(r.state.today.skipped).toContain(5);
  });

  it("benchDays: a fight benches a colonist for that many days", () => {
    const s = makeState((x) => {
      calm(x);
      x.colonists[2]!.benchedOn = 2;
    });
    expect(runStep("attendance", s, spike1).state.today.skipped).not.toContain(2);
    expect(runStep("attendance", s, withOverrides(content, { "fight.benchDays": 3 })).state.today.skipped).toContain(2);
  });

  it("teamwork: a close friend on the same site raises output", () => {
    const s = makeState((x) => {
      calm(x);
      x.pairs["5|6"]!.bond = 6;
      x.pairs["6|5"]!.bond = 6;
    });
    const plain = runStep("work", s, spike1).state.today.output[5]!;
    const team = runStep("work", s, withOverrides(spike1, { "teamwork.bonus": 1 }), 1, {}, 3).state.today.output[5]!;
    expect(plain).toBe(2);
    expect(team).toBe(4);
  });

  it("job-fit: preferred job raises output, a disliked one lowers it", () => {
    const s = makeState((x) => {
      calm(x);
      x.colonists[5]!.prefers = "wood";
      x.colonists[6]!.prefers = "fish";
    });
    const out = runStep("work", s, withOverrides(spike1, { "job-fit.liked": 0.5, "job-fit.disliked": -0.5 })).state.today.output;
    expect(out[5]).toBe(3);
    expect(out[6]).toBe(1);
  });

  it("strain-liked-job: working the preferred job eases strain", () => {
    const s = makeState((x) => {
      calm(x);
      x.colonists[5]!.prefers = "wood";
      x.colonists[5]!.strain = 3;
      x.today.rations[5] = 0;
    });
    const before = runStep("strain", s, spike1).state.colonists[5]!.strain;
    const after = runStep("strain", s, withOverrides(spike1, { "strain-liked-job.amt": 1 })).state.colonists[5]!.strain;
    expect(after).toBeCloseTo(before - 1);
  });
});
