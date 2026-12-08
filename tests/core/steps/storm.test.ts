import { describe, expect, it } from "vitest";
import { withOverrides } from "../../../src/core/content";
import { content, makeState, runStep } from "../../helpers/state";

describe("storm", () => {
  it("starts a storm with an event on its first day, and counts down", () => {
    const always = withOverrides(content, { "storm.chance": 1 });
    const r = runStep("storm", makeState(), always);
    expect(r.state.today.stormy).toBe(true);
    expect(r.events.map((e) => e.type)).toEqual(["storm"]);
    expect(r.state.stormDaysLeft).toBeGreaterThanOrEqual(0);
    expect(r.state.stormDaysLeft).toBeLessThanOrEqual(1);

    const r2 = runStep("storm", makeState((s) => (s.stormDaysLeft = 1)), always);
    expect(r2.state.today.stormy).toBe(true);
    expect(r2.state.stormDaysLeft).toBe(0);
    expect(r2.events).toHaveLength(0);
  });

  it("does nothing with chance 0", () => {
    const r = runStep("storm", makeState(), withOverrides(content, { "storm.chance": 0 }));
    expect(r.state.today.stormy).toBe(false);
    expect(r.events).toHaveLength(0);
  });
});
