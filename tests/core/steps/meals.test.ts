// Stage 2 of all-day movement: meal contact. See docs/designs/movement.md, "The contact model".
import { describe, expect, it } from "vitest";
import { contacts, contactGroups } from "../../../src/core/contact";
import { meetings } from "../../../src/core/steps/attendance";
import { withOverrides, type Content } from "../../../src/core/content";
import { Snapshot } from "../../../src/core/snapshot";
import type { Id, State, Whereabouts } from "../../../src/core/types";
import { content, makeState, runStep } from "../../helpers/state";

const ALL: Id[] = [0, 1, 2, 3, 4, 5, 6, 7];
const MEALS_OFF = { "meal-contact.friction": 0, "meal-contact.surly": 0, "meal-contact.bond": 0, "meal-contact.strainGrudge": 0 };
const BREAKFAST_8 = 0.5 / 9 / 7;
const DINNER_8 = 1 / 9 / 7;

/** Plain traits and full rations, so scale = 0.5 at bond 0, grudge fade = 0.05 and crew bond = 0.075. */
function calm(x: State): void {
  for (const c of x.colonists) {
    c.traits.temper = 0;
    c.traits.greed = 0;
    c.traits.warmth = 0;
    c.traits.forgiveness = 0;
    c.traits.grit = 1;
    c.strain = 0;
  }
  for (const i of ALL) x.today.rations[i] = 3;
  x.today.whereabouts = {};
  x.today.meetings.breakfast = [ALL];
  x.today.meetings.dinner = [ALL];
}

const at = (x: State, ids: Id[], w: Whereabouts) => ids.forEach((i) => (x.today.whereabouts[i] = w));
const g = (s: State, a: Id, b: Id) => s.pairs[`${a}|${b}`]!.grievance;
const bond = (s: State, a: Id, b: Id) => s.pairs[`${a}|${b}`]!.bond;
const run = (s: State, c: Content) => runStep("pressures", s, c).state;

describe("contact factors", () => {
  it("give a table of 8 (0.5 / 9 / 7) and (1 / 9 / 7), and nothing to a disabled colonist", () => {
    const at8 = makeState();
    at8.today.meetings = meetings(new Snapshot(at8, content, 1, ALL), {});
    const f = contacts(new Snapshot(at8, content, 1, ALL), 0, 1).map((m) => [m.setting, m.factor]);
    expect(f).toEqual([["breakfast", BREAKFAST_8], ["dinner", DINNER_8], ["night", 2 / 9 / 7]]);

    // With colonist 7 collapsed, the real builder leaves them off both tables, and the others sit at tables of 7.
    const s = makeState((x) => (x.colonists[7]!.level = "disabled"));
    s.today.meetings = meetings(new Snapshot(s, content, 1, ALL), {});
    const snap = new Snapshot(s, content, 1, ALL);
    expect(contactGroups(snap, 7)).toEqual([]);
    expect(contacts(snap, 0, 7)).toEqual([]);
    expect(contacts(snap, 0, 1).map((m) => m.factor)).toEqual([0.5 / 9 / 6, 1 / 9 / 6, 2 / 9 / 6]);
  });

  it("gives a table of 2 the whole meal", () => {
    const s = makeState((x) => (x.today.meetings.dinner = [[0, 1]]));
    expect(contacts(new Snapshot(s, content, 1, ALL), 0, 1).map((m) => [m.setting, m.factor])).toEqual([["dinner", 1 / 9]]);
  });
});

describe("pressures: meals", () => {
  const noFriction = withOverrides(content, { "friction.chance": 0 });

  it("adds a Surly companion's grudge at meals by the contact factor", () => {
    const s = makeState((x) => {
      calm(x);
      x.colonists[1]!.strain = 99;
      x.pairs["0|1"]!.grievance = 3;
    });
    const on = run(s, noFriction);
    const off = run(s, withOverrides(noFriction, { "meal-contact.surly": 0 }));
    expect(g(off, 0, 1)).toBeCloseTo(3 - 0.05, 12);
    expect(g(on, 0, 1)).toBeCloseTo(3 - 0.05 + 0.3 * (BREAKFAST_8 + DINNER_8) * 0.5, 12);
    expect(off.today.gains.breakfast.grudge).toBe(0);
    expect(off.today.gains.dinner.grudge).toBe(0);
  });

  it("adds meal friendship after the fade and its floor, so meals slow a fade without stopping it", () => {
    const s = makeState((x) => {
      calm(x);
      x.pairs["0|1"]!.bond = 0;
      x.pairs["2|3"]!.bond = 2;
    });
    const after = run(s, noFriction);
    const meal = 0.075 * (BREAKFAST_8 + DINNER_8);
    expect(bond(after, 0, 1)).toBeCloseTo(meal, 12);
    expect(bond(after, 2, 3)).toBeCloseTo(2 - 0.05 + meal, 12);
  });

  it("keeps work exactly as before when the pair also shares meals", () => {
    const always = withOverrides(content, { "friction.chance": 1 });
    const s = makeState((x) => {
      calm(x);
      at(x, [0, 2], { kind: "site", site: "fish1" });
      x.today.meetings.breakfast = [[0, 2]];
      x.today.meetings.dinner = [[0, 2]];
      x.pairs["0|2"]!.grievance = 2;
    });
    const on = run(s, always);
    const off = run(s, withOverrides(always, MEALS_OFF));
    // Work: friction 1.0 × scale 0.5. Meals: friction 1.0 × (0.5 / 9 + 1 / 9) × 0.5 on top.
    expect(g(off, 0, 2)).toBe(2 + 1 * 0.5 - 0.05);
    expect(g(on, 0, 2)).toBeCloseTo(2 + (1 + 0.5 / 9 + 1 / 9) * 0.5 - 0.05, 12);
    expect(on.today.gains.work).toEqual(off.today.gains.work);
    expect(on.today.gains.breakfast.grudge).toBeCloseTo(2 * (0.5 / 9) * 0.5, 12);
    expect(on.today.gains.dinner.grudge).toBeCloseTo(2 * (1 / 9) * 0.5, 12);
  });

  it("rolls meal friction on its own draws, so a meal never reuses the work roll", () => {
    // For pair (0, 2) on day 0, seed 1: work draw 0.32, breakfast 0.82, dinner 0.86. At chance 0.5 work hits and
    // both meals miss; a meal reusing the work draw would hit too.
    const s = makeState((x) => {
      calm(x);
      at(x, [0, 2], { kind: "site", site: "fish1" });
      x.today.meetings.breakfast = [[0, 2]];
      x.today.meetings.dinner = [[0, 2]];
      x.pairs["0|2"]!.grievance = 2;
    });
    const snap = new Snapshot(s, content, 1, ALL);
    const work = snap.rand("social", "friction", 0, 2);
    expect(work).toBeLessThan(0.5);
    expect(snap.rand("social", "friction-breakfast", 0, 2)).toBeGreaterThan(0.5);
    expect(snap.rand("social", "friction-dinner", 0, 2)).toBeGreaterThan(0.5);
    const half = withOverrides(content, { "friction.chance": 0.5 });
    const on = run(s, half);
    const off = run(s, withOverrides(half, MEALS_OFF));
    expect(g(on, 0, 2)).toBe(g(off, 0, 2));
    expect(g(on, 0, 2)).toBe(2 + 1 * 0.5 - 0.05);
    expect(on.today.gains.work).toEqual(off.today.gains.work);
  });

  it("tallies gains by where they came from", () => {
    const s = makeState((x) => {
      calm(x);
      x.today.meetings.breakfast = [];
      x.today.meetings.dinner = [[5, 6]];
      at(x, [0, 2], { kind: "site", site: "fish1" });
      at(x, [3, 4], { kind: "spot", spot: "beach" });
      x.today.rations[7] = 0; // 7 is hungry and resents the 7 fed colonists
    });
    const t = run(s, withOverrides(content, { "friction.chance": 0 })).today.gains;
    expect(t.work.friendship).toBeCloseTo(2 * 0.075, 12);
    expect(t.rest.friendship).toBeCloseTo(2 * 0.3, 12);
    expect(t.dinner.friendship).toBeCloseTo(2 * 0.075 * (1 / 9), 12);
    expect(t.breakfast).toEqual({ grudge: 0, friendship: 0 });
    expect(t.other.grudge).toBeCloseTo(7 * 0.3 * 0.5, 12);
    expect(t.work.grudge).toBe(0);
    expect(t.night).toEqual({ grudge: 0, friendship: 0 });
  });
});

describe("strain: grudges at meals", () => {
  it("adds strain for each resented person at the table, and names it in the Surly turn", () => {
    const s = makeState((x) => {
      calm(x);
      x.today.meetings.breakfast = [];
      x.today.meetings.dinner = [[0, 1]];
      x.pairs["0|1"]!.grievance = 5;
      x.colonists[0]!.strain = 5.6; // the Surly line is 4 + 2 × grit 1 = 6; a full meal takes off 0.5
    });
    // Dinner with one resented person, at a table of 2: amt 9 × (1 / 9) = 1 strain.
    const c = withOverrides(content, { "strain-grudge.amt": 9 });
    const on = runStep("strain", s, c);
    const off = runStep("strain", s, withOverrides(c, MEALS_OFF));
    expect(on.state.colonists[0]!.strain - off.state.colonists[0]!.strain).toBeCloseTo(1, 12);
    const turn = on.events.find((e) => e.type === "surly" && e.actors[0] === 0);
    expect(turn?.cause.grudge).toBeCloseTo(1, 12);
    expect(off.events.find((e) => e.type === "surly" && e.actors[0] === 0)).toBeUndefined();
  });

  it("records work and meal grudge strain as one total in the Surly turn", () => {
    const s = makeState((x) => {
      calm(x);
      at(x, [0, 2], { kind: "site", site: "fish1" });
      x.today.meetings.breakfast = [];
      x.today.meetings.dinner = [[0, 1]];
      x.pairs["0|2"]!.grievance = 5; // resented at work
      x.pairs["0|1"]!.grievance = 5; // resented at dinner
      x.colonists[0]!.strain = 5.6; // + 2.0 grudge − 0.5 fed − 0.5 liked job (fishing) = 6.6, over the Surly line of 6
    });
    // Work: 1.8 × 1 crew-mate. Dinner at a table of 2: 1.8 × (1 / 9) = 0.2. Total 2.0.
    const c = withOverrides(content, { "strain-grudge.amt": 1.8 });
    const turn = runStep("strain", s, c).events.find((e) => e.type === "surly" && e.actors[0] === 0);
    expect(turn?.cause.grudge).toBeCloseTo(1.8 + 0.2, 12);
  });
});
