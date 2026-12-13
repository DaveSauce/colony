// The end-of-run projection: everything the player could not see. See docs/designs/barn_spike.md, file 23.
// This is the only player-facing code allowed to read hidden fields.
import type { Content } from "./content";
import { score, type Score } from "./score";
import type { Ended, EventType, GameEvent, Id, State, TraitId } from "./types";
import { TRAIT_IDS } from "./types";

export interface RevealView {
  ended: Exclude<Ended, null>;
  day: number;
  score: Score;
  /** Storm days (no fishing), rainy days, and wet nights spent without a shelter. */
  weather: { stormDays: number; rainDays: number; wetNights: number };
  traits: { id: TraitId; label: string; hint: string }[];
  colonists: {
    id: Id;
    name: string;
    traits: Record<TraitId, number>;
    prefers: string;
    type: number;
    likesType: number;
    /** One line about the trait furthest from the middle. */
    standout: string;
  }[];
  timeline: { day: number; type: EventType; line: string }[];
}

/** Event types shown in the timeline. */
export const TIMELINE_TYPES: readonly EventType[] = [
  "barn",
  "perished",
  "timeout",
  "disabled",
  "recovered",
  "built",
  "fight",
  "refuse",
  "argue",
  "cold",
  "skip",
  "disobey",
  "complaint",
  "surly",
  "jealous",
  "rejected",
  "harass",
  "couple",
  "affair",
  "discovered",
  "breakup",
];

/** Repeating types: only the first for each set of actors is shown. */
const FIRST_ONLY: ReadonlySet<EventType> = new Set(["refuse", "argue", "cold", "skip", "disobey", "jealous", "rejected"]);

const fmt = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(2));

/** Renders a `cause` record as "label value" pairs. */
export function renderCause(cause: Record<string, number>): string {
  return Object.entries(cause)
    .map(([k, v]) => `${k} ${fmt(v)}`)
    .join(", ");
}

function fillReveal(template: string, vars: Record<string, string | undefined>): string {
  return template.replace(/\{(name|target|job|cause|trait|day|what)\}/g, (_, k: string) => vars[k] ?? "").replace(/ \(\)/g, "");
}

export function revealView(state: State, allEvents: readonly GameEvent[], content: Content): RevealView {
  if (state.ended === null) throw new Error("revealView: the run has not ended");
  const nameOf = (i: Id | undefined) => (i === undefined ? undefined : (state.colonists[i]?.name ?? `#${i}`));
  const text = (key: string) => {
    const t = content.text[key]?.[0];
    if (t === undefined) throw new Error(`text.json: no template ${key}`);
    return t;
  };
  const traitInfo = TRAIT_IDS.map((id) => {
    const t = content.traits.find((x) => x.id === id);
    return { id, label: t?.label ?? id, hint: t?.hint ?? "" };
  });

  const seen = new Set<string>();
  const timeline = allEvents.flatMap((e) => {
    if (!TIMELINE_TYPES.includes(e.type)) return [];
    if (FIRST_ONLY.has(e.type)) {
      const key = `${e.type}:${e.actors.join(",")}`;
      if (seen.has(key)) return [];
      seen.add(key);
    }
    const line = fillReveal(text(`reveal.${e.type}`), {
      // Day 1 is the first day played, as in the UI.
      day: String(e.day + 1),
      name: nameOf(e.actors[0]),
      target: nameOf(e.actors.length > 2 ? e.actors[2] : e.actors[1]),
      job: e.job === undefined ? undefined : content.jobs.find((j) => j.id === e.job)?.name,
      cause: renderCause(e.cause),
      what: e.what === undefined ? undefined : content.text[`structure.${e.what}`]?.[0],
    });
    return [{ day: e.day, type: e.type, line }];
  });

  return {
    ended: state.ended,
    day: state.day,
    score: score(state, content),
    weather: { stormDays: state.stormDays, rainDays: state.rainDays, wetNights: state.wetNights },
    traits: traitInfo,
    colonists: state.colonists.map((c) => {
      const top = [...TRAIT_IDS].sort((a, b) => Math.abs(c.traits[b] - 0.5) - Math.abs(c.traits[a] - 0.5) || 0)[0] as TraitId;
      const label = traitInfo.find((t) => t.id === top)?.label ?? top;
      const high = c.traits[top] >= 0.5;
      return {
        id: c.id,
        name: c.name,
        traits: { ...c.traits },
        prefers: c.prefers === null ? "none" : (content.jobs.find((j) => j.id === c.prefers)?.name ?? c.prefers),
        type: c.type,
        likesType: c.likesType,
        standout: high
          ? fillReveal(text(`reveal.trait.${top}`), { name: c.name, trait: `${label} ${fmt(c.traits[top])}` })
          : `${c.name} had very little ${label.toLowerCase()} (${fmt(c.traits[top])}).`,
      };
    }),
    timeline,
  };
}
