// Step 4: work output, cold shoulders and site debuffs. See docs/designs/barn_spike.md, file 30.
import { randInt, sr } from "../rng";
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, Id, SiteId, StepResult, Write } from "../types";
import { SITE_IDS } from "../types";
import { colony, event } from "../write";

const RULE = "work-output";
declareRules("work", [RULE, "cold-shoulder", "teamwork", "job-fit", "site-debuff"]);

export function workStep(snap: Snapshot): StepResult {
  const stormy = snap.state.today.stormy;
  const output: Record<Id, number> = {};
  const writes: Write[] = [];
  const events: GameEvent[] = [];
  // Potential output before rounding and storms, with and without cold shoulders, for the site debuff.
  const plain: Record<SiteId, number> = { fish1: 0, fish2: 0, wood1: 0, wood2: 0 };
  const actual: Record<SiteId, number> = { fish1: 0, fish2: 0, wood1: 0, wood2: 0 };
  const coldLevel = snap.num("heat", "cold");
  let catchTotal = 0;

  for (const i of snap.ids()) {
    const job = snap.jobToday(i);
    if (job === null) continue;
    const c = snap.colonist(i);
    // Local chain: the multipliers feed the output, and the cold shoulder also feeds the site debuff.
    let mult = c.level === "half" ? snap.num(RULE, "half") : 1;
    if (snap.isSurly(i)) mult *= snap.num(RULE, "surlyMult");
    // job-fit: working the job they prefer, or one they dislike.
    if (snap.stage >= 1 && c.prefers !== null) mult *= 1 + snap.num("job-fit", c.prefers === job ? "liked" : "disliked");
    // teamwork: working beside a partner or a close friend.
    if (snap.stage >= 2 && snap.present(i) && snap.num("teamwork", "bonus") > 0) {
      const mate = snap
        .ids()
        .some((o) => o !== i && snap.sameSite(i, o) && (c.partner === o || snap.bond(i, o) >= snap.num("teamwork", "bondMin")));
      if (mate) mult *= 1 + snap.num("teamwork", "bonus");
    }
    let coldMult = 1;
    if (snap.stage >= 2 && snap.present(i)) {
      const target = snap
        .ids()
        .filter((o) => o !== i && snap.sameSite(i, o) && snap.heat(i, o) >= coldLevel)
        .sort((a, b) => a - b)[0];
      if (target !== undefined) {
        coldMult = snap.num("cold-shoulder", "factor");
        events.push(event(snap.day, "cold", [i, target], "cold-shoulder", { heat: snap.heat(i, target), cold: coldLevel }));
      }
    }
    const key = [snap.seed, "fish", snap.day, RULE, i] as const;
    let out: number;
    let potential: number;
    if (job === "fish") {
      const base = randInt(snap.num(RULE, "fishMin"), snap.num(RULE, "fishMax"), ...key, -1, 0);
      potential = base * mult;
      out = stormy ? 0 : sr(potential * coldMult, ...key, -1, 1);
      // Fresh fish goes to today's catch; rationing eats it, dries it or lets it spoil.
      catchTotal += out;
    } else {
      potential = snap.num(RULE, "wood") * mult;
      out = sr(potential * coldMult, ...key, -1, 1);
      writes.push(colony("wood", out, RULE, String(i), "sum"));
    }
    output[i] = out;
    const w = snap.state.today.whereabouts[i];
    if (w?.kind === "site") {
      plain[w.site] += potential;
      actual[w.site] += potential * coldMult;
    }
  }

  // site-debuff: the share of a site's potential output lost to cold shoulders. 0 when no one is present.
  const debuff = {} as Record<SiteId, number>;
  for (const site of SITE_IDS) {
    debuff[site] = plain[site] > 0 ? (100 * (plain[site] - actual[site])) / plain[site] : 0;
  }
  return { writes, events, today: { output, catch: catchTotal, debuff } };
}
