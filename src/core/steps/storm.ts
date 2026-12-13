// Step 2: storms. See docs/designs/barn_spike.md, file 28.
import { randInt } from "../rng";
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, StepResult } from "../types";
import { colony, event } from "../write";

const RULE = "storm";
declareRules("storm", [RULE, "rain"]);

export function stormStep(snap: Snapshot): StepResult {
  let left = snap.state.stormDaysLeft;
  const events: GameEvent[] = [];
  if (left === 0 && snap.rand("weather", RULE, -1, -1, 0) < snap.num(RULE, "chance")) {
    left = randInt(1, snap.num(RULE, "maxDays"), snap.seed, "weather", snap.day, RULE, -1, -1, 1);
    events.push(event(snap.day, "storm", [], RULE, { days: left }));
  }
  const stormy = left > 0;
  if (stormy) left -= 1;
  // rain: every storm brings rain, and other days may too.
  const rainy = stormy || snap.rand("weather", "rain") < snap.num("rain", "chance");
  const writes = [colony("stormDaysLeft", left, RULE, "colony", "same")];
  if (stormy) writes.push(colony("stormDays", snap.state.stormDays + 1, RULE, "colony", "same"));
  if (rainy) writes.push(colony("rainDays", snap.state.rainDays + 1, "rain", "colony", "same"));
  return { writes, events, today: { stormy, rainy } };
}
