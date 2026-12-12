// Test helpers. See docs/designs/barn_spike.md, file 62.
import { defaultContent } from "../../src/content";
import type { Content } from "../../src/core/content";
import { createRun } from "../../src/core/init";
import { emptyToday, runStep as coreRunStep, type StepName } from "../../src/core/step";
import type { GameEvent, Orders, State, Whereabouts } from "../../src/core/types";

export const content: Content = defaultContent();

/** A valid standard-scenario state (seed 1), changed by `edit`. Unfrozen, so tests may set fields directly. */
export function makeState(edit?: (s: State) => void, seed = 1): State {
  const s = structuredClone(createRun("standard", content, seed));
  s.today = emptyToday();
  edit?.(s);
  return s;
}

/** Puts every colonist at their crew's site today. */
export function everyoneAtWork(s: State): void {
  const w: Record<number, Whereabouts> = {};
  for (const [site, crew] of Object.entries(s.crews)) for (const i of crew) w[i] = { kind: "site", site } as Whereabouts;
  s.today.whereabouts = w;
}

export function runStep(
  name: StepName,
  state: State,
  c: Content = content,
  seed = 1,
  orders: Orders = {},
  stage?: number,
): { state: State; events: GameEvent[] } {
  return coreRunStep(name, structuredClone(state), orders, c, seed, stage === undefined ? {} : { stage });
}
