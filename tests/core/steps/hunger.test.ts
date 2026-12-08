import { describe, expect, it } from "vitest";
import type { HungerLevel } from "../../../src/core/types";
import { makeState, runStep } from "../../helpers/state";

function hunger(level: HungerLevel, streaks: { short?: number; full?: number; noFood?: number }, got: number) {
  const s = makeState((x) => {
    const c = x.colonists[0]!;
    c.level = level;
    c.shortStreak = streaks.short ?? 0;
    c.fullStreak = streaks.full ?? 0;
    c.noFoodStreak = streaks.noFood ?? 0;
    for (let i = 0; i < 8; i++) x.today.rations[i] = 3;
    x.today.rations[0] = got;
  });
  const r = runStep("hunger", s);
  return { c: r.state.colonists[0]!, events: r.events.map((e) => e.type) };
}

describe("hunger", () => {
  it("two days without food disables, even from normal", () => {
    expect(hunger("normal", { noFood: 1, short: 1 }, 0).c.level).toBe("disabled");
    expect(hunger("normal", { noFood: 1, short: 1 }, 0).events).toEqual(["disabled"]);
  });
  it("normal with 2 short days becomes half", () => {
    expect(hunger("normal", { short: 1 }, 1).c.level).toBe("half");
    expect(hunger("normal", {}, 1).c.level).toBe("normal");
  });
  it("half with 7 short days becomes disabled", () => {
    expect(hunger("half", { short: 6 }, 1).c.level).toBe("disabled");
    expect(hunger("half", { short: 5 }, 1).c.level).toBe("half");
  });
  it("disabled with 2 full days becomes half, and the full streak resets", () => {
    const r = hunger("disabled", { full: 1 }, 3);
    expect(r.c.level).toBe("half");
    expect(r.c.fullStreak).toBe(0);
    expect(r.events).toEqual(["recovered"]);
  });
  it("half with 2 full days becomes normal", () => {
    expect(hunger("half", { full: 1 }, 3).c.level).toBe("normal");
  });
  it("updates the streaks", () => {
    const a = hunger("normal", { full: 4, noFood: 0 }, 1).c;
    expect([a.shortStreak, a.fullStreak, a.noFoodStreak]).toEqual([1, 0, 0]);
    const b = hunger("normal", { short: 1 }, 3).c;
    expect([b.shortStreak, b.fullStreak]).toEqual([0, 1]);
  });
});
