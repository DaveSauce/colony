// Step 3: each colonist's whereabouts for the day. See docs/designs/barn_spike.md, file 29.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, Id, SettingId, SpotId, StepResult, Whereabouts, Write } from "../types";
import { colonist, event } from "../write";

declareRules("attendance", ["rest-day", "disabled-absent", "benched", "refuse", "skip-work", "disobey", "leisure-spot"]);

const SHARED_SPOTS: readonly SpotId[] = ["beach", "woods"];

/**
 * refuse: the lowest-ID crew-mate this colonist will not work beside today (heat at or above refuse.at), if any.
 * Crew-mates on a rest day or disabled don't count, since they won't be there.
 */
function refusesWith(snap: Snapshot, i: Id): Id | undefined {
  const site = snap.siteOf(i);
  if (site === null) return undefined;
  const weekday = snap.day % 7;
  const at = snap.num("refuse", "at");
  return snap.state.crews[site]
    .filter((o) => o !== i && !snap.colonist(o).restDays.includes(weekday) && snap.colonist(o).level !== "disabled")
    .filter((o) => snap.heat(i, o) >= at)
    .sort((a, b) => a - b)[0];
}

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
    } else if (c.benchedOn !== null && snap.day >= c.benchedOn && snap.day < c.benchedOn + snap.num("fight", "benchDays")) {
      skipped.push(i);
      atLeisure.push(i);
    } else if (snap.stage >= 2 && refusesWith(snap, i) !== undefined) {
      skipped.push(i);
      atLeisure.push(i);
      const o = refusesWith(snap, i)!;
      events.push(event(snap.day, "refuse", [i, o], "refuse", { heat: snap.heat(i, o), at: snap.num("refuse", "at") }));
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
    today: { whereabouts, resting: resting.sort(byId), skipped: skipped.sort(byId), meetings: meetings(snap, whereabouts) },
  };
}

/**
 * Who was together today, for docs/designs/movement.md. Pure and draw-free. From stage 2 the pressures and strain
 * steps read the meal and night groups (src/core/contact.ts), so a change here can change a run. Work groups are
 * crews present at the same site; working alone meets nobody. Everyone not disabled eats breakfast and dinner
 * together. At night each shelter is a group, and so is everyone at the fire. Rest groups are the shared leisure
 * spots; the tent is private, as in sharedSpot. Groups of one are dropped.
 */
export function meetings(snap: Snapshot, whereabouts: Readonly<Record<Id, Whereabouts>>): Record<SettingId, Id[][]> {
  const byPlace = new Map<string, Id[]>();
  for (const i of snap.ids()) {
    const w = whereabouts[i];
    const place = w?.kind === "site" ? `work:${w.site}` : w?.kind === "spot" && SHARED_SPOTS.includes(w.spot) ? `rest:${w.spot}` : null;
    if (place !== null) byPlace.set(place, [...(byPlace.get(place) ?? []), i]);
  }
  const groups = (prefix: string) =>
    [...byPlace.entries()]
      .filter(([place, ids]) => place.startsWith(prefix) && ids.length >= 2)
      .map(([, ids]) => [...ids].sort((a, b) => a - b))
      .sort((a, b) => (a[0] as Id) - (b[0] as Id));
  const awake = snap.ids().filter((i) => snap.colonist(i).level !== "disabled").sort((a, b) => a - b);
  const together = awake.length >= 2 ? [awake] : [];
  const awakeSet = new Set(awake);
  const inside = new Set(snap.state.shelters.flat());
  const night = [...snap.state.shelters, awake.filter((i) => !inside.has(i))]
    .map((g) => g.filter((i) => awakeSet.has(i)).sort((a, b) => a - b))
    .filter((g) => g.length >= 2)
    .sort((a, b) => (a[0] as Id) - (b[0] as Id));
  return { work: groups("work:"), breakfast: together, dinner: together.map((g) => [...g]), night, rest: groups("rest:") };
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
