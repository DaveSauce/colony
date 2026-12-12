// Step 10: jealousy toward rivals, and strain for couples kept apart. See docs/designs/barn_spike.md, file 36.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, StepResult, Write } from "../types";
import { pairKey } from "../types";
import { colonist, event, pair } from "../write";

declareRules("jealousy", ["couple-apart", "jealous-of-rival"]);

export function jealousyStep(snap: Snapshot): StepResult {
  if (snap.stage < 3) return { writes: [], events: [] };
  const writes: Write[] = [];
  const events: GameEvent[] = [];
  const r = (key: string) => snap.num("jealous-of-rival", key);
  for (const p of snap.ids()) {
    const q = snap.colonist(p).partner;
    if (q === null) continue;
    if (snap.working(p) && snap.working(q) && !snap.sameSite(p, q)) {
      writes.push(colonist(p, "strain", snap.num("couple-apart", "strain"), "couple-apart", "sum"));
    }
    for (const x of snap.ids()) {
      if (x === p || x === q) continue;
      // p can see it: q and x are close, or q has flirted with x; and p is at the same site as q or as x.
      const seen = snap.bond(q, x) >= r("seenBond") || snap.pair(q, x).flirted;
      if (snap.sameSite(q, x) && snap.attracted(q, x) && seen && (snap.sameSite(p, q) || snap.sameSite(p, x))) {
        const amt = r("rate") * snap.trait(p, "jealousy") * (r("temperBase") + snap.trait(p, "temper"));
        writes.push(pair(pairKey(p, x), "grievance", amt, "jealous-of-rival", "sum"));
        events.push(event(snap.day, "jealous", [p, x], "jealous-of-rival", { amount: amt }));
      }
    }
  }
  return { writes, events };
}
