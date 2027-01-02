// Step 12: strain gains and fades, and job complaints. See docs/designs/barn_spike.md, file 38.
import { range } from "../content";
import { contactGroups } from "../contact";
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, StepResult, Write } from "../types";
import { colonist, colony, event } from "../write";

declareRules("strain", ["strain-hunger", "strain-no-rest", "strain-disliked-job", "strain-liked-job", "strain-rain", "strain-crowding", "strain-night-grudge", "strain-grudge", "strain-fade", "job-complaint", "surly-turn"]);

export function strainStep(snap: Snapshot): StepResult {
  const need = snap.num("ration", "need");
  const [lo, hi] = range(snap.content, "ranges", "pressure");
  const writes: Write[] = [];
  const events: GameEvent[] = [];
  // Shelter-mates: who sleeps where tonight. Anyone in no shelter is at the fire, and gets wet if it rains.
  const shelterOf = new Map<number, readonly number[]>();
  for (const s of snap.state.shelters) for (const i of s) shelterOf.set(i, s);
  const wetTonight = (i: number) => snap.state.today.rainy && !shelterOf.has(i);
  // The colony tally counts rainy nights on which anyone slept at the fire.
  if (snap.stage >= 1 && snap.ids().some(wetTonight)) writes.push(colony("wetNights", snap.state.wetNights + 1, "strain-rain", "colony", "same"));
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
    // Today's gains by source, kept for the surly-turn event.
    const gains: Record<string, number> = {};
    const gain = (k: string, x: number) => {
      s += x;
      gains[k] = x;
    };
    if (got < need) gain("hunger", snap.num("strain-hunger", "amt") * (snap.num("strain-hunger", "gritBase") - grit));
    if (sinceRest > snap.num("strain-no-rest", "days")) {
      gain("no rest", snap.num("strain-no-rest", "amt") * (snap.num("strain-no-rest", "gritBase") - grit));
    }
    const job = snap.jobToday(i);
    const disliked = job !== null && snap.dislikes(i, job);
    if (disliked) gain("job", snap.num("strain-disliked-job", "amt") * (snap.num("strain-disliked-job", "dilBase") - dil));
    // strain-rain: a wet night at the fire. Each colonist keeps their own count.
    if (wetTonight(i)) {
      gain("rain", snap.num("strain-rain", "amt"));
      writes.push(colonist(i, "wetNights", c.wetNights + 1, "strain-rain"));
    }
    // strain-crowding: a shelter over its room. Everyone listed takes up room, disabled colonists too.
    const crowd = (shelterOf.get(i)?.length ?? 0) - snap.num("strain-crowding", "room");
    if (crowd > 0 && snap.num("strain-crowding", "amt") > 0) gain("crowding", snap.num("strain-crowding", "amt") * crowd);
    // strain-liked-job: doing the job they prefer is restful in itself.
    if (job !== null && c.prefers === job) s -= snap.num("strain-liked-job", "amt");
    const threshold = snap.num("strain-grudge", "threshold");
    const grudges = snap.ids().filter((o) => o !== i && snap.sameSite(i, o) && snap.g(i, o) >= threshold).length;
    // Meals: each resented person at the table adds a share of a shift's grudge strain (the contact factor).
    let mealGrudge = 0;
    for (const { setting, factor, group, intensity } of contactGroups(snap, i)) {
      if (setting === "night") continue;
      const resented = group.filter((o) => o !== i && snap.g(i, o) >= threshold).length;
      mealGrudge += snap.num("strain-grudge", "amt") * factor * snap.num(intensity, "strainGrudge") * resented;
    }
    // One call: gain() sets the event's value rather than adding to it. Work first, so meals at 0 change nothing.
    const grudgeStrain = (grudges > 0 ? snap.num("strain-grudge", "amt") * grudges : 0) + mealGrudge;
    if (grudgeStrain > 0) gain("grudge", grudgeStrain);
    // strain-night-grudge: a flat amount a night for each disliked person sleeping in the same place, whatever its
    // size. Nights have their own, lower line: even mild dislike wears on you when you can't get away. The shelter
    // decides whether a colonist can. Its own cause, so the digest can tell the player.
    const nightLine = snap.num("strain-night-grudge", "threshold");
    let nightGrudge = 0;
    for (const group of snap.state.today.meetings.night) {
      if (group.includes(i)) nightGrudge += snap.num("strain-night-grudge", "amt") * group.filter((o) => o !== i && snap.g(i, o) >= nightLine).length;
    }
    if (nightGrudge > 0) gain("night grudge", nightGrudge);
    if (got >= need) s -= snap.num("strain-fade", "fed");
    // A lazy colonist gains a lot from a day off; one who loves to work gains almost nothing.
    if (rest) s -= snap.num("strain-fade", "rest") * (1 - dil);
    s = Math.min(hi, Math.max(lo, s));

    writes.push(colonist(i, "daysSinceRest", sinceRest, "strain-fade"));
    if (s !== c.strain) writes.push(colonist(i, "strain", s - c.strain, "strain-fade", "sum"));
    const surly = s >= snap.num("surly", "base") + snap.num("surly", "grit") * grit;
    // surly-turn: the day a colonist tips into Surly, with what added strain that day.
    if (surly && !snap.isSurly(i)) events.push(event(snap.day, "surly", [i], "surly-turn", { ...gains, strain: s }, disliked ? job : undefined));
    if (surly && disliked && !c.complained && job !== null) {
      writes.push(colonist(i, "complained", true, "job-complaint"));
      events.push(event(snap.day, "complaint", [i], "job-complaint", { strain: s }, job));
    }
  }
  return { writes, events };
}
