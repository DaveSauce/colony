import { describe, expect, it } from "vitest";
import { makeState, runStep } from "../../helpers/state";

describe("attendance", () => {
  it("puts rest days before disabled, disabled before benched, benched before work", () => {
    const s = makeState((x) => {
      x.day = 0; // colonists 0 and 7 rest
      x.colonists[0]!.level = "disabled";
      x.colonists[1]!.level = "disabled";
      x.colonists[2]!.benchedOn = 0;
      x.colonists[3]!.benchedOn = 5;
    });
    const w = runStep("attendance", s).state.today;
    expect(w.whereabouts[0]?.kind).toBe("spot");
    expect(w.resting).toEqual([0, 7]);
    expect(w.whereabouts[1]).toEqual({ kind: "disabled" });
    expect(w.whereabouts[2]?.kind).toBe("spot");
    expect(w.skipped).toEqual([2]);
    expect(w.whereabouts[3]?.kind).toBe("site");
  });

  it("sends two colonists with a grudge to different spots", () => {
    for (let day = 0; day < 7; day++) {
      const s = makeState((x) => {
        x.day = day;
        for (const c of x.colonists) c.restDays = [day];
        x.pairs["0|1"]!.grievance = 3;
      });
      const w = runStep("attendance", s).state.today.whereabouts;
      const a = w[0];
      const b = w[1];
      expect(a?.kind === "spot" && b?.kind === "spot" && a.spot === b.spot).toBe(false);
    }
  });

  it("sends friends at leisure to the same spot", () => {
    for (let day = 0; day < 7; day++) {
      const s = makeState((x) => {
        x.day = day;
        for (const c of x.colonists) c.restDays = [];
        x.colonists[2]!.restDays = [day];
        x.colonists[5]!.restDays = [day];
        x.pairs["2|5"]!.bond = 5;
        x.pairs["5|2"]!.bond = 5;
      });
      const w = runStep("attendance", s).state.today.whereabouts;
      expect(w[2]?.kind).toBe("spot");
      expect(w[2]).toEqual(w[5]);
    }
  });

  it("sends a colonist to their tent when both shared spots are closed to them", () => {
    const s = makeState((x) => {
      x.day = 3;
      for (const i of [1, 2, 3]) x.colonists[i]!.restDays = [3];
      x.pairs["1|3"]!.grievance = 5;
      x.pairs["2|3"]!.grievance = 5;
      x.pairs["1|2"]!.grievance = 5;
    });
    const w = runStep("attendance", s).state.today.whereabouts;
    const spots = [1, 2, 3].map((i) => (w[i]?.kind === "spot" ? w[i].spot : null));
    expect(spots).toContain("tent");
    expect(new Set(spots.filter((x) => x !== "tent")).size).toBe(spots.filter((x) => x !== "tent").length);
  });
});
