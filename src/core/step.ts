// The day loop. See docs/designs/barn_spike.md, "The day: ordered steps" and file 16.
import { commit } from "./commit";
import { range, type Content } from "./content";
import { Snapshot } from "./snapshot";
import { STEP_FNS } from "./steps";
import type { GameEvent, Id, Orders, State, Today } from "./types";
import { emptyGains, EVENT_TYPES } from "./types";

/** The 14 steps of a day, in order. */
export const STEPS = [
  "orders",
  "storm",
  "attendance",
  "work",
  "rationing",
  "pressures",
  "clashes",
  "flirting",
  "affairs",
  "jealousy",
  "hunger",
  "strain",
  "endcheck",
  "mood",
] as const;
export type StepName = (typeof STEPS)[number];

export interface StepOptions {
  /** For tests only: the order in which step functions iterate over colonists and pairs. */
  order?: readonly Id[];
  /**
   * Turns off later systems, like the Python model's `stage` switch: 0 = economy only, 1 = adds strain, 2 = adds
   * grudges, friendships and clashes, 3 = everything. Used by the port checks; play always uses everything.
   */
  stage?: number;
}

export const LATEST_STAGE = 3;

export function emptyToday(): Today {
  return {
    stormy: false,
    rainy: false,
    meals: { caught: 0, eatenFresh: 0, eatenStores: 0, dried: 0, spoiled: 0 },
    whereabouts: {},
    output: {},
    catch: 0,
    debuff: { fish1: 0, fish2: 0, wood1: 0, wood2: 0 },
    rations: {},
    skipped: [],
    resting: [],
    meetings: { work: [], breakfast: [], dinner: [], night: [], rest: [] },
    gains: emptyGains(),
  };
}

function deepFreeze<T>(o: T): T {
  if (o === null || typeof o !== "object" || Object.isFrozen(o)) return o;
  Object.freeze(o);
  for (const v of Object.values(o as object)) deepFreeze(v);
  return o;
}

const TYPE_RANK = new Map<string, number>(EVENT_TYPES.map((t, i) => [t, i]));

export function compareEvents(a: GameEvent, b: GameEvent): number {
  const t = (TYPE_RANK.get(a.type) ?? 0) - (TYPE_RANK.get(b.type) ?? 0);
  if (t !== 0) return t;
  const n = Math.max(a.actors.length, b.actors.length);
  for (let k = 0; k < n; k++) {
    const d = (a.actors[k] ?? -1) - (b.actors[k] ?? -1);
    if (d !== 0) return d;
  }
  return 0;
}

/** Runs one named step against the state. Exported for tests. */
export function runStep(
  name: StepName,
  state: State,
  orders: Orders,
  content: Content,
  seed: number,
  opts: StepOptions = {},
  dayEvents: readonly GameEvent[] = [],
): { state: State; events: GameEvent[] } {
  const fn = STEP_FNS[name];
  if (!fn) return { state, events: [] };
  const order = opts.order ?? state.colonists.map((c) => c.id);
  const snap = new Snapshot(deepFreeze(state), content, seed, order, orders, dayEvents, opts.stage ?? LATEST_STAGE);
  const result = fn(snap);
  let next = commit(state, result.writes, { pressure: range(content, "ranges", "pressure") });
  if (result.today) next = { ...next, today: { ...next.today, ...result.today } };
  return { state: next, events: [...result.events].sort(compareEvents) };
}

/** Advances the run by one day. Once the run has ended, it returns the state unchanged. */
export function step(
  state: State,
  orders: Orders,
  content: Content,
  seed: number,
  opts: StepOptions = {},
): { state: State; events: GameEvent[] } {
  if (state.ended !== null) return { state, events: [] };
  let s: State = { ...state, today: emptyToday() };
  const events: GameEvent[] = [];
  for (const name of STEPS) {
    const r = runStep(name, s, orders, content, seed, opts, events);
    s = r.state;
    events.push(...r.events);
  }
  return { state: deepFreeze({ ...s, day: s.day + 1 }), events };
}
