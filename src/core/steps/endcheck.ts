// Step 13: the end check. See docs/designs/barn_spike.md, file 39.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { StepResult } from "../types";
import { colony, event } from "../write";

const RULE = "end-check";
declareRules("endcheck", [RULE]);

export function endcheckStep(snap: Snapshot): StepResult {
  const s = snap.state;
  let ended: "perished" | "barn" | "timeout" | null = null;
  if (s.colonists.every((c) => c.level === "disabled")) ended = "perished";
  else if (s.wood >= snap.num(RULE, "barnWood")) ended = "barn";
  else if (s.day + 1 >= snap.num(RULE, "dayCap")) ended = "timeout";
  if (ended === null) return { writes: [], events: [] };
  return {
    writes: [colony("ended", ended, RULE, "colony", "same")],
    events: [event(s.day, ended, [], RULE, { day: s.day, food: s.food, wood: s.wood })],
  };
}
