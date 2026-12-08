import { describe, expect, it } from "vitest";
import { createRun } from "../../../src/core/init";
import { content } from "../../helpers/state";

describe("init", () => {
  it("splits the standard cast 3/2 fishing and 2/1 wood, with every colonist once", () => {
    const s = createRun("standard", content, 5);
    expect(s.crews.fish1).toHaveLength(3);
    expect(s.crews.fish2).toHaveLength(2);
    expect(s.crews.wood1).toHaveLength(2);
    expect(s.crews.wood2).toHaveLength(1);
    expect(Object.values(s.crews).flat().sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(s.food).toBe(120);
    expect(s.colonists.map((c) => c.restDays)).toEqual([[0], [6], [5], [4], [3], [2], [1], [0]]);
  });

  it("applies the triangle overlay", () => {
    const s = createRun("triangle", content, 5);
    const [sally, hector, rachel] = s.colonists;
    expect([sally?.name, hector?.name, rachel?.name]).toEqual(["Sally", "Hector", "Rachel"]);
    expect(sally?.partner).toBe(1);
    expect(hector?.partner).toBe(0);
    expect(s.pairs["0|1"]!.bond).toBe(7);
    expect(s.pairs["1|0"]!.bond).toBe(7);
    expect(hector?.likesType).toBe(2);
    expect(sally?.type).toBe(2);
    expect([1, 3]).toContain(rachel?.likesType);
    expect(s.crews.fish1).toEqual([0, 1, 2]);
  });

  it("never gives a random colonist a name the scenario fixes", () => {
    for (let seed = 0; seed < 200; seed++) {
      const names = createRun("triangle", content, seed).colonists.slice(3).map((c) => c.name);
      for (const fixed of ["Sally", "Hector", "Rachel"]) expect(names).not.toContain(fixed);
      expect(new Set(names).size).toBe(5);
    }
  });

  it("gives the same cast for the same seed, and applies cast flavours", () => {
    expect(createRun("standard", content, 9)).toEqual(createRun("standard", content, 9));
    const hot = createRun("standard", content, 9, "quick-tempered");
    for (const c of hot.colonists) {
      expect(c.traits.temper).toBeGreaterThanOrEqual(0.6);
      expect(c.traits.warmth).toBeLessThanOrEqual(0.4);
    }
  });
});
