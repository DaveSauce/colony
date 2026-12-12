// Story labels for triangle runs, ported from label() in spike_stage3.py. See docs/designs/barn_spike.md, file 51.
import type { GameEvent, Id } from "../core/types";

export const BUCKETS = [
  "content",
  "everyday friction",
  "jealousy, acting out",
  "affair",
  "harassment",
  "rejected flirt, then fight/breakup",
  "other",
] as const;
export type Bucket = (typeof BUCKETS)[number];

export interface Roles {
  sally: Id;
  hector: Id;
  rachel: Id;
}
export const TRIANGLE_ROLES: Roles = { sally: 0, hector: 1, rachel: 2 };

type Incident = [kind: string, a: Id, b: Id];

/** The (kind, a, b) incidents Python's labeler saw. Other event types (favours, skips, complaints…) are ignored. */
export function incidents(events: readonly GameEvent[]): Incident[] {
  const out: Incident[] = [];
  for (const e of events) {
    const [a, b, c] = e.actors;
    if (a === undefined || b === undefined) continue;
    switch (e.type) {
      case "cold":
      case "flirt_ok":
      case "rejected":
      case "harass":
      case "couple":
      case "affair":
      case "breakup":
      case "jealous":
        out.push([e.type, a, b]);
        break;
      case "argue":
      case "fight":
        out.push([e.type, a, b], [e.type, b, a]);
        break;
      case "discovered":
        out.push([e.type, a, b]);
        if (c !== undefined) out.push([e.type, a, c]);
        break;
    }
  }
  return out;
}

export function label(events: readonly GameEvent[], roles: Roles = TRIANGLE_ROLES): Bucket {
  const { sally, hector, rachel } = roles;
  const tri = new Set([sally, hector, rachel]);
  const pe = incidents(events);
  const has = (kind: string, a?: Id, b?: Id) => pe.some(([k, x, y]) => k === kind && (a === undefined || x === a) && (b === undefined || y === b));
  const hr = (kind: string) => has(kind, hector, rachel) || has(kind, rachel, hector);
  const sallyRachelClash = pe.some(
    ([k, x, y]) => ["cold", "argue", "fight"].includes(k) && ((x === sally && y === rachel) || (x === rachel && y === sally)),
  );
  if (hr("affair")) return "affair";
  if (hr("harass")) return "harassment";
  if (hr("rejected") && (pe.some(([k, x, y]) => k === "fight" && tri.has(x) && tri.has(y)) || has("breakup"))) {
    return "rejected flirt, then fight/breakup";
  }
  if (has("jealous", sally, rachel) && sallyRachelClash) return "jealousy, acting out";
  const among = pe.filter(([k, x, y]) => tri.has(x) && tri.has(y) && k !== "couple").map(([k]) => k);
  if (among.length === 0) return "content";
  if (among.every((k) => k === "cold" || k === "argue" || k === "fight")) return "everyday friction";
  return "other";
}
