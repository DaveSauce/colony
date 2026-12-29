// Committing a step's writes. See docs/designs/barn_spike.md, "Fairness inside a step" and file 15.
import type { Colonist, Pair, PairKey, Path, State, Write } from "./types";

export interface Ranges {
  pressure: [number, number];
}

const COLONIST_PRESSURES = new Set<keyof Colonist>(["strain"]);
const COLONIST_COUNTERS = new Set<keyof Colonist>(["daysSinceRest", "shortStreak", "fullStreak", "noFoodStreak", "wetNights"]);
const PAIR_PRESSURES = new Set<keyof Pair>(["grievance", "bond", "scar"]);

function pathKey(p: Path): string {
  if ("colony" in p) return `colony:${p.colony}`;
  if ("colonist" in p) return `colonist:${p.colonist}:${String(p.key)}`;
  if ("pair" in p) return `pair:${p.pair}:${String(p.key)}`;
  if ("crews" in p) return `crews:${p.crews}`;
  if ("structures" in p) return "structures";
  if ("shelters" in p) return "shelters";
  return "affairs";
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** Copy-on-write state holder, so untouched colonists and pairs keep their identity. */
class Draft {
  state: State;
  private colonistsCopied = false;
  private pairsCopied = false;
  private copiedColonists = new Set<number>();
  private copiedPairs = new Set<PairKey>();
  constructor(base: State) {
    this.state = { ...base };
  }
  colonist(id: number): Colonist {
    if (!this.colonistsCopied) {
      this.state.colonists = [...this.state.colonists];
      this.colonistsCopied = true;
    }
    if (!this.copiedColonists.has(id)) {
      const c = this.state.colonists[id];
      if (!c) throw new Error(`write to unknown colonist ${id}`);
      this.state.colonists[id] = { ...c };
      this.copiedColonists.add(id);
    }
    return this.state.colonists[id] as Colonist;
  }
  pair(key: PairKey): Pair {
    if (!this.pairsCopied) {
      this.state.pairs = { ...this.state.pairs };
      this.pairsCopied = true;
    }
    if (!this.copiedPairs.has(key)) {
      const p = this.state.pairs[key];
      if (!p) throw new Error(`write to unknown pair ${key}`);
      this.state.pairs[key] = { ...p };
      this.copiedPairs.add(key);
    }
    return this.state.pairs[key] as Pair;
  }
  touchedPairs(): PairKey[] {
    return [...this.copiedPairs];
  }
  get(p: Path): unknown {
    const s = this.state;
    if ("colony" in p) return s[p.colony];
    if ("colonist" in p) return s.colonists[p.colonist]?.[p.key];
    if ("pair" in p) return s.pairs[p.pair]?.[p.key];
    if ("crews" in p) return s.crews[p.crews];
    if ("structures" in p) return s.structures;
    if ("shelters" in p) return s.shelters;
    return s.affairs;
  }
  set(p: Path, value: unknown, ranges: Ranges): void {
    if ("colony" in p) {
      let v = value;
      if (p.colony === "food" || p.colony === "wood" || p.colony === "stormDaysLeft") v = Math.max(0, value as number);
      (this.state as unknown as Record<string, unknown>)[p.colony] = v;
    } else if ("colonist" in p) {
      let v = value;
      if (COLONIST_PRESSURES.has(p.key)) v = clamp(value as number, ...ranges.pressure);
      else if (COLONIST_COUNTERS.has(p.key)) v = Math.max(0, value as number);
      (this.colonist(p.colonist) as unknown as Record<string, unknown>)[p.key] = v;
    } else if ("pair" in p) {
      let v = value;
      if (PAIR_PRESSURES.has(p.key)) v = clamp(value as number, ...ranges.pressure);
      else if (p.key === "rejections") v = Math.max(0, value as number);
      (this.pair(p.pair) as unknown as Record<string, unknown>)[p.key] = v;
    } else if ("crews" in p) {
      this.state.crews = { ...this.state.crews, [p.crews]: value as number[] };
    } else if ("structures" in p) {
      this.state.structures = value as State["structures"];
    } else if ("shelters" in p) {
      this.state.shelters = value as State["shelters"];
    } else {
      this.state.affairs = value as PairKey[];
    }
  }
}

/** Applies a step's writes: combine each path's writes, clamp, then raise grievance to its scar. */
export function commit(state: State, writes: readonly Write[], ranges: Ranges): State {
  if (writes.length === 0) return state;
  const groups = new Map<string, Write[]>();
  for (const w of writes) {
    const k = pathKey(w.path);
    const g = groups.get(k);
    if (g) g.push(w);
    else groups.set(k, [w]);
  }
  const draft = new Draft(state);
  for (const [key, group] of [...groups.entries()].sort((x, y) => cmp(x[0], y[0]))) {
    const first = group[0] as Write;
    const mode = first.combine;
    if (group.some((w) => w.combine !== mode)) throw new Error(`mixed combine modes on ${key}`);
    const current = draft.get(first.path);
    switch (mode) {
      case "sum": {
        const sorted = [...group].sort((a, b) => cmp(a.rule, b.rule) || cmp(a.subject, b.subject));
        let total = current as number;
        for (const w of sorted) total += w.value as number;
        draft.set(first.path, total, ranges);
        break;
      }
      case "same": {
        for (const w of group) {
          if (!same(w.value, first.value)) {
            throw new Error(`conflicting "same" writes on ${key}: ${JSON.stringify(first.value)} vs ${JSON.stringify(w.value)}`);
          }
        }
        draft.set(first.path, first.value, ranges);
        break;
      }
      case "max": {
        let best = current as number;
        for (const w of group) best = Math.max(best, w.value as number);
        draft.set(first.path, best, ranges);
        break;
      }
      case "insert":
      case "remove": {
        const list = new Set(current as PairKey[]);
        const keys = [...new Set(group.map((w) => w.value as PairKey))].sort(cmp);
        for (const k of keys) {
          if (mode === "insert") list.add(k);
          else list.delete(k);
        }
        draft.set(first.path, [...list].sort(cmp), ranges);
        break;
      }
    }
  }
  for (const key of draft.touchedPairs()) {
    const p = draft.pair(key);
    if (p.grievance < p.scar) p.grievance = p.scar;
  }
  return draft.state;
}
