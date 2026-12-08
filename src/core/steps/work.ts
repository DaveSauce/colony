// Step 4: work output. See docs/designs/barn_spike.md, file 30. Cold shoulders come in stage 2.
import { randInt, sr } from "../rng";
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { Id, SiteId, StepResult, Write } from "../types";
import { SITE_IDS } from "../types";
import { colony } from "../write";

const RULE = "work-output";
declareRules("work", [RULE, "site-debuff"]);

export function workStep(snap: Snapshot): StepResult {
  const stormy = snap.state.today.stormy;
  const output: Record<Id, number> = {};
  const writes: Write[] = [];
  const plain: Record<SiteId, number> = { fish1: 0, fish2: 0, wood1: 0, wood2: 0 };
  const actual: Record<SiteId, number> = { fish1: 0, fish2: 0, wood1: 0, wood2: 0 };
  let catchTotal = 0;

  for (const i of snap.ids()) {
    const job = snap.jobToday(i);
    if (job === null) continue;
    const c = snap.colonist(i);
    let mult = c.level === "half" ? snap.num(RULE, "half") : 1;
    if (snap.isSurly(i)) mult *= snap.num(RULE, "surlyMult");
    const coldMult = 1; // stage 2: cold-shoulder
    const key = [snap.seed, "fish", snap.day, RULE, i] as const;
    let out: number;
    let outPlain: number;
    if (job === "fish") {
      if (stormy) {
        out = outPlain = 0;
      } else {
        const base = randInt(snap.num(RULE, "fishMin"), snap.num(RULE, "fishMax"), ...key, -1, 0);
        out = sr(base * mult * coldMult, ...key, -1, 1);
        outPlain = sr(base * mult, ...key, -1, 1);
      }
      catchTotal += out;
      writes.push(colony("food", out, RULE, String(i), "sum"));
    } else {
      out = sr(snap.num(RULE, "wood") * mult * coldMult, ...key, -1, 1);
      outPlain = sr(snap.num(RULE, "wood") * mult, ...key, -1, 1);
      writes.push(colony("wood", out, RULE, String(i), "sum"));
    }
    output[i] = out;
    const w = snap.state.today.whereabouts[i];
    if (w?.kind === "site") {
      plain[w.site] += outPlain;
      actual[w.site] += out;
    }
  }

  const debuff = {} as Record<SiteId, number>;
  for (const site of SITE_IDS) {
    debuff[site] = plain[site] > 0 ? (100 * (plain[site] - actual[site])) / plain[site] : 0;
  }
  return { writes, events: [], today: { output, catch: catchTotal, debuff } };
}
