// A read-only view of a step's input. See docs/designs/barn_spike.md, file 14.
import { num, type Content } from "./content";
import { rand, type Stream } from "./rng";
import type { GameEvent, Id, JobId, Orders, Pair, SiteId, State, TraitId, StructureId } from "./types";
import { pairKey } from "./types";

const NO_PAIR: Pair = { grievance: 0, bond: 0, scar: 0, rejections: 0, flirted: false };

export class Snapshot {
  constructor(
    readonly state: Readonly<State>,
    readonly content: Content,
    readonly seed: number,
    /** The order in which step functions iterate over colonists. Only tests change it. */
    readonly order: readonly Id[],
    readonly orders: Orders = {},
    /** Events from the earlier steps of today. */
    readonly dayEvents: readonly GameEvent[] = [],
    /** Which systems are on; see StepOptions.stage. */
    readonly stage: number = 3,
  ) {}

  get day(): number {
    return this.state.day;
  }

  /** Colonist IDs, in processing order. */
  ids(): readonly Id[] {
    return this.order;
  }

  /** Ordered pairs (a, b), a ≠ b, in processing order. */
  orderedPairs(): [Id, Id][] {
    const out: [Id, Id][] = [];
    for (const a of this.order) for (const b of this.order) if (a !== b) out.push([a, b]);
    return out;
  }

  /** Unordered pairs, lower ID first, in processing order. */
  unorderedPairs(): [Id, Id][] {
    const out: [Id, Id][] = [];
    for (const a of this.order) for (const b of this.order) if (a < b) out.push([a, b]);
    return out;
  }

  num(rule: string, key: string): number {
    return num(this.content, rule, key);
  }

  colonist(i: Id) {
    const c = this.state.colonists[i];
    if (!c) throw new Error(`no colonist ${i}`);
    return c;
  }

  trait(i: Id, t: TraitId): number {
    return this.colonist(i).traits[t];
  }

  isSurly(i: Id): boolean {
    return this.colonist(i).strain >= this.num("surly", "base") + this.num("surly", "grit") * this.trait(i, "grit");
  }

  dislikes(i: Id, job: JobId): boolean {
    const p = this.colonist(i).prefers;
    return p !== null && p !== job;
  }

  siteOf(i: Id): SiteId | null {
    for (const [site, crew] of Object.entries(this.state.crews) as [SiteId, Id[]][]) {
      if (crew.includes(i)) return site;
    }
    return null;
  }

  jobOf(site: SiteId): JobId {
    const s = this.content.sites.find((x) => x.id === site);
    if (!s) throw new Error(`unknown site ${site}`);
    return s.job;
  }

  /** Working at a site today. */
  present(i: Id): boolean {
    return this.state.today.whereabouts[i]?.kind === "site";
  }

  /** Working at a site or alone today. */
  working(i: Id): boolean {
    const w = this.state.today.whereabouts[i];
    return w?.kind === "site" || w?.kind === "alone";
  }

  /** The job colonist i did today, if they worked. */
  jobToday(i: Id): JobId | null {
    const w = this.state.today.whereabouts[i];
    if (w?.kind === "site") return this.jobOf(w.site);
    if (w?.kind === "alone") return w.job;
    return null;
  }

  /** Both present at the same site. */
  sameSite(a: Id, b: Id): boolean {
    const wa = this.state.today.whereabouts[a];
    const wb = this.state.today.whereabouts[b];
    return wa?.kind === "site" && wb?.kind === "site" && wa.site === wb.site;
  }

  /** The camp structure is built. */
  built(id: StructureId): boolean {
    return id === "shelter" ? this.state.shelters.length > 0 : this.state.structures.includes(id);
  }

  resting(i: Id): boolean {
    return this.state.today.resting.includes(i);
  }

  /** b's type is a's preferred type. */
  attracted(a: Id, b: Id): boolean {
    return this.colonist(b).type === this.colonist(a).likesType;
  }

  pair(a: Id, b: Id): Pair {
    return this.state.pairs[pairKey(a, b)] ?? NO_PAIR;
  }

  g(a: Id, b: Id): number {
    return this.pair(a, b).grievance;
  }

  bond(a: Id, b: Id): number {
    return this.pair(a, b).bond;
  }

  scar(a: Id, b: Id): number {
    return this.pair(a, b).scar;
  }

  /** Grievance plus quick temper plus Surly. Every term adds: higher heat means an incident comes sooner. */
  heat(a: Id, b: Id): number {
    return this.g(a, b) + this.num("heat", "temper") * this.trait(a, "temper") + (this.isSurly(a) ? this.num("heat", "surly") : 0);
  }

  rand(stream: Stream, ruleId: string, a = -1, b = -1, draw = 0): number {
    return rand(this.seed, stream, this.day, ruleId, a, b, draw);
  }
}
