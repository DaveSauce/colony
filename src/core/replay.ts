// Replay: rebuild a run from its seed and daily orders. See docs/designs/barn_spike.md, file 24.
import type { Content } from "./content";
import { createRun } from "./init";
import { hashString } from "./rng";
import { step } from "./step";
import type { CastFlavour, GameEvent, Orders, State } from "./types";

export interface RunRecord {
  seed: number;
  scenario: string;
  cast: CastFlavour;
  orders: Orders[];
}

export function replay(run: RunRecord, content: Content): { state: State; events: GameEvent[] } {
  let state = createRun(run.scenario, content, run.seed, run.cast);
  const events: GameEvent[] = [];
  for (const orders of run.orders) {
    if (state.ended !== null) break;
    const r = step(state, orders, content, run.seed);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}

export interface Fingerprint {
  day: number;
  food: number;
  wood: number;
  eventsHash: number;
}

export function fingerprint(state: State, events: readonly GameEvent[]): Fingerprint {
  return { day: state.day, food: state.food, wood: state.wood, eventsHash: hashString(JSON.stringify(events)) };
}
