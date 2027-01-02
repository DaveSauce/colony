// The run loop shared by every runner command. See docs/designs/barn_spike.md, file 48.
import type { Content } from "../core/content";
import { createRun } from "../core/init";
import { playerView, type PlayerView } from "../core/playerView";
import { score } from "../core/score";
import { Snapshot } from "../core/snapshot";
import { step } from "../core/step";
import { emptyGains, GAIN_KEYS, SETTING_IDS, type CastFlavour, type Gain, type GainKey, type EventType, type GameEvent, type Orders, type SettingId, type Starvation, type State, type StructureId } from "../core/types";
import { label, type Bucket } from "./labeler";
import { makePlayer, type PlayerMemory, type PlayerName, type SleepPolicy } from "./players";

export interface GameConfig {
  scenario: string;
  cast: CastFlavour;
  player: PlayerName;
  starvation?: Starvation;
  /** Engine stage switch, for port checks. Omitted means everything on. */
  stage?: number;
  moveRachel?: number;
  builds?: StructureId[];
  /** Shelter policy: "clues" (detective) or "feelings" (oracle), the defaults, or "even", which ignores both. */
  sleep?: SleepPolicy;
}

/**
 * The morale window, in days. Long enough for grudges to form: at day 30 only about 1 colonist-day in 10 holds a
 * grudge at the resentment line, against about 1 in 5 by days 49–55. See docs/designs/movement.md, stage 3A.
 */
export const MORALE_DAYS = 60;

export interface RunSummary {
  seed: number;
  ended: State["ended"];
  day: number;
  score: number;
  food: number;
  wood: number;
  counts: Partial<Record<EventType, number>>;
  surlyDays: number;
  debuffSiteDays: number;
  /** Pair-meetings per setting over the run: a group of n counts n × (n − 1) / 2 each day. See docs/designs/movement.md. */
  meetings: Record<SettingId, number>;
  /** Grudge and friendship gained in the pressures step over the run, by where it came from. */
  gains: Record<GainKey, Gain>;
  /** Percent of the 56 ordered pairs at refusal heat (refuse.at) after day 30; null if the run ended sooner. */
  refusalPairs: number | null;
  /** Surly colonist-days and all colonist-days over the first MORALE_DAYS days, or until the run ends; disabled colonists count. */
  earlySurly: { surly: number; colonistDays: number };
  /** The story bucket, for triangle runs. */
  bucket?: Bucket;
}

export interface DayRecord {
  orders: Orders;
  events: GameEvent[];
  view: PlayerView;
  state: State;
}

/** Plays one run to its end. `onDay` sees each finished day, for logs. */
export function playRun(
  config: GameConfig,
  seed: number,
  content: Content,
  onDay?: (day: DayRecord) => void,
): { state: State; events: GameEvent[]; summary: RunSummary } {
  const jobNames = Object.fromEntries(content.jobs.map((j) => [j.id, j.name])) as Record<"fish" | "wood", string>;
  const player = makePlayer(
    config.player,
    {
      ...(config.starvation ? { starvation: config.starvation } : {}),
      ...(config.moveRachel !== undefined ? { moveRachel: config.moveRachel } : {}),
      ...(config.builds ? { builds: config.builds } : {}),
      ...(config.sleep ? { sleep: config.sleep } : {}),
    },
    jobNames,
  );
  const memory: PlayerMemory = {};
  let state = createRun(config.scenario, content, seed, config.cast);
  let dayEvents: GameEvent[] = [];
  const all: GameEvent[] = [];
  let surlyDays = 0;
  const earlySurly = { surly: 0, colonistDays: 0 };
  let debuffSiteDays = 0;
  const meetings = Object.fromEntries(SETTING_IDS.map((k) => [k, 0])) as Record<SettingId, number>;
  const gains = emptyGains();
  let refusalPairs: number | null = null;
  const surlyBase = content.tuning.surly?.base as number;
  const surlyGrit = content.tuning.surly?.grit as number;
  while (state.ended === null) {
    const orders = player(playerView(state, dayEvents, content), memory, seed, config.player === "oracle" ? state : undefined);
    const r = step(state, orders, content, seed, config.stage === undefined ? {} : { stage: config.stage });
    state = r.state;
    dayEvents = r.events;
    all.push(...dayEvents);
    const surlyToday = state.colonists.filter((c) => c.strain >= surlyBase + surlyGrit * c.traits.grit).length;
    surlyDays += surlyToday;
    // state.day has moved on to tomorrow, so days 0 to MORALE_DAYS − 1 are the steps that end with state.day ≤ MORALE_DAYS.
    if (state.day <= MORALE_DAYS) {
      earlySurly.surly += surlyToday;
      earlySurly.colonistDays += state.colonists.length;
    }
    debuffSiteDays += Object.values(state.today.debuff).filter((d) => d > 0).length;
    for (const k of SETTING_IDS) for (const g of state.today.meetings[k]) meetings[k] += (g.length * (g.length - 1)) / 2;
    for (const k of GAIN_KEYS) {
      gains[k].grudge += state.today.gains[k].grudge;
      gains[k].friendship += state.today.gains[k].friendship;
    }
    if (state.day === 30) refusalPairs = refusalPairShare(state, content, seed);
    if (onDay) onDay({ orders, events: dayEvents, view: playerView(state, dayEvents, content), state });
  }
  const counts: Partial<Record<EventType, number>> = {};
  for (const e of all) counts[e.type] = (counts[e.type] ?? 0) + 1;
  return {
    state,
    events: all,
    summary: {
      seed,
      ended: state.ended,
      day: state.day,
      score: score(state, content).total,
      food: state.food,
      wood: state.wood,
      counts,
      surlyDays,
      earlySurly,
      debuffSiteDays,
      meetings,
      gains,
      refusalPairs,
      ...(config.scenario === "triangle" ? { bucket: label(all) } : {}),
    },
  };
}

/** Percent of ordered pairs whose heat is at or above refuse.at. Disabled colonists count: their grudges persist. */
export function refusalPairShare(state: State, content: Content, seed: number): number {
  const ids = state.colonists.map((c) => c.id);
  const snap = new Snapshot(state, content, seed, ids);
  const at = snap.num("refuse", "at");
  let hot = 0;
  let pairs = 0;
  for (const a of ids) for (const b of ids) if (a !== b) {
    pairs++;
    if (snap.heat(a, b) >= at) hot++;
  }
  return (100 * hot) / pairs;
}

export function sweep(config: GameConfig, seeds: readonly number[], content: Content): RunSummary[] {
  return seeds.map((s) => playRun(config, s, content).summary);
}

export function seedRange(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, k) => from + k);
}
