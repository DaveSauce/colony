import { describe, expect, it } from "vitest";
import { emptyGains, SETTING_IDS, type State } from "../../src/core/types";
import { playRun, refusalPairShare, type RunSummary } from "../../src/runner/game";
import { metric } from "../../src/runner/targets";
import { content, makeState } from "../helpers/state";

describe("playRun meetings tally", () => {
  it("counts n × (n − 1) / 2 pair-meetings per group, for all five settings", () => {
    let work = 0;
    const r = playRun({ scenario: "standard", cast: "random", player: "static" }, 7, content, (d) => {
      for (const g of d.state.today.meetings.work) work += (g.length * (g.length - 1)) / 2;
    });
    expect(Object.keys(r.summary.meetings).sort()).toEqual([...SETTING_IDS].sort());
    expect(r.summary.meetings.work).toBe(work);
    expect(work).toBeGreaterThan(0);
  });
});

describe("refusal pairs and the meal gates' metrics", () => {
  it("counts the share of the 56 ordered pairs at refusal heat", () => {
    const s = makeState((x) => {
      for (const c of x.colonists) {
        c.traits.temper = 0;
        c.strain = 0;
      }
      x.pairs["0|1"]!.grievance = 7;
      x.colonists[2]!.level = "disabled";
      x.pairs["2|3"]!.grievance = 9; // disabled colonists still count
    });
    expect(refusalPairShare(s, content, 1)).toBeCloseTo((100 * 2) / 56, 12);
  });

  it("records refusal pairs from the state after day 30", () => {
    let day30: State | undefined;
    const r = playRun({ scenario: "standard", cast: "random", player: "detective" }, 1, content, (d) => {
      if (d.state.day === 30) day30 = d.state;
    });
    expect(r.summary.day).toBeGreaterThan(30);
    expect(day30).toBeDefined();
    expect(r.summary.refusalPairs).toBe(refusalPairShare(day30!, content, 1));
  });

  it("records null refusal pairs when the run ends before day 30", () => {
    const r = playRun({ scenario: "standard", cast: "random", player: "idle" }, 7, content);
    expect(r.summary.day).toBeLessThan(30);
    expect(r.summary.refusalPairs).toBeNull();
  });

  const withGains = (work: number, breakfast: number, other: number, refusal: number | null): RunSummary => {
    const gains = emptyGains();
    gains.work.grudge = work;
    gains.breakfast.grudge = breakfast;
    gains.other.grudge = other;
    return { gains, refusalPairs: refusal } as RunSummary;
  };

  it("pools work's share of grudge gains, leaves out 'other', and reads no gains as 100", () => {
    expect(metric("workGrudgeShare", [withGains(3, 1, 50, 0), withGains(5, 1, 0, 0)])).toBeCloseTo(80, 12);
    expect(metric("workGrudgeShare", [withGains(0, 0, 4, 0)])).toBe(100);
  });

  it("averages refusal pairs over the runs that reached day 30", () => {
    expect(metric("refusalPairsMean", [withGains(0, 0, 0, 2), withGains(0, 0, 0, null), withGains(0, 0, 0, 4)])).toBe(3);
  });

  it("reads no run reaching day 30 as NaN, so the runaway gate fails rather than passing on no data", () => {
    expect(metric("refusalPairsMean", [withGains(0, 0, 0, null)])).toBeNaN();
  });
});
