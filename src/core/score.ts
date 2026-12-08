// Scoring. See docs/designs/barn_spike.md, file 19.
import { num, type Content } from "./content";
import type { State } from "./types";

export interface Score {
  total: number;
  parts: { speed: number; food: number; happy: number };
}

/** Read after the final step, so `day` is already incremented (Python's d + 1). */
export function score(state: State, content: Content): Score {
  if (state.ended !== "barn") return { total: 0, parts: { speed: 0, food: 0, happy: 0 } };
  const n = (k: string) => num(content, "score", k);
  const surly = (strain: number, grit: number) =>
    strain >= num(content, "surly", "base") + num(content, "surly", "grit") * grit;
  const happyCount = state.colonists.filter(
    (c) => c.shortStreak === 0 && c.level === "normal" && !surly(c.strain, c.traits.grit),
  ).length;
  const speed = Math.max(0, n("base") - n("perDay") * state.day);
  const food = (n("perRationDay") * state.food) / (num(content, "ration", "need") * state.colonists.length);
  const happy = n("perHappy") * happyCount;
  return { total: speed + food + happy, parts: { speed, food, happy } };
}
