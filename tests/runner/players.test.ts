import { describe, expect, it } from "vitest";
import { playerView, type PlayerView } from "../../src/core/playerView";
import { detectivePlayer, rushPlayer, staticPlayer, type PlayerMemory } from "../../src/runner/players";
import { content, makeState } from "../helpers/state";

function view(edit?: Parameters<typeof makeState>[0]): PlayerView {
  return playerView(makeState(edit), [], content);
}

describe("players", () => {
  it("static moves the wood crews onto the fishing sites below 48 food, and back at 48", () => {
    const p = staticPlayer();
    const memory: PlayerMemory = {};
    const crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
    const low = p(view((x) => ((x.crews = crews), (x.food = 40))), memory, 1);
    expect(low.crews).toEqual({ fish1: [0, 1, 2, 5, 6], fish2: [3, 4, 7], wood1: [], wood2: [] });
    expect(p(view((x) => ((x.crews = low.crews!), (x.food = 30))), memory, 1).crews).toBeUndefined();
    const back = p(view((x) => ((x.crews = low.crews!), (x.food = 48))), memory, 1);
    expect(back.crews).toEqual(crews);
    expect(memory.movedHome).toEqual([]);
  });

  it("static sets the starvation rule once, on day 0", () => {
    const p = staticPlayer("hungriest-first");
    const memory: PlayerMemory = {};
    expect(p(view(), memory, 1).starvation).toBe("hungriest-first");
    expect(p(view(), memory, 1).starvation).toBeUndefined();
  });

  it("rush re-picks its one fisher daily: the lowest-ID colonist not resting", () => {
    const p = rushPlayer();
    const day0 = p(view((x) => (x.day = 0)), {}, 1).crews!; // colonists 0 and 7 rest
    expect(day0.fish1).toEqual([1]);
    expect(day0.fish2).toEqual([]);
    expect([...day0.wood1, ...day0.wood2].sort()).toEqual([0, 2, 3, 4, 5, 6, 7]);
    expect(p(view((x) => (x.day = 1)), {}, 1).crews!.fish1).toEqual([0]);
  });

  it("detective splits a debuffed crew one swap at a time, with a 2-day cooldown and a round-robin pointer", () => {
    const p = detectivePlayer();
    const memory: PlayerMemory = {};
    const crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
    const withDebuff = (day: number, c: typeof crews) =>
      view((x) => {
        x.day = day;
        x.crews = c;
        x.today.debuff.fish1 = 10;
      });
    const first = p(withDebuff(5, crews), memory, 1).crews!;
    expect(first.fish1).not.toContain(0);
    expect(first.fish1).toHaveLength(3);
    expect(p(withDebuff(6, first), memory, 1).crews).toBeUndefined();
    const second = p(withDebuff(7, first), memory, 1).crews!;
    expect(second.fish1[1]).not.toBe(first.fish1[1]);
    expect(memory.ptr?.fish1).toBe(2);
  });
});

describe("detective preference move", () => {
  it("learns complaints from mood lines and from working alone, and moves one complainer a day", async () => {
    const { learnDislikes, preferenceMove } = await import("../../src/runner/players");
    const v = view((x) => {
      x.colonists[2]!.mood = { word: "Fed up", kind: "strain", target: "job:fish", templateKey: "mood.strain.job", variant: 0, targetId: null, job: "fish" };
      x.colonists[3]!.mood = { word: "Fed up", kind: "strain", target: "job:fish", templateKey: "mood.strain.job", variant: 0, targetId: null, job: "fish" };
      x.today.whereabouts[6] = { kind: "alone", job: "fish" };
    });
    const memory: PlayerMemory = {};
    const known = learnDislikes(v, memory, { fish: "fishing", wood: "woodcutting" });
    expect(known).toEqual({ 2: "fish", 3: "fish", 6: "wood" });
    const crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
    expect(preferenceMove(crews, known)).toBe(true);
    // Colonist 2 moves; 6 dislikes wood but is a known complainer, so 5 is taken first.
    expect(crews).toEqual({ fish1: [0, 1, 5], fish2: [3, 4], wood1: [2, 6], wood2: [7] });
  });
});

describe("static: moveRachel", () => {
  it("swaps Rachel with the first fish2 member on the chosen evening only", () => {
    const crews = { fish1: [0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] };
    const named = (day: number) =>
      view((x) => {
        x.crews = structuredClone(crews);
        x.day = day;
        x.food = 100;
        x.colonists[2]!.name = "Rachel";
      });
    const p = staticPlayer(undefined, 5);
    expect(p(named(4), {}, 1).crews).toBeUndefined();
    expect(p(named(5), {}, 1).crews).toEqual({ fish1: [0, 1, 3], fish2: [2, 4], wood1: [5, 6], wood2: [7] });
  });
});
