import { describe, expect, it } from "vitest";
import { allRules, checkRegistry, GLOBAL_BLOCKS } from "../../src/core/registry";
import "../../src/core/steps";
import { content } from "../helpers/state";

describe("registry", () => {
  it("has a tuning block for every declared rule, and a declared rule for every non-global block", () => {
    expect(() => checkRegistry(content)).not.toThrow();
    for (const id of allRules()) expect(content.tuning[id]).toBeDefined();
    for (const block of Object.keys(content.tuning)) expect(allRules().includes(block) || GLOBAL_BLOCKS.includes(block)).toBe(true);
  });

  it("throws when a rule has no block, or a block has no rule", () => {
    const noStorm = Object.fromEntries(Object.entries(content.tuning).filter(([k]) => k !== "storm"));
    expect(() => checkRegistry({ ...content, tuning: noStorm })).toThrow(/"storm" has no block/);
    expect(() => checkRegistry({ ...content, tuning: { ...content.tuning, stray: {} } })).toThrow(/"stray" has no declared rule/);
  });
});
