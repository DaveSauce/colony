// The run loop shared by every runner command. See docs/designs/barn_spike.md, file 48.
import type { Content } from "../core/content";
import { createRun } from "../core/init";
import { playerView, type PlayerView } from "../core/playerView";
import { score } from "../core/score";
import { step } from "../core/step";
import { SETTING_IDS, type CastFlavour, type EventType, type GameEvent, type Orders, type SettingId, type Starvation, type State, type StructureId } from "../core/types";
import { label, type Bucket } from "./labeler";
import { makePlayer, type PlayerMemory, type PlayerName } from "./players";

export interface GameConfig {
  scenario: string;
  cast: CastFlavour;
  player: PlayerName;
  starvation?: Starvation;
  /** Engine stage switch, for port checks. Omitted means everything on. */
  stage?: number;
  moveRachel?: number;
  builds?: StructureId[];
}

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
    },
    jobNames,
  );
  const memory: PlayerMemory = {};
  let state = createRun(config.scenario, content, seed, config.cast);
  let dayEvents: GameEvent[] = [];
  const all: GameEvent[] = [];
  let surlyDays = 0;
  let debuffSiteDays = 0;
  const meetings = Object.fromEntries(SETTING_IDS.map((k) => [k, 0])) as Record<SettingId, number>;
  const surlyBase = content.tuning.surly?.base as number;
  const surlyGrit = content.tuning.surly?.grit as number;
  while (state.ended === null) {
    const orders = player(playerView(state, dayEvents, content), memory, seed, config.player === "oracle" ? state : undefined);
    const r = step(state, orders, content, seed, config.stage === undefined ? {} : { stage: config.stage });
    state = r.state;
    dayEvents = r.events;
    all.push(...dayEvents);
    surlyDays += state.colonists.filter((c) => c.strain >= surlyBase + surlyGrit * c.traits.grit).length;
    debuffSiteDays += Object.values(state.today.debuff).filter((d) => d > 0).length;
    for (const k of SETTING_IDS) for (const g of state.today.meetings[k]) meetings[k] += (g.length * (g.length - 1)) / 2;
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
      debuffSiteDays,
      meetings,
      ...(config.scenario === "triangle" ? { bucket: label(all) } : {}),
    },
  };
}

export function sweep(config: GameConfig, seeds: readonly number[], content: Content): RunSummary[] {
  return seeds.map((s) => playRun(config, s, content).summary);
}

export function seedRange(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, k) => from + k);
}
