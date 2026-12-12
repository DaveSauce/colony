// Step 7: arguments and fights, for each pair working at the same site. See docs/designs/barn_spike.md, file 33.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, Id, StepResult, Write } from "../types";
import { pairKey } from "../types";
import { colonist, colony, event, pair } from "../write";

declareRules("clashes", ["fight", "argue"]);

export function clashesStep(snap: Snapshot): StepResult {
  if (snap.stage < 2) return { writes: [], events: [] };
  const writes: Write[] = [];
  const events: GameEvent[] = [];
  const fightAt = snap.num("heat", "fight");
  const argueAt = snap.num("heat", "argue");
  for (const [a, b] of snap.unorderedPairs()) {
    if (!snap.sameSite(a, b)) continue;
    const top = Math.max(snap.heat(a, b), snap.heat(b, a));
    const subject = pairKey(a, b);
    const both: [Id, Id][] = [
      [a, b],
      [b, a],
    ];
    if (top >= fightAt) {
      // No cap: a colonist can fight several crew-mates on the same day.
      const scarMin = snap.num("fight", "scar");
      for (const [x, y] of both) {
        const scar = Math.max(snap.scar(x, y), scarMin);
        writes.push(
          pair(pairKey(x, y), "scar", scar, "fight", "max"),
          pair(pairKey(x, y), "grievance", Math.max(scar, snap.g(x, y) - snap.num("fight", "relief")), "fight", "same"),
          colonist(x, "benchedOn", snap.day + 1, "fight", "same"),
          { ...colonist(x, "strain", snap.num("fight", "strain"), "fight", "sum"), subject },
        );
      }
      events.push(event(snap.day, "fight", [a, b], "fight", { heat: top, fight: fightAt }));
    } else if (top >= argueAt && snap.rand("social", "argue", a, b) < snap.num("argue", "chance")) {
      for (const [x, y] of both) {
        writes.push(pair(pairKey(x, y), "grievance", Math.max(snap.scar(x, y), snap.g(x, y) - snap.num("argue", "relief")), "argue", "same"));
        if (snap.jobToday(x) === "wood") writes.push(colony("wood", -snap.num("argue", "woodCost"), "argue", `${subject}:${x}`, "sum"));
      }
      events.push(event(snap.day, "argue", [a, b], "argue", { heat: top, argue: argueAt }));
    }
  }
  return { writes, events };
}
