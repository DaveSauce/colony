// Small constructors for writes and events, used by the step functions.
import type { Colonist, Combine, EventType, GameEvent, Id, JobId, Pair, PairKey, SiteId, Write } from "./types";
import { SIGNIFICANT } from "./types";

export const colony = (
  key: "food" | "wood" | "stormDaysLeft" | "stormDays" | "rainDays" | "wetNights" | "starvation" | "ended",
  value: unknown,
  rule: string,
  subject: string,
  combine: Combine,
): Write => ({ path: { colony: key }, value, rule, subject, combine });

export const colonist = <K extends keyof Colonist>(
  id: Id,
  key: K,
  value: Colonist[K],
  rule: string,
  combine: Combine = "same",
): Write => ({ path: { colonist: id, key }, value, rule, subject: String(id), combine });

export const pair = <K extends keyof Pair>(
  key: PairKey,
  field: K,
  value: Pair[K],
  rule: string,
  combine: Combine,
): Write => ({ path: { pair: key, key: field }, value, rule, subject: key, combine });

export const crew = (site: SiteId, value: Id[], rule: string): Write => ({
  path: { crews: site },
  value,
  rule,
  subject: site,
  combine: "same",
});

export function event(
  day: number,
  type: EventType,
  actors: Id[],
  rule: string,
  cause: Record<string, number> = {},
  job?: JobId,
): GameEvent {
  const e: GameEvent = { day, type, actors, rule, cause, significant: SIGNIFICANT.includes(type) };
  if (job !== undefined) e.job = job;
  return e;
}
