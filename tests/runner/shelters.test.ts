// Stage 3A of all-day movement: the scripted players' shelter policies. See docs/designs/movement.md.
import { describe, expect, it } from "vitest";
import { playerView, type PlayerView } from "../../src/core/playerView";
import { checkReplay, makeSave, parseSave } from "../../src/core/save";
import { replay } from "../../src/core/replay";
import type { Id, Orders, State } from "../../src/core/types";
import { event } from "../../src/core/write";
import { playRun } from "../../src/runner/game";
import { detectiveSleep, nextBuild, oracleSleep, type Player, type PlayerMemory } from "../../src/runner/players";
import { content, makeState } from "../helpers/state";

const ALL: Id[] = [0, 1, 2, 3, 4, 5, 6, 7];
const none: Player = () => ({});
/** Where everyone sleeps once `sleep` is applied, as the orders step does. */
const where = (shelters: Id[][], sleep: Orders["sleep"]) => {
  let out = shelters.map((s) => [...s]);
  for (const [id, k] of Object.entries(sleep ?? {})) {
    out = out.map((s) => s.filter((i) => i !== Number(id)));
    if (k !== null) out[k]!.push(Number(id));
  }
  return out.map((s) => s.sort((a, b) => a - b));
};
const together = (shelters: Id[][], a: Id, b: Id) => shelters.some((s) => s.includes(a) && s.includes(b));

describe("build plans", () => {
  const v = (edit: (x: State) => void) => playerView(makeState(edit), [], content);

  it("count each shelter in the plan, using the next shelter's cost", () => {
    const plan = ["rack", "shelter", "shelter"] as const;
    expect(nextBuild(v(() => {}), plan)).toEqual({ id: "rack", cost: 10 });
    expect(nextBuild(v((x) => (x.structures = ["rack"])), plan)).toEqual({ id: "shelter", cost: 50 });
    expect(nextBuild(v((x) => ((x.structures = ["rack"]), (x.shelters = [ALL]))), plan)).toEqual({ id: "shelter", cost: 50 });
    expect(nextBuild(v((x) => ((x.structures = ["rack"]), (x.shelters = [ALL, []]))), plan)).toBeNull();
    expect(nextBuild(v((x) => ((x.structures = ["rack"]), (x.shelters = [ALL]))), ["rack", "shelter"])).toBeNull();
  });
});

describe("detective shelters", () => {
  const view = (shelters: Id[][], events = [] as ReturnType<typeof event>[], edit?: (x: State) => void): PlayerView =>
    playerView(makeState((x) => ((x.shelters = shelters), edit?.(x))), events, content);

  it("splits a named pair across two shelters, keeping each at most ceil(n ÷ shelters)", () => {
    const p = detectiveSleep(none);
    const memory: PlayerMemory = { shelterCount: 2 };
    const start = [ALL, []];
    const o = p(view(start, [event(0, "fight", [1, 0], "fight")]), memory, 1);
    const after = where(start, o.sleep);
    expect(together(after, 0, 1)).toBe(false);
    expect(after.map((s) => s.length)).toEqual([4, 4]);
    expect(memory.enemies).toEqual(["0|1"]);
    // Nothing new the next day: no orders.
    expect(p(view(after), memory, 1).sleep).toBeUndefined();
  });

  it("re-places everyone the day after a new shelter, counting a disabled colonist", () => {
    const p = detectiveSleep(none);
    const memory: PlayerMemory = { shelterCount: 1, enemies: ["2|3"] };
    const start = [ALL, []];
    const o = p(view(start, [], (x) => (x.colonists[6]!.level = "disabled")), memory, 1);
    const after = where(start, o.sleep);
    expect(after.flat().sort()).toEqual(ALL);
    expect(after.map((s) => s.length)).toEqual([4, 4]);
    expect(together(after, 2, 3)).toBe(false);
  });

  it("sends nothing with only one shelter", () => {
    expect(detectiveSleep(none)(view([ALL], [event(0, "fight", [1, 0], "fight")]), {}, 1).sleep).toBeUndefined();
  });
});

describe("oracle shelters", () => {
  it("splits a pair with a high hidden grudge", () => {
    const hidden = makeState((x) => {
      x.shelters = [ALL, []];
      for (const c of x.colonists) c.traits.temper = 0;
      x.pairs["4|5"]!.grievance = 8;
    });
    const o = oracleSleep(none)(playerView(hidden, [], content), {}, 1, hidden);
    expect(together(where(hidden.shelters, o.sleep), 4, 5)).toBe(false);
  });
});

describe("static and rush", () => {
  it("send no sleep orders over a whole run", () => {
    for (const name of ["static", "rush"] as const) {
      playRun({ scenario: "standard", cast: "random", player: name }, 3, content, (d) => expect(d.orders.sleep).toBeUndefined());
    }
  });
});

describe("saves with sleep orders", () => {
  it("round-trip to the same state", () => {
    const orders: Orders[] = [];
    playRun({ scenario: "standard", cast: "random", player: "detective" }, 1, content, (d) => {
      orders.push(d.orders);
    });
    expect(orders.some((o) => o.sleep !== undefined)).toBe(true);
    const run = { seed: 1, scenario: "standard", cast: "random" as const, orders };
    const { state, events } = replay(run, content);
    expect(state.shelters.length).toBe(2);
    const r = checkReplay(parseSave(JSON.stringify(makeSave(run, state, events))), content);
    expect(r.kind).toBe("match");
  });
});

