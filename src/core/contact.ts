// The contact model: how much a meeting counts, measured in work shifts. See docs/designs/movement.md, "The contact model".
import type { Snapshot } from "./snapshot";
import type { Id } from "./types";

export const MEAL_IDS = ["breakfast", "dinner"] as const;
export type MealId = (typeof MEAL_IDS)[number];

export interface MealGroup {
  setting: MealId;
  /** One pair's contact at this meal, as a share of a work shift: (meal hours ÷ work hours) ÷ (group size − 1). */
  factor: number;
  group: readonly Id[];
}

/** The meal groups colonist i ate in today, from today.meetings. Work itself is the unit, so it has no factor. */
export function mealGroups(snap: Snapshot, i: Id): MealGroup[] {
  const work = snap.num("schedule", "work");
  const out: MealGroup[] = [];
  for (const setting of MEAL_IDS) {
    for (const group of snap.state.today.meetings[setting]) {
      if (group.includes(i)) out.push({ setting, factor: snap.num("schedule", setting) / work / (group.length - 1), group });
    }
  }
  return out;
}

/** The meals a and b shared today, with each one's contact factor. */
export function mealContacts(snap: Snapshot, a: Id, b: Id): MealGroup[] {
  return mealGroups(snap, a).filter((m) => m.group.includes(b));
}
