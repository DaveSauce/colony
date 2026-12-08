// Scripted players, ported from the end of run() in spike_stage3.py. See docs/designs/barn_spike.md, file 50.
// Each reads only the PlayerView, and keeps its own notes in `memory` between days.
import type { PlayerView } from "../core/playerView";
import { rand } from "../core/rng";
import type { Id, Orders, SiteId, Starvation } from "../core/types";
import { SITE_IDS } from "../core/types";

export interface PlayerMemory {
  started?: boolean;
  /** Colonists moved onto a fishing site by the low-food move, with their home site, in move order. */
  movedHome?: [Id, SiteId][];
  ptr?: Record<SiteId, number>;
  lastSwap?: Record<SiteId, number>;
}

export type Player = (view: PlayerView, memory: PlayerMemory, seed: number) => Orders;
export type PlayerName = "static" | "rush" | "detective";
export const PLAYER_NAMES: readonly PlayerName[] = ["static", "rush", "detective"];

/** The low-food move is a player setting, not a game rule. */
export const RESERVE = 48;

type Crews = Record<SiteId, Id[]>;

export function crewsOf(view: PlayerView): Crews {
  const crews = { fish1: [], fish2: [], wood1: [], wood2: [] } as Crews;
  for (const s of view.sites) crews[s.id] = s.crew.map((c) => c.id);
  return crews;
}

const FISH_PARTNER: Record<"wood1" | "wood2", SiteId> = { wood1: "fish1", wood2: "fish2" };

/**
 * Below the reserve, every woodcutter is appended to the matching fishing crew (wood1 → fish1, wood2 → fish2), and
 * their home is remembered. Once food is back at the reserve, each one still on a fishing site returns to the end of
 * their home crew. Returns true if the crews changed.
 */
export function lowFoodMove(view: PlayerView, memory: PlayerMemory, crews: Crews): boolean {
  const moved = memory.movedHome ?? [];
  if (view.food < RESERVE && moved.length === 0) {
    for (const home of ["wood1", "wood2"] as const) {
      const target = FISH_PARTNER[home];
      for (const i of crews[home]) moved.push([i, home]);
      crews[target] = [...crews[target], ...crews[home]];
      crews[home] = [];
    }
    memory.movedHome = moved;
    return moved.length > 0;
  }
  if (view.food >= RESERVE && moved.length > 0) {
    for (const [i, home] of moved) {
      const site = (["fish1", "fish2"] as const).find((s) => crews[s].includes(i));
      if (site !== undefined) {
        crews[site] = crews[site].filter((x) => x !== i);
        crews[home] = [...crews[home], i];
      }
    }
    memory.movedHome = [];
    return true;
  }
  return false;
}

function starting(memory: PlayerMemory, starvation: Starvation | undefined, orders: Orders): void {
  if (!memory.started) {
    memory.started = true;
    if (starvation) orders.starvation = starvation;
  }
}

export function staticPlayer(starvation?: Starvation): Player {
  return (view, memory) => {
    const orders: Orders = {};
    starting(memory, starvation, orders);
    const crews = crewsOf(view);
    if (lowFoodMove(view, memory, crews)) orders.crews = crews;
    return orders;
  };
}

/** One fisher on fish1, the lowest-ID colonist not resting tomorrow, re-picked daily. Everyone else cuts wood. */
export function rushPlayer(starvation?: Starvation): Player {
  return (view, memory) => {
    const orders: Orders = {};
    starting(memory, starvation, orders);
    const weekday = view.day % 7;
    const ids = view.colonists.map((c) => c.id).sort((a, b) => a - b);
    const resting = new Set(view.colonists.filter((c) => c.restDays.includes(weekday)).map((c) => c.id));
    const fisher = ids.find((i) => !resting.has(i)) ?? (ids[0] as Id);
    const rest = ids.filter((i) => i !== fisher);
    orders.crews = {
      fish1: [fisher],
      fish2: [],
      wood1: rest.filter((_, k) => k % 2 === 0),
      wood2: rest.filter((_, k) => k % 2 === 1),
    };
    return orders;
  };
}

const SAME_JOB_PARTNER: Record<SiteId, SiteId> = { fish1: "fish2", fish2: "fish1", wood1: "wood2", wood2: "wood1" };

/**
 * Static's behaviour, plus crew splitting: a site with a debuff today, not swapped in the last 2 days and with at
 * least 2 crew, swaps its round-robin member with a random colonist from the other site of the same job.
 * The preference move (reading job complaints from mood lines) arrives in stage 1.
 */
export function detectivePlayer(starvation?: Starvation): Player {
  return (view, memory, seed) => {
    const orders: Orders = {};
    starting(memory, starvation, orders);
    const crews = crewsOf(view);
    let changed = lowFoodMove(view, memory, crews);
    const ptr = (memory.ptr ??= { fish1: 0, fish2: 0, wood1: 0, wood2: 0 });
    const lastSwap = (memory.lastSwap ??= { fish1: -9, fish2: -9, wood1: -9, wood2: -9 });
    SITE_IDS.forEach((site, siteIndex) => {
      const debuff = view.sites.find((s) => s.id === site)?.debuffPct ?? 0;
      if (debuff <= 0 || view.day - lastSwap[site] < 2 || crews[site].length < 2) return;
      const member = crews[site][ptr[site] % crews[site].length] as Id;
      ptr[site] += 1;
      const other = SAME_JOB_PARTNER[site];
      const pool = crews[other];
      if (pool.length === 0) return;
      const partner = pool[Math.floor(rand(seed, "player", view.day, "detective", siteIndex) * pool.length)] as Id;
      crews[site] = crews[site].map((x) => (x === member ? partner : x));
      crews[other] = pool.map((x) => (x === partner ? member : x));
      lastSwap[site] = lastSwap[other] = view.day;
      changed = true;
    });
    if (changed) orders.crews = crews;
    return orders;
  };
}

export function makePlayer(name: PlayerName, starvation?: Starvation): Player {
  switch (name) {
    case "static":
      return staticPlayer(starvation);
    case "rush":
      return rushPlayer(starvation);
    case "detective":
      return detectivePlayer(starvation);
  }
}
