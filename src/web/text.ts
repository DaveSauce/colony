// UI labels, from the ui.* keys of text.json.
import { defaultContent } from "../content";
import type { Content } from "../core/content";

export const content: Content = defaultContent();

export function ui(key: string): string {
  return content.text[`ui.${key}`]?.[0] ?? key;
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
