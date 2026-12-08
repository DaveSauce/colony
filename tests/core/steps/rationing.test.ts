import { describe, expect, it } from "vitest";
import type { State } from "../../../src/core/types";
import { everyoneAtWork, makeState, runStep } from "../../helpers/state";

function base(food: number, edit?: (s: State) => void): State {
  return makeState((x) => {
    x.food = food;
    for (const c of x.colonists) c.traits.greed = 0;
    everyoneAtWork(x);
    edit?.(x);
  });
}

describe("rationing", () => {
  it("gives everyone 3 when there is enough", () => {
    const r = runStep("rationing", base(30));
    expect(Object.values(r.state.today.rations)).toEqual([3, 3, 3, 3, 3, 3, 3, 3]);
    expect(r.state.food).toBe(6);
  });

  it("workers-first: workers get their 1 and top-ups before colonists who didn't work", () => {
    const r = runStep(
      "rationing",
      base(10, (x) => {
        x.today.whereabouts[0] = { kind: "spot", spot: "beach" };
        x.today.whereabouts[1] = { kind: "disabled" };
        x.colonists[1]!.level = "disabled";
      }),
    );
    const got = r.state.today.rations;
    // 8 × 1, then one top-up of 2 to the first worker in ID order (colonist 2).
    expect(got[2]).toBe(3);
    expect(got[0]).toBe(1);
    expect(got[1]).toBe(1);
    expect(r.state.food).toBe(0);

    const short = runStep(
      "rationing",
      base(6, (x) => {
        x.today.whereabouts[0] = { kind: "spot", spot: "beach" };
      }),
    ).state.today.rations;
    expect(short[0]).toBe(0);
    expect([1, 2, 3, 4, 5, 6].map((i) => short[i])).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("hungriest-first: the longest short streak eats first", () => {
    const got = runStep(
      "rationing",
      base(3, (x) => {
        x.starvation = "hungriest-first";
        x.colonists[6]!.shortStreak = 4;
        x.colonists[2]!.shortStreak = 2;
        x.colonists[5]!.shortStreak = 2;
      }),
    ).state.today.rations;
    expect([got[6], got[2], got[5]]).toEqual([1, 1, 1]);
    expect(got[0]).toBe(0);
  });

  it("serves greedy colonists 3 first, highest greed first, and gives them 0 when under 3 remain", () => {
    const got = runStep(
      "rationing",
      base(5, (x) => {
        x.colonists[4]!.traits.greed = 0.8;
        x.colonists[2]!.traits.greed = 0.9;
      }),
    ).state.today.rations;
    expect(got[2]).toBe(3);
    expect(got[4]).toBe(0);
    expect([0, 1].map((i) => got[i])).toEqual([1, 1]);
    expect(got[3]).toBe(0);
  });
});
