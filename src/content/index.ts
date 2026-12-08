// Loads every content file. Used by both the web build and the runner. See docs/designs/barn_spike.md, file 47.
import { loadContent, type Content } from "../core/content";
import { checkRegistry } from "../core/registry";
import "../core/steps";
import jobs from "./jobs.json" with { type: "json" };
import names from "./names.json" with { type: "json" };
import places from "./places.json" with { type: "json" };
import scenarios from "./scenarios.json" with { type: "json" };
import sites from "./sites.json" with { type: "json" };
import text from "./text.json" with { type: "json" };
import traits from "./traits.json" with { type: "json" };
import tuning from "./tuning.json" with { type: "json" };

export const RAW_CONTENT = { traits, tuning, jobs, sites, places, names, scenarios, text };

export function defaultContent(): Content {
  const content = loadContent(RAW_CONTENT);
  checkRegistry(content);
  return content;
}
