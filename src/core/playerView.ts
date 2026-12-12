// The player projection: only what the player may see. See docs/designs/barn_spike.md, file 22.
import type { Content } from "./content";
import { digest, fill } from "./digest";
import { pick } from "./rng";
import type { Ended, GameEvent, Id, JobId, SiteId, SpotId, Starvation, State, Weekday } from "./types";
import { SITE_IDS } from "./types";

export type Condition = "fine" | "hungry" | "weak" | "disabled";

export interface PlayerView {
  day: number;
  food: number;
  wood: number;
  storm: boolean;
  starvation: Starvation;
  sites: { id: SiteId; name: string; job: JobId; crew: { id: Id; name: string }[]; present: { id: Id; name: string }[]; debuffPct: number }[];
  aroundCamp: { id: Id; name: string; spot: SpotId }[];
  alone: { id: Id; name: string; job: JobId }[];
  colonists: { id: Id; name: string; quote: string; restDays: Weekday[]; condition: Condition; moodWord: string; moodLine: string }[];
  digest: string[];
  ended: Ended;
}

export function playerView(state: State, dayEvents: readonly GameEvent[], content: Content): PlayerView {
  const nameOf = (i: Id) => state.colonists[i]?.name ?? `#${i}`;
  const t = state.today;
  const need = typeof content.tuning.ration?.need === "number" ? content.tuning.ration.need : 3;
  return {
    day: state.day,
    food: state.food,
    wood: state.wood,
    storm: t.stormy,
    starvation: state.starvation,
    sites: SITE_IDS.map((id) => {
      const site = content.sites.find((s) => s.id === id);
      const crew = state.crews[id];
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
