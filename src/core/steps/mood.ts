// Step 14: each colonist's mood word and mood line. See docs/designs/barn_spike.md, file 40.
import { pickMood } from "../mood";
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { StepResult, Write } from "../types";
import { colonist } from "../write";

declareRules("mood", ["mood-line"]);

export function moodStep(snap: Snapshot): StepResult {
  const writes: Write[] = [];
  for (const i of snap.ids()) {
    const mood = pickMood(snap, i);
    if (JSON.stringify(mood) !== JSON.stringify(snap.colonist(i).mood)) writes.push(colonist(i, "mood", mood, "mood-line"));
  }
  return { writes, events: [] };
}
