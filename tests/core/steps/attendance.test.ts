import { describe, expect, it } from "vitest";
import { runStep as coreRunStep } from "../../../src/core/step";
import type { State } from "../../../src/core/types";
import { content, makeState, runStep } from "../../helpers/state";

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

  describe("meetings", () => {
    // Standard crews (seed 1): fish1 [0, 2, 6], fish2 [5, 7], wood1 [1, 4], wood2 [3].
    const allWorking = (x: State) => {
      x.day = 1;
      for (const c of x.colonists) c.restDays = [];
    };

    it("groups crew-mates present at a site, and forms no group for a crew of one", () => {
      const m = runStep("attendance", makeState(allWorking)).state.today.meetings;
      expect(m.work).toEqual([[0, 2, 6], [1, 4], [5, 7]]);
      expect(m.rest).toEqual([]);
    });

    it("does not group a colonist working alone with the crew at that job", () => {
      const s = makeState((x) => {
        allWorking(x);
        x.colonists[2]!.strain = 99; // prefers wood, works fish: works wood on their own
      });
      const t = runStep("attendance", s).state.today;
      expect(t.whereabouts[2]).toEqual({ kind: "alone", job: "wood" });
      expect(t.meetings.work).toEqual([[0, 6], [1, 4], [5, 7]]);
    });

    it("groups colonists sharing a leisure spot, but not one in their tent", () => {
      const s = makeState((x) => {
        allWorking(x);
        for (const i of [1, 2, 3]) x.colonists[i]!.restDays = [1];
        x.pairs["1|3"]!.grievance = 5;
        x.pairs["2|3"]!.grievance = 5;
        x.pairs["1|2"]!.bond = 5;
      });
      const t = runStep("attendance", s).state.today;
      // 1 and 2 go together; 3 has a grudge with both and goes elsewhere or to the tent, so meets nobody.
      expect(t.meetings.rest).toEqual([[1, 2]]);
      expect(t.meetings.work).toEqual([[0, 6], [5, 7]]);
    });

    it("leaves a disabled colonist out of meals and the night, but keeps benched and resting ones in", () => {
      const s = makeState((x) => {
        allWorking(x);
        x.colonists[4]!.level = "disabled";
        x.colonists[5]!.benchedOn = 1;
        x.colonists[6]!.restDays = [1];
      });
      const m = runStep("attendance", s).state.today.meetings;
      const all = [0, 1, 2, 3, 5, 6, 7];
      expect(m.breakfast).toEqual([all]);
      expect(m.dinner).toEqual([all]);
      expect(m.night).toEqual([all]);
      expect(m.work).toEqual([[0, 2]]);
    });

    it("gives the same sorted groups whatever order colonists are processed in", () => {
      const s = makeState((x) => {
        x.day = 2; // colonist 5 rests
        x.colonists[3]!.restDays = [2];
        x.pairs["3|5"]!.bond = 5;
      });
      const base = coreRunStep("attendance", structuredClone(s), {}, content, 1).state.today.meetings;
      for (const order of [[7, 6, 5, 4, 3, 2, 1, 0], [3, 0, 6, 1, 7, 4, 2, 5]]) {
        const m = coreRunStep("attendance", structuredClone(s), {}, content, 1, { order }).state.today.meetings;
        expect(m).toEqual(base);
      }
      for (const groups of Object.values(base)) for (const g of groups) expect(g).toEqual([...g].sort((a, b) => a - b));
      expect(base.rest).toEqual([[3, 5]]);
    });
  });
});
