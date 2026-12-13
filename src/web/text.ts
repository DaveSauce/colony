// UI labels, from the ui.* keys of text.json.
import { defaultContent } from "../content";
import type { Content } from "../core/content";

export const content: Content = defaultContent();

export function ui(key: string): string {
  return content.text[`ui.${key}`]?.[0] ?? key;
}

/** Day 1 is a Monday. Index by (day - 1) % 7 for a played day, or by day % 7 for the day after `day`. */
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
