// Stage 3A of all-day movement: shelters. See docs/designs/movement.md.
import { describe, expect, it } from "vitest";
import { withOverrides } from "../../../src/core/content";
import { digestKey } from "../../../src/core/digest";
import { namedPairs } from "../../../src/core/playerView";
import { meetings } from "../../../src/core/steps/attendance";
import { Snapshot } from "../../../src/core/snapshot";
import type { GameEvent, Id, State } from "../../../src/core/types";
import { event } from "../../../src/core/write";
import { content, makeState, runStep } from "../../helpers/state";

const ALL: Id[] = [0, 1, 2, 3, 4, 5, 6, 7];
const NIGHT_OFF = { "night-contact.friction": 0, "night-contact.surly": 0, "night-contact.bond": 0 };
const MEALS_OFF = { "meal-contact.friction": 0, "meal-contact.surly": 0, "meal-contact.bond": 0, "meal-contact.strainGrudge": 0 };

/** Plain traits and full rations, so strain moves only by what a test adds. */
function calm(x: State): void {
  for (const c of x.colonists) {
    c.traits.temper = 0;
    c.traits.greed = 0;
    c.traits.warmth = 0;
    c.traits.forgiveness = 0;
    c.traits.grit = 1;
    c.strain = 3;
  }
  for (const i of ALL) x.today.rations[i] = 3;
  x.today.whereabouts = {};
}

const orders = (x: State, o: Parameters<typeof runStep>[4]) => runStep("orders", x, content, 1, o).state;

describe("building shelters", () => {
  it("the first shelter takes everyone at the fire and costs build.shelter", () => {
    const s = orders(makeState((x) => (x.wood = 60)), { build: "shelter" });
    expect(s.shelters).toEqual([ALL]);
    expect(s.wood).toBe(10);
    expect(s.structures).toEqual([]);
  });

  it("a later shelter costs build.shelterAfter and takes only those at the fire", () => {
    const c = withOverrides(content, { "build.shelterAfter": 20 });
    const s = runStep("orders", makeState((x) => ((x.wood = 30), (x.shelters = [[0, 1, 2, 3, 4, 5]]))), c, 1, { build: "shelter" }).state;
    expect(s.shelters).toEqual([[0, 1, 2, 3, 4, 5], [6, 7]]);
    expect(s.wood).toBe(10);
    const none = runStep("orders", makeState((x) => ((x.wood = 30), (x.shelters = [ALL]))), c, 1, { build: "shelter" }).state;
    expect(none.shelters).toEqual([ALL, []]);
  });

  it("applies sleep moves after the build, including into the shelter just built", () => {
    const s = orders(makeState((x) => ((x.wood = 60), (x.shelters = [ALL]))), { build: "shelter", sleep: { 2: 1, 5: 1, 7: null } });
    expect(s.shelters).toEqual([[0, 1, 3, 4, 6], [2, 5]]);
  });

  it("rejects unknown colonists and shelters that don't exist", () => {
    const x = makeState((y) => (y.shelters = [ALL]));
    expect(() => orders(x, { sleep: { 9: 0 } })).toThrow(/unknown colonist/);
    expect(() => orders(x, { sleep: { 1: 1 } })).toThrow(/shelter 1; there are 1/);
    expect(() => orders(makeState(), { sleep: { 1: 0 } })).toThrow(/there are 0/);
  });

  it("still builds the rack only once", () => {
    expect(() => orders(makeState((x) => ((x.wood = 99), (x.structures = ["rack"]))), { build: "rack" })).toThrow(/already built/);
  });
});

describe("night meetings", () => {
  const night = (edit: (x: State) => void) => {
    const x = makeState(edit);
    return meetings(new Snapshot(x, content, 1, ALL), {}).night;
  };

  it("is one group per shelter and one for the fire, without groups of one", () => {
    expect(night((x) => (x.shelters = [[4, 5, 6, 7], [0]]))).toEqual([[1, 2, 3], [4, 5, 6, 7]]);
  });

  it("leaves disabled colonists out, and is one fire group with no shelters", () => {
    expect(night((x) => (x.colonists[3]!.level = "disabled"))).toEqual([[0, 1, 2, 4, 5, 6, 7]]);
    expect(night((x) => ((x.shelters = [[0, 1, 2, 3]]), (x.colonists[3]!.level = "disabled")))).toEqual([[0, 1, 2], [4, 5, 6, 7]]);
  });
});

describe("rain and crowding", () => {
  const strainRun = (edit: (x: State) => void, c = content) => runStep("strain", makeState((x) => (calm(x), edit(x))), c);

  it("wets only colonists at the fire, each keeping a count, and the colony counts the night once", () => {
    const r = strainRun((x) => ((x.today.rainy = true), (x.shelters = [[0, 1, 2, 3]])));
    expect(r.state.colonists.map((c) => c.wetNights)).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    expect(r.state.wetNights).toBe(1);
    const dry = strainRun((x) => ((x.today.rainy = true), (x.shelters = [[0, 1, 2, 3], [4, 5, 6, 7]])));
    expect(dry.state.wetNights).toBe(0);
    expect(dry.state.colonists[4]!.strain).toBeCloseTo(r.state.colonists[4]!.strain - 1.5);
  });

  it("adds amt × (n − room) a night over the room, counting a disabled member", () => {
    const strain = (shelter: Id[], disabled?: Id) =>
      strainRun((x) => {
        x.shelters = [shelter, ALL.filter((i) => !shelter.includes(i))];
        if (disabled !== undefined) x.colonists[disabled]!.level = "disabled";
      }).state.colonists[0]!.strain;
    const base = strain([0, 1, 2, 3]);
    expect(strain([0, 1, 2, 3, 4]) - base).toBeCloseTo(0.1);
    expect(strain([0, 1, 2, 3, 4, 5]) - base).toBeCloseTo(0.2);
    expect(strain([0, 1, 2, 3, 4], 4) - base).toBeCloseTo(0.1);
  });

  it("puts no crowding key in a Surly event when crowding is 0", () => {
    // Colonist 1 goes hungry from just under the Surly line (6 at grit 1), in a shelter of 8.
    const surly = (amt: number) =>
      strainRun(
        (x) => {
          x.shelters = [ALL];
          x.colonists[1]!.strain = 5.9;
          x.today.rations[1] = 0;
        },
        withOverrides(content, { "strain-crowding.amt": amt }),
      ).events.find((e) => e.type === "surly" && e.actors[0] === 1)!;
    expect(surly(0).cause).not.toHaveProperty("crowding");
    expect(surly(0.5).cause.crowding).toBeCloseTo(2);
  });
});

describe("night contact", () => {
  /** 0 and 1 share only a shelter of 2 tonight: no work, no meals. */
  const pairAtNight = (c = content) =>
    runStep(
      "pressures",
      makeState((x) => {
        calm(x);
        x.today.meetings.night = [[0, 1]];
        x.colonists[1]!.strain = 9;
      }),
      withOverrides(c, { ...MEALS_OFF, "friction.chance": 1 }),
    ).state;

  it("gains night friction by the contact formula, and none with night-contact at 0", () => {
    const factor = 2 / 9 / 1;
    const on = pairAtNight();
    const off = pairAtNight(withOverrides(content, NIGHT_OFF));
    // Friction and the Surly companion, scaled by 0.5 at bond 0. The daily fade (0.05) then applies only to the run
    // that has a grudge to fade; the other stays at its floor of 0.
    const raw = (1.0 + 0.3) * factor * 0.5;
    expect(off.pairs["0|1"]!.grievance).toBe(0);
    expect(on.pairs["0|1"]!.grievance).toBeCloseTo(raw - 0.05);
    expect(off.pairs["0|2"]!.grievance).toBe(on.pairs["0|2"]!.grievance);
  });

  it("counts night gains under night in the tally", () => {
    const r = runStep(
      "pressures",
      makeState((x) => (calm(x), (x.today.meetings.night = [[0, 1]]))),
      withOverrides(content, { ...MEALS_OFF, "friction.chance": 1 }),
    );
    expect(r.state.today.gains.night.grudge).toBeGreaterThan(0);
    expect(r.state.today.gains.breakfast.grudge).toBe(0);
  });

  it("adds a flat night penalty for each resented person in the same night group, whatever its size", () => {
    // Colonist 0 dislikes 1 (and 2 when `two`) at the night line of 2, below work's line of 4; the others are neutral.
    const strain = (group: Id[], two = false, amt = 0.1) =>
      runStep(
        "strain",
        makeState((x) => {
          calm(x);
          x.today.meetings.night = [group];
          x.pairs["0|1"]!.grievance = 2;
          if (two) x.pairs["0|2"]!.grievance = 2;
        }),
        withOverrides(content, { "strain-night-grudge.amt": amt }),
      ).state.colonists[0]!.strain;
    const alone = strain([0, 3]);
    expect(strain([0, 1]) - alone).toBeCloseTo(0.1);
    expect(strain([0, 1, 3, 4, 5, 6]) - alone).toBeCloseTo(0.1);
    expect(strain([0, 1, 2], true) - alone).toBeCloseTo(0.2);
    expect(strain([0, 1], false, 0)).toBeCloseTo(alone);
  });

  it("counts dislike from the night line of 2, not below it", () => {
    const strain = (g: number) =>
      runStep("strain", makeState((x) => (calm(x), (x.today.meetings.night = [[0, 1]]), (x.pairs["0|1"]!.grievance = g)))).state.colonists[0]!
        .strain;
    expect(strain(2) - strain(1.9)).toBeCloseTo(0.1);
  });

  it("gives the night penalty its own Surly cause, with its own digest line", () => {
    const r = runStep(
      "strain",
      makeState((x) => {
        calm(x);
        x.today.meetings.night = [[0, 1]];
        x.pairs["0|1"]!.grievance = 2;
        x.colonists[0]!.strain = 5.9;
      }),
      withOverrides(content, { "strain-night-grudge.amt": 1 }),
    );
    const e = r.events.find((x) => x.type === "surly" && x.actors[0] === 0)!;
    expect(e.cause["night grudge"]).toBeCloseTo(1);
    expect(e.cause).not.toHaveProperty("grudge");
    expect(digestKey(e)).toBe("digest.surly.night-grudge");
    expect(content.text["digest.surly.night-grudge"]?.length).toBeGreaterThan(0);
  });

  it("no longer adds contact-scaled grudge strain at night", () => {
    const off = withOverrides(content, { "strain-night-grudge.amt": 0 });
    const strain = (night: Id[][]) =>
      runStep(
        "strain",
        makeState((x) => (calm(x), (x.today.meetings.night = night), (x.pairs["0|1"]!.grievance = 5))),
        off,
      ).state.colonists[0]!.strain;
    expect(strain([[0, 1]])).toBeCloseTo(strain([]));
  });
});

describe("named pairs", () => {
  const fight = (a: Id, b: Id): GameEvent => event(0, "fight", [a, b], "fight");

  it("lists shown fight and refusal pairs, lower id first, without repeats", () => {
    expect(namedPairs([fight(5, 2), fight(2, 5), event(0, "refuse", [4, 1], "refuse"), event(0, "surly", [3], "surly-turn")])).toEqual([
      [1, 4],
      [2, 5],
    ]);
  });

  it("leaves out a fight the digest cuts on a busy day", () => {
    // Six disablements outrank fights and fill the digest.
    const busy = [...[0, 1, 2, 3, 4, 5].map((i) => event(0, "disabled", [i], "hunger")), fight(6, 7)];
    expect(namedPairs(busy)).toEqual([]);
  });
});
