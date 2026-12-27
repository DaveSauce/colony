import { describe, expect, it } from "vitest";
import { playRun } from "../../src/runner/game";
import { SETTING_IDS } from "../../src/core/types";
import { content } from "../helpers/state";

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
