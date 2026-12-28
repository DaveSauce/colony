// The rule index. A rule ID names a tuning block and labels writes and events. See docs/designs/barn_spike.md, file 13.
import type { Content } from "./content";

/** Tuning blocks shared by several steps, not owned by one rule. */
export const GLOBAL_BLOCKS: readonly string[] = ["economy", "surly", "heat", "ranges", "score", "schedule"];

const declared = new Map<string, string[]>();

/** Each step file lists the rule IDs it uses. */
export function declareRules(step: string, ids: readonly string[]): void {
  declared.set(step, [...ids]);
}

export function rulesFor(step: string): readonly string[] {
  return declared.get(step) ?? [];
}

export function allRules(): string[] {
  return [...declared.values()].flat();
}

/** Throws if a declared rule has no tuning block, or a non-global tuning block has no declared rule. */
export function checkRegistry(content: Content, rules: readonly string[] = allRules()): void {
  const ruleSet = new Set(rules);
  for (const id of ruleSet) {
    if (!(id in content.tuning)) throw new Error(`rule "${id}" has no block in tuning.json`);
  }
  for (const block of Object.keys(content.tuning)) {
    if (!ruleSet.has(block) && !GLOBAL_BLOCKS.includes(block)) {
      throw new Error(`tuning.json block "${block}" has no declared rule`);
    }
  }
}
