// Step 3: each colonist's whereabouts for the day. See docs/designs/barn_spike.md, file 29.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, Id, SpotId, StepResult, Whereabouts, Write } from "../types";
import { colonist, event } from "../write";

declareRules("attendance", ["rest-day", "disabled-absent", "benched", "skip-work", "disobey", "leisure-spot"]);

const SHARED_SPOTS: readonly SpotId[] = ["beach", "woods"];

export function attendanceStep(snap: Snapshot): StepResult {
  const whereabouts: Record<Id, Whereabouts> = {};
  const resting: Id[] = [];
  const skipped: Id[] = [];
  const atLeisure: Id[] = [];
  const weekday = snap.day % 7;
  const writes: Write[] = [];
  const events: GameEvent[] = [];

  for (const i of snap.ids()) {
    const c = snap.colonist(i);
    if (c.restDays.includes(weekday)) {
      resting.push(i);
      atLeisure.push(i);
    } else if (c.level === "disabled") {
      whereabouts[i] = { kind: "disabled" };
    } else if (c.benchedOn === snap.day) {
      skipped.push(i);
      atLeisure.push(i);
    } else if (
      snap.stage >= 1 &&
      c.strain >= snap.num("skip-work", "base") + snap.num("skip-work", "dil") * c.traits.diligence &&
      snap.rand("social", "skip-work", i) < snap.num("skip-work", "chance")
    ) {
      skipped.push(i);
      atLeisure.push(i);
      events.push(event(snap.day, "skip", [i], "skip-work", { strain: c.strain }));
    } else {
      const site = snap.siteOf(i);
      if (site === null) throw new Error(`colonist ${i} is in no crew`);
      const job = snap.jobOf(site);
      const disobeyAt = snap.num("disobey", "base") + snap.num("disobey", "dil") * c.traits.diligence;
      if (snap.stage >= 1 && c.strain >= disobeyAt && snap.dislikes(i, job) && c.prefers !== null) {
        // Works their preferred job on their own, away from any crew, and has now shown a job complaint.
        whereabouts[i] = { kind: "alone", job: c.prefers };
        if (!c.complained) writes.push(colonist(i, "complained", true, "disobey"));
        events.push(event(snap.day, "disobey", [i], "disobey", { strain: c.strain, at: disobeyAt }, c.prefers));
      } else {
        whereabouts[i] = { kind: "site", site };
      }
    }
  }

  for (const [i, spot] of chooseSpots(snap, atLeisure)) whereabouts[i] = { kind: "spot", spot };

  const byId = (a: Id, b: Id) => a - b;
  return {
    writes,
    events,
    today: { whereabouts, resting: resting.sort(byId), skipped: skipped.sort(byId) },
  };
}

/**
 * leisure-spot: colonists at leisure choose a spot in a keyed random order. A shared spot is closed to i if anyone
 * already there holds a grudge of at least avoidAt with i, in either direction. Of the open spots, i joins the one
 * with the highest total bond from i; an empty spot scores 0 and ties go to the beach. With both closed, i stays in
 * their tent.
 */
export function chooseSpots(snap: Snapshot, atLeisure: readonly Id[]): Map<Id, SpotId> {
  const avoidAt = snap.num("leisure-spot", "avoidAt");
  const order = [...atLeisure]
    .map((i) => ({ i, r: snap.rand("social", "leisure-spot", i) }))
    .sort((x, y) => x.r - y.r || x.i - y.i)
    .map((x) => x.i);
  const at: Record<string, Id[]> = { beach: [], woods: [] };
  const result = new Map<Id, SpotId>();
  for (const i of order) {
    let best: SpotId | null = null;
    let bestScore = -Infinity;
    for (const spot of SHARED_SPOTS) {
      const there = at[spot] as Id[];
      if (there.some((o) => snap.g(o, i) >= avoidAt || snap.g(i, o) >= avoidAt)) continue;
      const score = there.reduce((sum, o) => sum + snap.bond(i, o), 0);
      if (score > bestScore) {
        best = spot;
        bestScore = score;
      }
    }
    if (best === null) {
      result.set(i, "tent");
    } else {
      (at[best] as Id[]).push(i);
      result.set(i, best);
    }
  }
  return result;
}
