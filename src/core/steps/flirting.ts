// Step 8: flirts, then acceptance or rejection, then harassment, then new couples and affairs.
// See docs/designs/barn_spike.md, file 34.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, Id, StepResult, Write } from "../types";
import { pairKey, unorderedKey } from "../types";
import { colonist, event, pair } from "../write";

declareRules("flirting", ["flirt", "flirt-accepted", "flirt-rejected", "harassment", "couple-form", "affair"]);

/** Both at the same site, or at the same shared leisure spot. */
export function near(snap: Snapshot, a: Id, b: Id): boolean {
  if (snap.sameSite(a, b)) return true;
  const wa = snap.state.today.whereabouts[a];
  const wb = snap.state.today.whereabouts[b];
  return wa?.kind === "spot" && wb?.kind === "spot" && wa.spot !== "tent" && wa.spot === wb.spot;
}

export function flirtingStep(snap: Snapshot): StepResult {
  if (snap.stage < 3) return { writes: [], events: [] };
  const n = (rule: string, key: string) => snap.num(rule, key);
  const writes: Write[] = [];
  const events: GameEvent[] = [];
  const couples: { a: Id; b: Id; bond: number }[] = [];
  const affairs = new Set(snap.state.affairs);
  const partner = (i: Id) => snap.colonist(i).partner;

  for (const [a, b] of snap.orderedPairs()) {
    // Local chain: flirt roll → accepted or rejected → rejection count → harassment → couple candidate or affair.
    if (!near(snap, a, b) || !snap.attracted(a, b) || snap.bond(a, b) < n("flirt", "bondMin") || partner(a) === b) continue;
    let p = n("flirt", "chance");
    if (partner(a) !== null) p *= snap.trait(a, "infidelity");
    if (partner(b) !== null) p *= 1 - snap.trait(a, "morality");
    if (snap.rand("social", "flirt", a, b) >= p) continue;
    const ab = pairKey(a, b);
    const ba = pairKey(b, a);

    if (snap.attracted(b, a)) {
      const plus = n("flirt-accepted", "bond");
      writes.push(
        pair(ab, "bond", plus, "flirt-accepted", "sum"),
        pair(ba, "bond", plus, "flirt-accepted", "sum"),
        pair(ab, "flirted", true, "flirt-accepted", "same"),
        pair(ba, "flirted", true, "flirt-accepted", "same"),
      );
      events.push(event(snap.day, "flirt_ok", [a, b], "flirt-accepted", { p }));
      const mutual = Math.min(snap.bond(a, b) + plus, snap.bond(b, a) + plus);
      const key = unorderedKey(a, b);
      if (mutual < n("couple-form", "bond") || affairs.has(key)) continue;
      if (partner(a) === null && partner(b) === null) {
        couples.push({ a: Math.min(a, b), b: Math.max(a, b), bond: mutual });
      } else if (partner(a) !== b) {
        const partnered = [a, b].filter((x) => partner(x) !== null);
        const infid = Math.max(...partnered.map((x) => snap.trait(x, "infidelity")));
        const moral = Math.min(snap.trait(a, "morality"), snap.trait(b, "morality"));
        if (snap.rand("social", "affair", a, b, 0) < infid && snap.rand("social", "affair", a, b, 1) > moral) {
          writes.push({ path: { affairs: true }, value: key, rule: "affair", subject: key, combine: "insert" });
          events.push(event(snap.day, "affair", [Math.min(a, b), Math.max(a, b)], "affair", { infidelity: infid, morality: moral }));
        }
      }
    } else {
      const rejections = snap.pair(a, b).rejections + 1;
      writes.push(
        pair(ba, "grievance", n("flirt-rejected", "toFlirter"), "flirt-rejected", "sum"),
        pair(ab, "grievance", n("flirt-rejected", "toTarget"), "flirt-rejected", "sum"),
        pair(ab, "rejections", 1, "flirt-rejected", "sum"),
        pair(ab, "flirted", true, "flirt-rejected", "same"),
      );
      events.push(event(snap.day, "rejected", [a, b], "flirt-rejected", { rejections }));
      if (rejections >= n("harassment", "rejections") && snap.trait(a, "morality") < n("harassment", "moralBelow")) {
        writes.push(pair(ba, "grievance", n("harassment", "amt"), "harassment", "sum"));
        const pb = partner(b);
        if (pb !== null) writes.push({ ...pair(pairKey(pb, a), "grievance", n("harassment", "partnerAmt"), "harassment", "sum"), subject: ab });
        events.push(event(snap.day, "harass", [a, b], "harassment", { rejections, morality: snap.trait(a, "morality") }));
      }
    }
  }

  // couple-form: candidates that share a colonist go to the higher mutual bond; ties to the lower pair of IDs.
  const seen = new Set<string>();
  const taken = new Set<Id>();
  couples.sort((x, y) => y.bond - x.bond || x.a - y.a || x.b - y.b);
  for (const c of couples) {
    const key = `${c.a}|${c.b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (taken.has(c.a) || taken.has(c.b)) continue;
    taken.add(c.a);
    taken.add(c.b);
    writes.push(colonist(c.a, "partner", c.b, "couple-form"), colonist(c.b, "partner", c.a, "couple-form"));
    events.push(event(snap.day, "couple", [c.a, c.b], "couple-form", { bond: c.bond }));
  }
  return { writes, events };
}
