import { describe, expect, it } from "vitest";
import { makeState, runStep } from "../../helpers/state";

describe("orders", () => {
  it("applies crews, rest days and the starvation rule", () => {
    const s = makeState();
    const crews = { fish1: [0, 1, 2, 3], fish2: [4], wood1: [5, 6], wood2: [7] };
    const r = runStep("orders", s, undefined, 1, { crews, restDays: { 3: [5, 1] }, starvation: "hungriest-first" });
    expect(r.state.crews).toEqual(crews);
    expect(r.state.colonists[3]?.restDays).toEqual([1, 5]);
    expect(r.state.starvation).toBe("hungriest-first");
  });

  it("allows 0 and 7 rest days", () => {
    const r = runStep("orders", makeState(), undefined, 1, { restDays: { 0: [], 1: [0, 1, 2, 3, 4, 5, 6] } });
    expect(r.state.colonists[0]?.restDays).toEqual([]);
    expect(r.state.colonists[1]?.restDays).toHaveLength(7);
  });

  it("rejects crews that miss or repeat a colonist, and bad weekdays", () => {
    const s = makeState();
    expect(() => runStep("orders", s, undefined, 1, { crews: { fish1: [0, 1], fish2: [2], wood1: [3], wood2: [4] } })).toThrow(/exactly one crew/);
    expect(() => runStep("orders", s, undefined, 1, { crews: { fish1: [0, 0, 1, 2], fish2: [3, 4], wood1: [5, 6], wood2: [7] } })).toThrow(/more than one/);
    expect(() => runStep("orders", s, undefined, 1, { restDays: { 0: [7] } })).toThrow(/weekdays/);
    expect(() => runStep("orders", s, undefined, 1, { restDays: { 0: [1, 1] } })).toThrow(/weekdays/);
  });
});
