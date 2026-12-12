import { describe, expect, it } from "vitest";
import { pickMood } from "../../src/core/mood";
import { Snapshot } from "../../src/core/snapshot";
import type { GameEvent, State } from "../../src/core/types";
import { event } from "../../src/core/write";
import { content, everyoneAtWork, makeState } from "../helpers/state";

function mood(edit: (s: State) => void, events: GameEvent[] = []) {
  const s = makeState((x) => {
    x.day = 10;
    everyoneAtWork(x);
    for (let i = 0; i < 8; i++) x.today.rations[i] = 3;
    for (const c of x.colonists) c.traits.grit = 1; // Surly only at 6
    edit(x);
  });
  return pickMood(new Snapshot(s, content, 1, [0, 1, 2, 3, 4, 5, 6, 7], {}, events), 0);
}

describe("mood", () => {
  it("is neutral with no pressure above its floor", () => {
    const m = mood(() => {});
    expect([m.word, m.templateKey]).toEqual(["Content", "mood.neutral"]);
  });
  it("names the disliked job once a complaint has been shown", () => {
    const m = mood((x) => {
      x.crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
      everyoneAtWork(x);
      x.colonists[0]!.strain = 5;
      x.colonists[0]!.prefers = "wood";
      x.colonists[0]!.complained = true;
    });
    expect([m.word, m.templateKey, m.job]).toEqual(["Fed up", "mood.strain.job", "fish"]);
  });
  it("names hunger, then tiredness, then weariness", () => {
    expect(mood((x) => ((x.colonists[0]!.strain = 5), (x.today.rations[0] = 1))).templateKey).toBe("mood.strain.hungry");
    expect(mood((x) => ((x.colonists[0]!.strain = 5), (x.colonists[0]!.daysSinceRest = 8))).templateKey).toBe("mood.strain.tired");
    expect(mood((x) => (x.colonists[0]!.strain = 5)).templateKey).toBe("mood.strain.general");
  });
  it("says Surly when Surly", () => {
    expect(mood((x) => (x.colonists[0]!.strain = 7)).word).toBe("Surly");
  });
  it("lets the strongest pressure win, and names the grudge's target", () => {
    const m = mood((x) => {
      x.colonists[0]!.strain = 4;
      x.pairs["0|5"]!.grievance = 4.5;
      x.pairs["0|3"]!.grievance = 3;
    });
    expect([m.templateKey, m.targetId]).toEqual(["mood.grievance", 5]);
  });
  it("names the partner over a stronger friend, and lets heartbreak override", () => {
    const m = mood((x) => {
      x.colonists[0]!.partner = 4;
      x.pairs["0|4"]!.bond = 5;
      x.pairs["0|2"]!.bond = 9;
    });
    expect([m.templateKey, m.targetId, m.word]).toEqual(["mood.bond.partner", 4, "In love"]);
    const h = mood((x) => {
      x.colonists[0]!.strain = 9;
      x.colonists[0]!.lastBreakup = { day: 5, ex: 3 };
    });
    expect([h.templateKey, h.targetId]).toEqual(["mood.heartbroken", 3]);
  });
  it("keeps the line until its kind or target changes, or the colonist is in a significant event", () => {
    const kept = { word: "Worn out", kind: "strain" as const, target: "general", templateKey: "mood.strain.general", variant: 1, targetId: null, job: null };
    const edit = (x: State) => {
      x.colonists[0]!.strain = 5;
      x.colonists[0]!.mood = { ...kept };
    };
    const variants = new Set<number>();
    for (let d = 10; d < 40; d++) variants.add(mood((x) => (edit(x), (x.day = d))).variant);
    expect([...variants]).toEqual([1]);
    const redrawn = new Set<number>();
    for (let d = 10; d < 40; d++) redrawn.add(mood((x) => (edit(x), (x.day = d)), [event(d, "disabled", [0], "t")]).variant);
    expect(redrawn.size).toBe(2);
  });
});
