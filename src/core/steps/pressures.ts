// Step 6: grievance and bond gain and fade, for every ordered pair. See docs/designs/barn_spike.md, file 32.
import { range } from "../content";
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import { contacts } from "../contact";
import type { Gain, GainKey, Id, SpotId, StepResult, Write } from "../types";
import { emptyGains, GAIN_KEYS, pairKey } from "../types";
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
  "meal-contact",
  "night-contact",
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

  // Each pair's gains by source, summed in pair-key order at the end so the tally doesn't depend on processing order.
  const pairGains: [string, Partial<Record<GainKey, Gain>>][] = [];

  for (const [a, b] of snap.orderedPairs()) {
    const key = pairKey(a, b);
    const same = snap.sameSite(a, b);
    const raw: Partial<Record<GainKey, Gain>> = {};
    const add = (k: GainKey, grudge: number, friendship: number) => {
      const r = (raw[k] ??= { grudge: 0, friendship: 0 });
      r.grudge += grudge;
      r.friendship += friendship;
    };
    // Local chain: the gains are summed, scaled, then faded, before one write. Work terms come first and meal terms
    // are added after, so with meal-contact at 0 every sum is exactly what it was before meals.
    let gain = 0;
    if ((t.rations[a] ?? 0) < need && (t.rations[b] ?? 0) >= need) {
      const x = n("grievance-hungry", "amt") * (1 + snap.trait(b, "greed"));
      gain += x;
      add("other", x, 0);
    }
    const bSite = snap.siteOf(b);
    const aw = t.whereabouts[a];
    if (t.skipped.includes(b) && aw?.kind === "site" && aw.site === bSite) {
      gain += n("grievance-cover", "amt");
      add("other", n("grievance-cover", "amt"), 0);
    }
    if (same) {
      if (snap.rand("social", "friction", a, b) < n("friction", "chance")) {
        gain += n("friction", "amt");
        add("work", n("friction", "amt"), 0);
      }
      if (snap.isSurly(b)) {
        gain += n("surly-crewmate", "amt");
        add("work", n("surly-crewmate", "amt"), 0);
      }
    }
    // Meals and the night: the same rules, scaled by the contact factor. Each setting rolls its own friction draw.
    const meals = contacts(snap, a, b);
    for (const { setting, factor, intensity } of meals) {
      let x = 0;
      if (snap.rand("social", `friction-${setting}`, a, b) < n("friction", "chance")) x += n("friction", "amt") * factor * n(intensity, "friction");
      if (snap.isSurly(b)) x += n("surly-crewmate", "amt") * factor * n(intensity, "surly");
      gain += x;
      add(setting, x, 0);
    }
    const bond = snap.bond(a, b);
    const scale = (n("grievance-scale", "temperBase") + snap.trait(a, "temper")) * (1 - Math.min(bond, n("grievance-scale", "bondCap")) / n("grievance-scale", "bondDiv"));
    gain *= scale;
    for (const r of Object.values(raw)) r.grudge *= scale;
    const fade = n("grievance-fade", "base") + n("grievance-fade", "forgive") * snap.trait(a, "forgiveness");
    const g = snap.g(a, b);
    const newG = Math.min(hi, Math.max(snap.scar(a, b), g + gain - fade, lo));
    if (newG !== g) writes.push(pair(key, "grievance", newG - g, "grievance-fade", "sum"));

    // Bond is asymmetric: each colonist's warmth drives their own bond.
    let newB = bond;
    const crewBond = n("bond-crew", "amt") * (n("bond-crew", "warmthBase") + snap.trait(a, "warmth"));
    if (same) {
      newB += crewBond;
      add("work", 0, crewBond);
      if (snap.jobToday(a) === "fish" && goodCatch) {
        newB += n("bond-good-catch", "amt");
        add("work", 0, n("bond-good-catch", "amt"));
      }
    } else if (sharedSpot(snap, a) !== null && sharedSpot(snap, a) === sharedSpot(snap, b)) {
      newB += n("bond-shared-rest", "amt");
      add("rest", 0, n("bond-shared-rest", "amt"));
    } else {
      newB = Math.max(lo, newB - n("bond-fade", "amt"));
    }
    // Meal company: after the branch above (so a fade and its floor come first), before the cap. Meals slow a
    // friendship's fade but don't stop it.
    for (const { setting, factor, intensity } of meals) {
      const x = crewBond * factor * n(intensity, "bond");
      newB += x;
      add(setting, 0, x);
    }
    newB = Math.min(hi, newB);
    if (newB !== bond) writes.push(pair(key, "bond", newB - bond, "bond-crew", "sum"));
    pairGains.push([key, raw]);
  }

  const gains = emptyGains();
  pairGains.sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
  for (const [, raw] of pairGains) {
    for (const k of GAIN_KEYS) {
      const r = raw[k];
      if (!r) continue;
      gains[k].grudge += r.grudge;
      gains[k].friendship += r.friendship;
    }
  }
  return { writes, events: [], today: { gains } };
}
