// Scripted players, ported from the end of run() in spike_stage3.py. See docs/designs/barn_spike.md, file 50.
// Each reads only the PlayerView, and keeps its own notes in `memory` between days.
import type { PlayerView } from "../core/playerView";
import { rand } from "../core/rng";
import type { Id, JobId, Orders, SiteId, Starvation, State, StructureId } from "../core/types";
import { SITE_IDS } from "../core/types";

export interface PlayerMemory {
  started?: boolean;
  /** Colonists moved onto a fishing site by the low-food move, with their home site, in move order. */
  movedHome?: [Id, SiteId][];
  ptr?: Record<SiteId, number>;
  lastSwap?: Record<SiteId, number>;
  /** Colonists known to dislike a job, from mood lines that named it or from working alone at the other job. */
  dislikes?: Record<Id, JobId>;
  /** Pairs seen fighting or refusing each other in the digest, as "a|b" with a < b. */
  enemies?: string[];
  /** How many shelters stood when sleeping places were last chosen. */
  shelterCount?: number;
}

/** `hidden` is passed only to the oracle, a measuring tool that cheats by reading hidden state. */
export type Player = (view: PlayerView, memory: PlayerMemory, seed: number, hidden?: State) => Orders;
export type PlayerName = "static" | "rush" | "detective" | "idle" | "oracle";
/**
 * Shelter policies: the detective splits by clues, the oracle by hidden feelings, and either can instead split evenly
 * by id, ignoring both (a control for the shelter suites).
 */
export const SLEEP_POLICIES = ["clues", "feelings", "even"] as const;
export type SleepPolicy = (typeof SLEEP_POLICIES)[number];

export interface PlayerOptions {
  starvation?: Starvation;
  /** Static player only: on the evening view.day equals this, swap Rachel with the first member of fish2. */
  moveRachel?: number;
  /**
   * Camp structures to build, in order, each as soon as there is wood for it; "shelter" may repeat. Default: none for
   * idle, rack and two shelters for the detective and the oracle, else rack and one shelter.
   */
  builds?: StructureId[];
  /** Detective ("clues", the default, or "even") and oracle ("feelings", the default, or "even") only. */
  sleep?: SleepPolicy;
}
export const PLAYER_NAMES: readonly PlayerName[] = ["static", "rush", "detective", "idle", "oracle"];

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

export function staticPlayer(starvation?: Starvation, moveRachel?: number): Player {
  return (view, memory) => {
    const orders: Orders = {};
    starting(memory, starvation, orders);
    const crews = crewsOf(view);
    let changed = false;
    if (moveRachel !== undefined && view.day === moveRachel) changed = moveRachelAway(view, crews);
    if (lowFoodMove(view, memory, crews)) changed = true;
    if (changed) orders.crews = crews;
    return orders;
  };
}

/** Swaps Rachel with the first member of fish2, if she is still on fish1. Before the low-food move, as in Python. */
export function moveRachelAway(view: PlayerView, crews: Crews): boolean {
  const rachel = view.colonists.find((c) => c.name === "Rachel")?.id;
  const other = crews.fish2[0];
  if (rachel === undefined || other === undefined || !crews.fish1.includes(rachel)) return false;
  crews.fish1 = crews.fish1.map((x) => (x === rachel ? other : x));
  crews.fish2 = crews.fish2.map((x) => (x === other ? rachel : x));
  return true;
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

const SITE_JOB: Record<SiteId, JobId> = { fish1: "fish", fish2: "fish", wood1: "wood", wood2: "wood" };
const OTHER_JOB: Record<JobId, JobId> = { fish: "wood", wood: "fish" };

/** Reads job complaints from the view: a mood line that names a job, or a colonist working alone at the other job. */
export function learnDislikes(view: PlayerView, memory: PlayerMemory, jobNames: Record<JobId, string>): Record<Id, JobId> {
  const known = (memory.dislikes ??= {});
  for (const c of view.colonists) {
    for (const job of ["fish", "wood"] as const) {
      if (c.moodLine.includes(jobNames[job])) known[c.id] = job;
    }
  }
  for (const a of view.alone) known[a.id] = OTHER_JOB[a.job];
  return known;
}

/**
 * Preference move: the lowest-ID colonist known to dislike the job of their site is swapped with a colonist at a site
 * of the other job. Candidates known to dislike the first colonist's job are skipped; the rest are ordered by
 * (has complained, ID). At most one move a day. Returns true if the crews changed.
 */
export function preferenceMove(crews: Crews, known: Record<Id, JobId>): boolean {
  const siteOf = (i: Id) => (Object.keys(crews) as SiteId[]).find((s) => crews[s].includes(i));
  const ids = Object.values(crews).flat().sort((a, b) => a - b);
  for (const i of ids) {
    const site = siteOf(i);
    if (site === undefined || known[i] !== SITE_JOB[site]) continue;
    const wanted = OTHER_JOB[SITE_JOB[site]];
    const candidates = ids
      .filter((x) => {
        const xs = siteOf(x);
        return xs !== undefined && SITE_JOB[xs] === wanted && known[x] !== SITE_JOB[site];
      })
      .sort((a, b) => Number(a in known) - Number(b in known) || a - b);
    const x = candidates[0];
    if (x === undefined) continue;
    const xs = siteOf(x) as SiteId;
    crews[site] = crews[site].map((y) => (y === i ? x : y));
    crews[xs] = crews[xs].map((y) => (y === x ? i : y));
    return true;
  }
  return false;
}

const SAME_JOB_PARTNER: Record<SiteId, SiteId> = { fish1: "fish2", fish2: "fish1", wood1: "wood2", wood2: "wood1" };

/**
 * Static's behaviour, plus two evening steps: the preference move, then crew splitting. A site with a debuff today,
 * not swapped in the last 2 days and with at least 2 crew, swaps its round-robin member with a random colonist from
 * the other site of the same job.
 */
export function detectivePlayer(starvation?: Starvation, jobNames: Record<JobId, string> = DEFAULT_JOB_NAMES): Player {
  return (view, memory, seed) => {
    const orders: Orders = {};
    starting(memory, starvation, orders);
    const crews = crewsOf(view);
    let changed = lowFoodMove(view, memory, crews);
    if (preferenceMove(crews, learnDislikes(view, memory, jobNames))) changed = true;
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

const DEFAULT_JOB_NAMES: Record<JobId, string> = { fish: "fishing", wood: "woodcutting" };

/** The next structure in the plan that doesn't stand yet; each "shelter" entry counts as one more shelter. */
export function nextBuild(view: PlayerView, plan: readonly StructureId[]): { id: StructureId; cost: number } | null {
  let shelters = 0;
  for (const id of plan) {
    if (id === "shelter") {
      shelters += 1;
      if (view.shelters.length < shelters) return { id, cost: view.nextShelterCost };
    } else {
      const s = view.structures.find((x) => x.id === id);
      if (s && !s.built) return { id, cost: s.cost };
    }
  }
  return null;
}

/** Adds a build plan to a player: the next unbuilt structure in the plan, once there is wood for it. */
export function withBuilds(player: Player, plan: readonly StructureId[]): Player {
  return (view, memory, seed, hidden) => {
    const orders = player(view, memory, seed, hidden);
    const next = nextBuild(view, plan);
    if (next && view.wood >= next.cost) orders.build = next.id;
    return orders;
  };
}

/**
 * Fills shelters one colonist at a time, in id order, keeping each to at most ceil(n ÷ shelters). `score` rates
 * putting i beside the colonists already in a shelter (higher is better); ties go to the emptier, then lower, shelter.
 * Disabled colonists are placed too: they still take up room.
 */
export function placeInShelters(ids: readonly Id[], count: number, score: (i: Id, members: readonly Id[]) => number): Id[][] {
  const cap = Math.ceil(ids.length / count);
  const out: Id[][] = Array.from({ length: count }, () => []);
  for (const i of [...ids].sort((a, b) => a - b)) {
    let best = -1;
    for (let k = 0; k < count; k++) {
      if (out[k]!.length >= cap) continue;
      if (best < 0) {
        best = k;
        continue;
      }
      const d = score(i, out[k]!) - score(i, out[best]!);
      if (d > 1e-9 || (Math.abs(d) <= 1e-9 && out[k]!.length < out[best]!.length)) best = k;
    }
    out[best]!.push(i);
  }
  return out;
}

/** The sleep orders that move colonists from where they are to `want`, or undefined if nothing changes. */
export function sleepOrders(view: PlayerView, want: readonly Id[][]): Orders["sleep"] {
  const now = new Map<Id, number>();
  view.shelters.forEach((s, k) => s.members.forEach((i) => now.set(i, k)));
  const sleep: Record<Id, number | null> = {};
  want.forEach((s, k) => s.forEach((i) => now.get(i) !== k && (sleep[i] = k)));
  return Object.keys(sleep).length > 0 ? sleep : undefined;
}

/**
 * The detective's shelter policy: keep apart the pairs it has seen fight or refuse each other in the digest. It
 * re-places everyone the day after a shelter is built or a new pair is seen, once there are two or more shelters.
 */
export function detectiveSleep(player: Player): Player {
  return (view, memory, seed, hidden) => {
    const orders = player(view, memory, seed, hidden);
    const known = new Set(memory.enemies ?? []);
    let learned = false;
    for (const [a, b] of view.named) {
      if (!known.has(`${a}|${b}`)) {
        known.add(`${a}|${b}`);
        learned = true;
      }
    }
    memory.enemies = [...known].sort();
    const newShelter = view.shelters.length !== (memory.shelterCount ?? 0);
    memory.shelterCount = view.shelters.length;
    if (view.shelters.length < 2 || (!learned && !newShelter)) return orders;
    const enemy = (i: Id, o: Id) => known.has(i < o ? `${i}|${o}` : `${o}|${i}`);
    const want = placeInShelters(view.colonists.map((c) => c.id), view.shelters.length, (i, members) => -members.filter((o) => enemy(i, o)).length);
    const sleep = sleepOrders(view, want);
    if (sleep) orders.sleep = sleep;
    return orders;
  };
}

/**
 * The even shelter policy, a control for the shelter suites: the day after each new shelter, once there are two or
 * more, everyone is placed with every score 0. The split then depends only on ids and shelter sizes, and matches the
 * detective's until it learns its first pair.
 */
export function evenSleep(player: Player): Player {
  return (view, memory, seed, hidden) => {
    const orders = player(view, memory, seed, hidden);
    const newShelter = view.shelters.length !== (memory.shelterCount ?? 0);
    memory.shelterCount = view.shelters.length;
    if (view.shelters.length < 2 || !newShelter) return orders;
    const sleep = sleepOrders(view, placeInShelters(view.colonists.map((c) => c.id), view.shelters.length, () => 0));
    if (sleep) orders.sleep = sleep;
    return orders;
  };
}

/** The oracle's shelter policy: every day, put friends together and grudges apart, by hidden feelings. */
export function oracleSleep(player: Player): Player {
  return (view, memory, seed, hidden) => {
    const orders = player(view, memory, seed, hidden);
    if (!hidden) throw new Error("the oracle player needs hidden state");
    const count = view.shelters.length;
    if (count < 2) return orders;
    const together = oracleTogether(hidden);
    const total = (s: readonly Id[]) => s.reduce((t, a, x) => t + s.slice(x + 1).reduce((u, b) => u + together(a, b), 0), 0);
    const want = placeInShelters(view.colonists.map((c) => c.id), count, (i, members) => members.reduce((t, o) => t + together(i, o), 0));
    // Swap passes, keeping shelter sizes, while the total improves.
    for (let pass = 0; pass < 20; pass++) {
      let improved = false;
      for (let p = 0; p < count; p++)
        for (let q = p + 1; q < count; q++)
          for (const a of [...want[p]!])
            for (const b of [...want[q]!]) {
              if (!want[p]!.includes(a) || !want[q]!.includes(b)) continue;
              const np = want[p]!.map((x) => (x === a ? b : x));
              const nq = want[q]!.map((x) => (x === b ? a : x));
              if (total(np) + total(nq) > total(want[p]!) + total(want[q]!) + 1e-9) {
                want[p] = np;
                want[q] = nq;
                improved = true;
              }
            }
      if (!improved) break;
    }
    const sleep = sleepOrders(view, want);
    if (sleep) orders.sleep = sleep;
    return orders;
  };
}

export function makePlayer(name: PlayerName, opts: PlayerOptions = {}, jobNames?: Record<JobId, string>): Player {
  const plan =
    opts.builds ??
    (name === "idle" ? [] : name === "detective" || name === "oracle" ? (["rack", "shelter", "shelter"] as StructureId[]) : (["rack", "shelter"] as StructureId[]));
  const base = basePlayer(name, opts, jobNames);
  const allowed: Partial<Record<PlayerName, readonly SleepPolicy[]>> = { detective: ["clues", "even"], oracle: ["feelings", "even"] };
  if (opts.sleep !== undefined && !allowed[name]?.includes(opts.sleep)) throw new Error(`the ${name} player has no "${opts.sleep}" shelter policy`);
  const sleeping =
    opts.sleep === "even"
      ? evenSleep(base)
      : name === "detective"
        ? detectiveSleep(base)
        : name === "oracle"
          ? oracleSleep(base)
          : base;
  return withBuilds(sleeping, plan);
}

function basePlayer(name: PlayerName, opts: PlayerOptions, jobNames?: Record<JobId, string>): Player {
  const { starvation, moveRachel } = opts;
  if (moveRachel !== undefined && name !== "static") throw new Error("--move-rachel works with the static player only");
  switch (name) {
    case "static":
      return staticPlayer(starvation, moveRachel);
    case "rush":
      return rushPlayer(starvation);
    case "detective":
      return detectivePlayer(starvation, jobNames);
    case "idle":
      return (_view, memory) => {
        const orders: Orders = {};
        starting(memory, starvation, orders);
        return orders;
      };
    case "oracle":
      return oraclePlayer(starvation);
  }
}

/**
 * The oracle's score for keeping a and b together, from hidden state: friends and partners score up, hot or
 * resentful pairs score down. Shared by its crew and shelter placement.
 */
export function oracleTogether(hidden: State): (a: Id, b: Id) => number {
  const pair = (a: Id, b: Id) => hidden.pairs[`${a}|${b}`] ?? { grievance: 0, bond: 0 };
  // Heat, as the rules compute it with the default tuning: grievance, plus temper, plus a Surly bonus.
  const heat = (a: Id, b: Id) => {
    const c = hidden.colonists[a]!;
    const surly = c.strain >= 4 + 2 * c.traits.grit;
    return pair(a, b).grievance + 2 * c.traits.temper + (surly ? 1.5 : 0);
  };
  return (a, b) => {
    const h = Math.max(heat(a, b), heat(b, a));
    const g = Math.max(pair(a, b).grievance, pair(b, a).grievance);
    const close = hidden.colonists[a]?.partner === b || pair(a, b).bond >= 3 || pair(b, a).bond >= 3;
    return (close ? 1 : 0) - (h >= 7 ? 4 : h >= 5 ? 2 : 0) - g / 5;
  };
}

/**
 * A measuring tool, not a fair player: it reads hidden state. It makes the static player's low-food move, then swaps
 * colonists between sites (keeping each crew's size) to put friends and partners together, keep grudges apart, and
 * give colonists the job they prefer. Its results are the upper bound on what crew placement can achieve.
 */
export function oraclePlayer(starvation?: Starvation): Player {
  return (view, memory, _seed, hidden) => {
    if (!hidden) throw new Error("the oracle player needs hidden state");
    const orders: Orders = {};
    starting(memory, starvation, orders);
    const crews = crewsOf(view);
    lowFoodMove(view, memory, crews);
    const together = oracleTogether(hidden);
    const jobOf = (s: SiteId) => (s.startsWith("fish") ? "fish" : "wood");
    const fit = (i: Id, s: SiteId) => {
      const p = hidden.colonists[i]?.prefers;
      return p != null && p !== jobOf(s) ? -0.5 : 0;
    };
    const siteScore = (s: SiteId, members: Id[]) => {
      let t = 0;
      for (let x = 0; x < members.length; x++) {
        t += fit(members[x]!, s);
        for (let y = x + 1; y < members.length; y++) t += together(members[x]!, members[y]!);
      }
      return t;
    };
    const sites = Object.keys(crews) as SiteId[];
    for (let pass = 0; pass < 20; pass++) {
      let improved = false;
      for (const s1 of sites)
        for (const s2 of sites) {
          if (s1 >= s2) continue;
          for (const a of [...crews[s1]])
            for (const b of [...crews[s2]]) {
              if (!crews[s1].includes(a) || !crews[s2].includes(b)) continue;
              const before = siteScore(s1, crews[s1]) + siteScore(s2, crews[s2]);
              const n1 = crews[s1].map((x) => (x === a ? b : x));
              const n2 = crews[s2].map((x) => (x === b ? a : x));
              if (siteScore(s1, n1) + siteScore(s2, n2) > before + 1e-9) {
                crews[s1] = n1;
                crews[s2] = n2;
                improved = true;
              }
            }
        }
      if (!improved) break;
    }
    if (JSON.stringify(crews) !== JSON.stringify(crewsOf(view))) orders.crews = crews;
    return orders;
  };
}
