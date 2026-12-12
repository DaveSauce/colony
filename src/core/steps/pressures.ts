// Step 6: grievance and bond gain and fade, for every ordered pair. See docs/designs/barn_spike.md, file 32.
import { range } from "../content";
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { Id, SpotId, StepResult, Write } from "../types";
import { pairKey } from "../types";
import { pair } from "../write";

declareRules("pressures", [
  "grievance-hungry",
  "grievance-cover",
  "friction",
  "surly-crewmate",
  "grievance-scale",
  "grievance-fade",
  "bond-crew",
  "bond-good-catch",
  "bond-shared-rest",
  "bond-fade",
]);

function sharedSpot(snap: Snapshot, i: Id): SpotId | null {
  const w = snap.state.today.whereabouts[i];
  return w?.kind === "spot" && w.spot !== "tent" ? w.spot : null;
}

export function pressuresStep(snap: Snapshot): StepResult {
  if (snap.stage < 2) return { writes: [], events: [] };
  const n = (rule: string, key: string) => snap.num(rule, key);
  const [lo, hi] = range(snap.content, "ranges", "pressure");
  const need = n("ration", "need");
  const t = snap.state.today;
  const fishers = snap.ids().filter((i) => snap.jobToday(i) === "fish").length;
  const goodCatch = t.catch >= n("bond-good-catch", "perFisher") * fishers;
  const writes: Write[] = [];

  for (const [a, b] of snap.orderedPairs()) {
    const key = pairKey(a, b);
    const same = snap.sameSite(a, b);
    // Local chain: the gains are summed, scaled, then faded, before one write.
    let gain = 0;
    if ((t.rations[a] ?? 0) < need && (t.rations[b] ?? 0) >= need) gain += n("grievance-hungry", "amt") * (1 + snap.trait(b, "greed"));
    const bSite = snap.siteOf(b);
    const aw = t.whereabouts[a];
    if (t.skipped.includes(b) && aw?.kind === "site" && aw.site === bSite) gain += n("grievance-cover", "amt");
    if (same) {
      if (snap.rand("social", "friction", a, b) < n("friction", "chance")) gain += n("friction", "amt");
      if (snap.isSurly(b)) gain += n("surly-crewmate", "amt");
    }
    const bond = snap.bond(a, b);
    gain *= (n("grievance-scale", "temperBase") + snap.trait(a, "temper")) * (1 - Math.min(bond, n("grievance-scale", "bondCap")) / n("grievance-scale", "bondDiv"));
    const fade = n("grievance-fade", "base") + n("grievance-fade", "forgive") * snap.trait(a, "forgiveness");
    const g = snap.g(a, b);
    const newG = Math.min(hi, Math.max(snap.scar(a, b), g + gain - fade, lo));
    if (newG !== g) writes.push(pair(key, "grievance", newG - g, "grievance-fade", "sum"));

    // Bond is asymmetric: each colonist's warmth drives their own bond.
    let newB = bond;
    if (same) {
      newB += n("bond-crew", "amt") * (n("bond-crew", "warmthBase") + snap.trait(a, "warmth"));
      if (snap.jobToday(a) === "fish" && goodCatch) newB += n("bond-good-catch", "amt");
    } else if (sharedSpot(snap, a) !== null && sharedSpot(snap, a) === sharedSpot(snap, b)) {
      newB += n("bond-shared-rest", "amt");
    } else {
      newB = Math.max(lo, newB - n("bond-fade", "amt"));
    }
    newB = Math.min(hi, newB);
    if (newB !== bond) writes.push(pair(key, "bond", newB - bond, "bond-crew", "sum"));
  }
  return { writes, events: [] };
}
