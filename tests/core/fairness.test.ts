import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { withOverrides } from "../../src/core/content";
import { createRun } from "../../src/core/init";
import { step } from "../../src/core/step";
import type { GameEvent, Id, Orders, SiteId, State } from "../../src/core/types";
import { content } from "../helpers/state";

const SITES: SiteId[] = ["fish1", "fish2", "wood1", "wood2"];

const ordersArb: fc.Arbitrary<Orders> = fc.record(
  {
    crews: fc
      .tuple(fc.shuffledSubarray([0, 1, 2, 3, 4, 5, 6, 7], { minLength: 8, maxLength: 8 }), fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 8, maxLength: 8 }))
      .map(([ids, where]) => {
        const crews = { fish1: [], fish2: [], wood1: [], wood2: [] } as Record<SiteId, Id[]>;
        ids.forEach((id, k) => crews[SITES[where[k] ?? 0] as SiteId].push(id));
        return crews;
      }),
    restDays: fc.dictionary(
      fc.integer({ min: 0, max: 7 }).map(String),
      fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { maxLength: 7 }),
    ) as fc.Arbitrary<Record<Id, number[]>>,
    starvation: fc.constantFrom("workers-first" as const, "hungriest-first" as const),
  },
  { requiredKeys: [] },
);

function play(seed: number, days: Orders[], order?: Id[], c = content): { state: State; events: GameEvent[] } {
  let state = createRun("standard", c, seed);
  const events: GameEvent[] = [];
  for (const o of days) {
    const r = step(state, o, c, seed, order ? { order } : {});
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}

describe("fairness", () => {
  it("gives the same state and events whatever order colonists are processed in", () => {
    // Low food makes rationing order matter, so the test covers it.
    const lean = withOverrides(content, { "economy.startFood": 30 });
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 }),
        fc.array(ordersArb, { minLength: 30, maxLength: 30 }),
        fc.shuffledSubarray([0, 1, 2, 3, 4, 5, 6, 7], { minLength: 8, maxLength: 8 }),
        (seed, days, order) => {
          expect(play(seed, days, order, lean)).toEqual(play(seed, days, undefined, lean));
        },
      ),
      { numRuns: 40 },
    );
  });
});

describe("determinism", () => {
  it("gives identical event logs for the same seed and orders", () => {
    const days = Array.from({ length: 60 }, () => ({}));
    expect(play(42, days)).toEqual(play(42, days));
  });

  it("keeps every storm when a social tuning number changes", () => {
    const days = Array.from({ length: 150 }, () => ({}));
    const storms = (c = content) => play(7, days, undefined, c).events.filter((e) => e.type === "storm");
    const changed = withOverrides(content, { "leisure-spot.avoidAt": 0.5 });
    const a = storms();
    expect(a.length).toBeGreaterThan(0);
    expect(storms(changed)).toEqual(a);
  });
});
