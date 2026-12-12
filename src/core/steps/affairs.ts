// Step 9: affair discovery, then possibly a breakup. See docs/designs/barn_spike.md, file 35.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, Id, PairKey, StepResult, Write } from "../types";
import { pairKey } from "../types";
import { colonist, event, pair } from "../write";

declareRules("affairs", ["affair-discovery", "breakup"]);

export function affairsStep(snap: Snapshot): StepResult {
  if (snap.stage < 3) return { writes: [], events: [] };
  const n = (key: string) => snap.num("affair-discovery", key);
  const writes: Write[] = [];
  const events: GameEvent[] = [];
  for (const key of snap.state.affairs) {
    const [lo, hi] = key.split("|").map(Number) as [Id, Id];
    // Local chain: each member whose partner is not the other member may be found out; the first discovery ends it.
    for (const [x, y] of [
      [lo, hi],
      [hi, lo],
    ] as [Id, Id][]) {
      const p = snap.colonist(x).partner;
      if (p === null || p === y) continue;
      const chance = n("base") + (snap.sameSite(p, x) || snap.sameSite(p, y) ? n("sameSite") : 0);
      if (snap.rand("social", "affair-discovery", x, y) >= chance) continue;
      for (const z of [x, y]) {
        const pz = pairKey(p, z);
        writes.push(
          { ...pair(pz, "grievance", n("grievance"), "affair-discovery", "sum"), subject: key },
          pair(pz, "scar", n("scar"), "affair-discovery", "max"),
        );
      }
      writes.push({ path: { affairs: true }, value: key as PairKey, rule: "affair-discovery", subject: key, combine: "remove" });
      events.push(event(snap.day, "discovered", [p, x, y], "affair-discovery", { chance }));
      if (snap.rand("social", "breakup", p, x) > snap.trait(p, "forgiveness")) {
        writes.push(
          colonist(p, "partner", null, "breakup"),
          colonist(x, "partner", null, "breakup"),
          colonist(p, "lastBreakup", { day: snap.day, ex: x }, "breakup"),
          colonist(x, "lastBreakup", { day: snap.day, ex: p }, "breakup"),
        );
        events.push(event(snap.day, "breakup", [p, x], "breakup", { forgiveness: snap.trait(p, "forgiveness") }));
      }
      break;
    }
  }
  return { writes, events };
}
