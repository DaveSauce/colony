// Step 1: the player's orders from last evening take effect. See docs/designs/barn_spike.md, file 27.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { Id, SiteId, StepResult, Write } from "../types";
import { SITE_IDS, STRUCTURE_IDS } from "../types";
import { colonist, colony, crew, event } from "../write";

const RULE = "apply-orders";
declareRules("orders", [RULE, "build"]);

/** Throws if the orders are malformed. */
export function validateOrders(snap: Snapshot): void {
  const { crews, restDays, build } = snap.orders;
  if (build !== undefined) {
    if (!STRUCTURE_IDS.includes(build)) throw new Error(`orders: unknown structure ${build}`);
    if (snap.built(build)) throw new Error(`orders: the ${build} is already built`);
    const cost = snap.num("build", build);
    if (snap.state.wood < cost) throw new Error(`orders: the ${build} needs ${cost} wood, and there is ${snap.state.wood}`);
  }
  const n = snap.state.colonists.length;
  if (crews) {
    const seen = new Set<Id>();
    for (const site of Object.keys(crews)) {
      if (!SITE_IDS.includes(site as SiteId)) throw new Error(`orders: unknown site ${site}`);
    }
    for (const site of SITE_IDS) {
      const list = crews[site];
      if (!list) throw new Error(`orders: crews must list every site (missing ${site})`);
      for (const id of list) {
        if (!Number.isInteger(id) || id < 0 || id >= n) throw new Error(`orders: unknown colonist ${id}`);
        if (seen.has(id)) throw new Error(`orders: colonist ${id} is in more than one crew`);
        seen.add(id);
      }
    }
    if (seen.size !== n) throw new Error("orders: every colonist must be in exactly one crew");
  }
  if (restDays) {
    for (const [id, days] of Object.entries(restDays)) {
      const i = Number(id);
      if (!Number.isInteger(i) || i < 0 || i >= n) throw new Error(`orders: unknown colonist ${id}`);
      if (days.length > 7 || new Set(days).size !== days.length || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
        throw new Error(`orders: colonist ${id} needs 0 to 7 distinct weekdays from 0 to 6`);
      }
    }
  }
}

export function ordersStep(snap: Snapshot): StepResult {
  validateOrders(snap);
  const { crews, restDays, starvation, build } = snap.orders;
  const writes: Write[] = [];
  const events = [];
  // build: spend wood on a camp structure. It stands from today.
  if (build !== undefined) {
    const cost = snap.num("build", build);
    writes.push(colony("wood", -cost, "build", build, "sum"), { path: { structures: true }, value: build, rule: "build", subject: build, combine: "insert" });
    events.push({ ...event(snap.day, "built", [], "build", { wood: cost }), what: build });
  }
  if (crews) for (const site of SITE_IDS) writes.push(crew(site, [...(crews[site] ?? [])], RULE));
  if (restDays) {
    for (const [id, days] of Object.entries(restDays)) {
      writes.push(colonist(Number(id), "restDays", [...days].sort((a, b) => a - b), RULE));
    }
  }
  if (starvation) writes.push(colony("starvation", starvation, RULE, "colony", "same"));
  return { writes, events };
}
