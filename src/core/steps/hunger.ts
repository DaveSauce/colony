// Step 11: hunger streaks and levels. See docs/designs/barn_spike.md, file 37.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, HungerLevel, StepResult, Write } from "../types";
import { colonist, event } from "../write";

const RULE = "hunger-state";
declareRules("hunger", [RULE]);

export function hungerStep(snap: Snapshot): StepResult {
  const need = snap.num("ration", "need");
  const writes: Write[] = [];
  const events: GameEvent[] = [];
  for (const i of snap.ids()) {
    const c = snap.colonist(i);
    const got = snap.state.today.rations[i] ?? 0;
    const noFood = got === 0 ? c.noFoodStreak + 1 : 0;
    let short = c.shortStreak;
    let full = c.fullStreak;
    if (got < need) {
      short += 1;
      full = 0;
    } else {
      full += 1;
      short = 0;
    }
    let level: HungerLevel = c.level;
    if (noFood >= snap.num(RULE, "disableAfterNoFood")) level = "disabled";
    else if (level === "normal" && short >= snap.num(RULE, "halfAfterShort")) level = "half";
    else if (level === "half" && short >= snap.num(RULE, "disableAfterShort")) level = "disabled";
    else if (level === "disabled" && full >= snap.num(RULE, "recoverAfterFull")) {
      level = "half";
      full = 0;
    } else if (level === "half" && full >= snap.num(RULE, "recoverAfterFull")) level = "normal";

    writes.push(
      colonist(i, "noFoodStreak", noFood, RULE),
      colonist(i, "shortStreak", short, RULE),
      colonist(i, "fullStreak", full, RULE),
    );
    if (level !== c.level) writes.push(colonist(i, "level", level, RULE));
    if (level === "disabled" && c.level !== "disabled") events.push(event(snap.day, "disabled", [i], RULE, { got }));
    if (level !== "disabled" && c.level === "disabled") events.push(event(snap.day, "recovered", [i], RULE, { fullStreak: c.fullStreak + 1 }));
  }
  return { writes, events };
}
