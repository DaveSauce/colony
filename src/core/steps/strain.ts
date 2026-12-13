// Step 12: strain gains and fades, and job complaints. See docs/designs/barn_spike.md, file 38.
import { range } from "../content";
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, StepResult, Write } from "../types";
import { colonist, event } from "../write";

declareRules("strain", ["strain-hunger", "strain-no-rest", "strain-disliked-job", "strain-liked-job", "strain-rain", "strain-grudge", "strain-fade", "job-complaint"]);

export function strainStep(snap: Snapshot): StepResult {
  const need = snap.num("ration", "need");
  const [lo, hi] = range(snap.content, "ranges", "pressure");
  const writes: Write[] = [];
  const events: GameEvent[] = [];
  for (const i of snap.ids()) {
    const c = snap.colonist(i);
    // Local chain: daysSinceRest → gains and fades → the new strain → the job complaint.
    const rest = snap.resting(i);
    const sinceRest = rest ? 0 : c.daysSinceRest + 1;
    if (snap.stage < 1) {
      writes.push(colonist(i, "daysSinceRest", sinceRest, "strain-fade"));
      continue;
    }
    const got = snap.state.today.rations[i] ?? 0;
    const grit = c.traits.grit;
    const dil = c.traits.diligence;
    let s = c.strain;
    if (got < need) s += snap.num("strain-hunger", "amt") * (snap.num("strain-hunger", "gritBase") - grit);
    if (sinceRest > snap.num("strain-no-rest", "days")) {
      s += snap.num("strain-no-rest", "amt") * (snap.num("strain-no-rest", "gritBase") - grit);
    }
    const job = snap.jobToday(i);
    const disliked = job !== null && snap.dislikes(i, job);
    if (disliked) s += snap.num("strain-disliked-job", "amt") * (snap.num("strain-disliked-job", "dilBase") - dil);
    // strain-rain: a wet night in the open, unless the shelter is built.
    if (snap.state.today.rainy && !snap.built("shelter")) s += snap.num("strain-rain", "amt");
    // strain-liked-job: doing the job they prefer is restful in itself.
    if (job !== null && c.prefers === job) s -= snap.num("strain-liked-job", "amt");
    const threshold = snap.num("strain-grudge", "threshold");
    const grudges = snap.ids().filter((o) => o !== i && snap.sameSite(i, o) && snap.g(i, o) >= threshold).length;
    s += snap.num("strain-grudge", "amt") * grudges;
    if (got >= need) s -= snap.num("strain-fade", "fed");
    // A lazy colonist gains a lot from a day off; one who loves to work gains almost nothing.
    if (rest) s -= snap.num("strain-fade", "rest") * (1 - dil);
    s = Math.min(hi, Math.max(lo, s));

    writes.push(colonist(i, "daysSinceRest", sinceRest, "strain-fade"));
    if (s !== c.strain) writes.push(colonist(i, "strain", s - c.strain, "strain-fade", "sum"));
    const surly = s >= snap.num("surly", "base") + snap.num("surly", "grit") * grit;
    if (surly && disliked && !c.complained && job !== null) {
      writes.push(colonist(i, "complained", true, "job-complaint"));
      events.push(event(snap.day, "complaint", [i], "job-complaint", { strain: s }, job));
    }
  }
  return { writes, events };
}
