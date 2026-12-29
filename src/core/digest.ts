// The morning digest: significant events only, in priority order, at most 6 lines. See docs/designs/barn_spike.md, file 21.
import type { Content } from "./content";
import { pick } from "./rng";
import type { GameEvent, State } from "./types";
import { SIGNIFICANT } from "./types";

export const DIGEST_LINES = 6;

/** Fills {name}, {target} and {job}. Play-time templates get nothing else. */
export function fill(template: string, vars: { name?: string; target?: string; job?: string; what?: string }): string {
  return template.replace(/\{(name|target|job|what)\}/g, (_, k: "name" | "target" | "job" | "what") => vars[k] ?? "");
}

/** A Surly turn is told by what added the most strain that day: `digest.surly.rain`, `digest.surly.hunger`, and so on. */
export function digestKey(e: GameEvent): string {
  if (e.type !== "surly") return `digest.${e.type}`;
  const top = Object.entries(e.cause)
    .filter(([k]) => k !== "strain")
    .sort((a, b) => b[1] - a[1])[0];
  return top ? `digest.surly.${top[0].replace(" ", "-")}` : "digest.surly";
}

/** The events the digest shows today, by priority, at most DIGEST_LINES; k is each event's index in the day. */
export function shownEvents(dayEvents: readonly GameEvent[]): { e: GameEvent; k: number }[] {
  const rank = (e: GameEvent) => SIGNIFICANT.indexOf(e.type);
  return dayEvents
    .map((e, k) => ({ e, k }))
    .filter(({ e }) => e.significant)
    .sort((x, y) => rank(x.e) - rank(y.e) || x.k - y.k)
    .slice(0, DIGEST_LINES);
}

export function digest(dayEvents: readonly GameEvent[], state: Pick<State, "seed" | "colonists">, content: Content): string[] {
  return shownEvents(dayEvents).map(({ e, k }) => {
    const variants = content.text[digestKey(e)] ?? content.text[`digest.${e.type}`];
    if (!variants) throw new Error(`text.json: no digest template for ${e.type}`);
    const template = pick(variants, state.seed, "social", e.day, "digest", k);
    const name = e.actors[0] === undefined ? undefined : state.colonists[e.actors[0]]?.name;
    const target = e.actors[1] === undefined ? undefined : state.colonists[e.actors[1]]?.name;
    const job = e.job === undefined ? undefined : content.jobs.find((j) => j.id === e.job)?.name;
    const what = e.what === undefined ? undefined : content.text[`structure.${e.what}`]?.[0];
    return fill(template, { name, target, job, what });
  });
}
