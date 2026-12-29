// The player projection: only what the player may see. See docs/designs/barn_spike.md, file 22.
import type { Content } from "./content";
import { num } from "./content";
import { digest, fill, shownEvents } from "./digest";
import { pick } from "./rng";
import type { Ended, GameEvent, Id, JobId, Meals, SiteId, SpotId, Starvation, State, StructureId, Weekday } from "./types";
import { SITE_IDS, STRUCTURE_IDS } from "./types";

export type Condition = "fine" | "hungry" | "weak" | "disabled";
/** Yesterday's meal: "short" is less than a full ration, "none" is no food at all. */
export type Meal = "full" | "short" | "none";

export interface PlayerView {
  day: number;
  food: number;
  wood: number;
  /** Wood needed to finish the barn and win. */
  woodGoal: number;
  storm: boolean;
  /** It rained (every storm brings rain). */
  rain: boolean;
  /** Yesterday's fish and food: caught, eaten (fresh, then from stores), dried and spoiled. */
  meals: Meals;
  /** Food the whole colony needs in a day for full rations. */
  foodNeed: number;
  /** Camp structures: what each costs in wood and whether it stands. */
  structures: { id: StructureId; cost: number; built: boolean }[];
  /** Who sleeps in each built shelter, and who is at the fire (wet when it rains). */
  shelters: { members: Id[] }[];
  fire: Id[];
  /** What the next shelter costs: later shelters have their own price. */
  nextShelterCost: number;
  /** Pairs named by today's shown fight and refusal lines, lower id first: clues the player can act on. */
  named: [Id, Id][];
  starvation: Starvation;
  sites: { id: SiteId; name: string; job: JobId; crew: { id: Id; name: string }[]; present: { id: Id; name: string }[]; debuffPct: number; /** What the crew there brought in yesterday; null if no one worked there. */ collected: number | null }[];
  aroundCamp: { id: Id; name: string; spot: SpotId }[];
  alone: { id: Id; name: string; job: JobId }[];
  colonists: { id: Id; name: string; quote: string; restDays: Weekday[]; condition: Condition; meal: Meal; /** Surly now. The mood word says so too, except for a "Fond" mood, which has no Surly word. */ surly: boolean; /** Gave a crew-mate the cold shoulder yesterday. */ coldShoulder: boolean; moodWord: string; moodLine: string }[];
  digest: string[];
  ended: Ended;
}

/** Fight and refusal pairs among the events the digest shows, lower id first, without repeats. */
export function namedPairs(dayEvents: readonly GameEvent[]): [Id, Id][] {
  const seen = new Map<string, [Id, Id]>();
  for (const { e } of shownEvents(dayEvents)) {
    if ((e.type !== "fight" && e.type !== "refuse") || e.actors.length < 2) continue;
    const [a, b] = [e.actors[0] as Id, e.actors[1] as Id].sort((x, y) => x - y) as [Id, Id];
    seen.set(`${a}|${b}`, [a, b]);
  }
  return [...seen.values()].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
}

export function playerView(state: State, dayEvents: readonly GameEvent[], content: Content): PlayerView {
  const nameOf = (i: Id) => state.colonists[i]?.name ?? `#${i}`;
  const t = state.today;
  const need = typeof content.tuning.ration?.need === "number" ? content.tuning.ration.need : 3;
  const cold = new Set(dayEvents.filter((e) => e.type === "cold").map((e) => e.actors[0]));
  return {
    day: state.day,
    food: state.food,
    wood: state.wood,
    woodGoal: num(content, "end-check", "barnWood"),
    storm: t.stormy,
    rain: t.rainy,
    meals: { ...t.meals },
    foodNeed: need * state.colonists.length,
    // The shelter counts as built once one stands, so the plan panel (one shelter) is unchanged until stage 3B.
    structures: STRUCTURE_IDS.map((id) => ({
      id,
      cost: num(content, "build", id),
      built: id === "shelter" ? state.shelters.length > 0 : state.structures.includes(id),
    })),
    shelters: state.shelters.map((s) => ({ members: [...s] })),
    fire: state.colonists.map((c) => c.id).filter((i) => !state.shelters.some((s) => s.includes(i))),
    nextShelterCost: num(content, "build", state.shelters.length > 0 ? "shelterAfter" : "shelter"),
    named: namedPairs(dayEvents),
    starvation: state.starvation,
    sites: SITE_IDS.map((id) => {
      const site = content.sites.find((s) => s.id === id);
      const crew = state.crews[id];
      const worked = state.colonists.flatMap((c) => {
        const w = t.whereabouts[c.id];
        return w?.kind === "site" && w.site === id && t.output[c.id] !== undefined ? [c.id] : [];
      });
      return {
        id,
        name: site?.name ?? id,
        job: site?.job ?? "fish",
        crew: crew.map((i) => ({ id: i, name: nameOf(i) })),
        present: crew
          .filter((i) => {
            const w = t.whereabouts[i];
            return w?.kind === "site" && w.site === id;
          })
          .map((i) => ({ id: i, name: nameOf(i) })),
        debuffPct: t.debuff[id],
        collected: worked.length ? worked.reduce((sum, i) => sum + (t.output[i] ?? 0), 0) : null,
      };
    }),
    aroundCamp: state.colonists.flatMap((c) => {
      const w = t.whereabouts[c.id];
      return w?.kind === "spot" ? [{ id: c.id, name: c.name, spot: w.spot }] : [];
    }),
    alone: state.colonists.flatMap((c) => {
      const w = t.whereabouts[c.id];
      return w?.kind === "alone" ? [{ id: c.id, name: c.name, job: w.job }] : [];
    }),
    colonists: state.colonists.map((c) => {
      const ration = t.rations[c.id];
      const condition: Condition =
        c.level === "disabled" ? "disabled" : c.level === "half" ? "weak" : ration !== undefined && ration < need ? "hungry" : "fine";
      const quotes = content.text[`quote.${c.quoteKey}`] ?? [""];
      const moodVariants = content.text[c.mood.templateKey] ?? [""];
      return {
        id: c.id,
        name: c.name,
        quote: pick(quotes, state.seed, "cast", 0, "quote", c.id),
        restDays: [...c.restDays],
        condition,
        surly: c.strain >= num(content, "surly", "base") + num(content, "surly", "grit") * c.traits.grit,
        coldShoulder: cold.has(c.id),
        meal: ration === undefined || ration >= need ? "full" : ration === 0 ? "none" : "short",
        moodWord: c.mood.word,
        moodLine: fill(moodVariants[c.mood.variant % moodVariants.length] ?? "", {
          name: c.name,
          target: c.mood.targetId === null ? undefined : nameOf(c.mood.targetId),
          job: c.mood.job === null ? undefined : content.jobs.find((j) => j.id === c.mood.job)?.name,
        }),
      };
    }),
    digest: digest(dayEvents, state, content),
    ended: state.ended,
  };
}
