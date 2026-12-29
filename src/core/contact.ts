// The contact model: how much an off-shift meeting counts, measured in work shifts. See docs/designs/movement.md,
// "The contact model".
import type { Snapshot } from "./snapshot";
import type { Id } from "./types";

/** The settings measured against a work shift. Work is the unit; rest days keep their own rule. */
export const CONTACT_SETTINGS = ["breakfast", "dinner", "night"] as const;
export type ContactSetting = (typeof CONTACT_SETTINGS)[number];

/** Each setting's intensity block in tuning: meals share one, the night has its own. */
export const INTENSITY: Record<ContactSetting, string> = { breakfast: "meal-contact", dinner: "meal-contact", night: "night-contact" };

export interface ContactGroup {
  setting: ContactSetting;
  /** One pair's contact here, as a share of a work shift: (hours ÷ work hours) ÷ (group size − 1). */
  factor: number;
  /** The tuning block holding this setting's intensities. */
  intensity: string;
  group: readonly Id[];
}

/** The meal and night groups colonist i was in today, from today.meetings. */
export function contactGroups(snap: Snapshot, i: Id): ContactGroup[] {
  const work = snap.num("schedule", "work");
  const out: ContactGroup[] = [];
  for (const setting of CONTACT_SETTINGS) {
    for (const group of snap.state.today.meetings[setting]) {
      if (group.includes(i)) {
        out.push({ setting, factor: snap.num("schedule", setting) / work / (group.length - 1), intensity: INTENSITY[setting], group });
      }
    }
  }
  return out;
}

/** The meal and night groups a and b shared today, with each one's contact factor. */
export function contacts(snap: Snapshot, a: Id, b: Id): ContactGroup[] {
  return contactGroups(snap, a).filter((m) => m.group.includes(b));
}
