// The gate table: schema, metrics and evaluation. See docs/designs/barn_spike.md, file 49.
import { z } from "zod";
import { withOverrides, type Content } from "../core/content";
import { SETTING_IDS, type SettingId } from "../core/types";
import { seedRange, sweep, type GameConfig, type RunSummary } from "./game";
import { BUCKETS, type Bucket } from "./labeler";
import { PLAYER_NAMES, SLEEP_POLICIES } from "./players";
import rawTargets from "./targets.json" with { type: "json" };

export const runSchema = z.object({
  scenario: z.string(),
  cast: z.enum(["random", "quick-tempered", "gentle"]),
  player: z.enum(PLAYER_NAMES as [string, ...string[]]),
  starvation: z.enum(["workers-first", "hungriest-first"]).optional(),
  moveRachel: z.number().int().optional(),
  builds: z.array(z.enum(["rack", "shelter"])).optional(),
  /** Shelter policy: "clues" for the detective, "feelings" for the oracle, "even" for either. */
  sleep: z.enum(SLEEP_POLICIES).optional(),
  /** Per-run tuning overrides, applied on top of the content being checked, e.g. free shelters for an effect suite. */
  tuning: z.record(z.string(), z.number()).optional(),
  seeds: z.tuple([z.number().int(), z.number().int()]),
}).refine(
  (r) => r.sleep === undefined || (r.sleep === "clues" ? r.player === "detective" : r.sleep === "feelings" ? r.player === "oracle" : ["detective", "oracle"].includes(r.player)),
  { message: "sleep: clues is the detective's, feelings the oracle's, and even is for either" },
);

export const METRICS = [
  "barnRate",
  "perishRate",
  "surlyDaysMean",
  "fightRunRate",
  "debuffSiteDaysMean",
  "bucketShare",
  "criterionA",
  "rachelDramaShare",
  "workGrudgeShare",
  "refusalPairsMean",
  "earlySurlyShare",
] as const;
export type MetricId = (typeof METRICS)[number];

const targetSchema = z.object({
  id: z.string(),
  /** A named group of gates for one item, run with `check --suite <name>`. */
  suite: z.string().optional(),
  stage: z.number().int().min(0).max(4),
  kind: z.enum(["design", "port"]),
  runs: z.record(z.string(), runSchema),
  metric: z.enum(METRICS),
  compare: z.object({ a: z.string(), b: z.string(), op: z.enum(["diff", "ratio", "pairedDiff"]) }).optional(),
  python: z.union([z.number(), z.string()]).optional(),
  /** Why a port check sits outside its band, once that has been explained. */
  note: z.string().optional(),
  pass: z.object({
    range: z.tuple([z.number(), z.number()]).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    /** bucketShare: each bucket's Python share, in percent, and the allowed difference. */
    ref: z.record(z.string(), z.number()).optional(),
    tol: z.number().optional(),
    /** criterionA: the largest bucket, the number of buckets above 10%, and the "content" bucket. */
    largestMax: z.number().optional(),
    bucketsOver10Min: z.number().optional(),
    contentMax: z.number().optional(),
  }),
});

export type Target = z.infer<typeof targetSchema>;
export type RunSpec = z.infer<typeof runSchema>;

export const TARGETS: Target[] = z.array(targetSchema).parse(rawTargets);

/** The gates in one suite, such as "shelter-effect". */
export function suiteTargets(targets: readonly Target[], suite: string): Target[] {
  return targets.filter((t) => t.suite === suite);
}

const mean = (xs: number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

/** The share of runs in each story bucket, in percent. */
export function bucketShares(runs: readonly RunSummary[]): Record<Bucket, number> {
  const out = Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>;
  for (const r of runs) {
    if (r.bucket === undefined) throw new Error("bucket metrics need triangle runs");
    out[r.bucket] += 100 / runs.length;
  }
  return out;
}

const RACHEL_DRAMA: readonly Bucket[] = ["jealousy, acting out", "affair", "harassment", "rejected flirt, then fight/breakup"];

/** One scalar metric over a set of runs. Rates are percentages of runs. */
export function metric(id: MetricId, runs: readonly RunSummary[]): number {
  switch (id) {
    case "rachelDramaShare": {
      const shares = bucketShares(runs);
      return RACHEL_DRAMA.reduce((sum, b) => sum + shares[b], 0);
    }
    case "bucketShare":
    case "criterionA":
      throw new Error(`${id} is not a single number`);
    case "barnRate":
      return (100 * runs.filter((r) => r.ended === "barn").length) / runs.length;
    case "perishRate":
      return (100 * runs.filter((r) => r.ended === "perished").length) / runs.length;
    case "surlyDaysMean":
      return mean(runs.map((r) => r.surlyDays));
    case "fightRunRate":
      return (100 * runs.filter((r) => (r.counts.fight ?? 0) > 0).length) / runs.length;
    case "debuffSiteDaysMean":
      return mean(runs.map((r) => r.debuffSiteDays));
    case "workGrudgeShare": {
      // Pooled over the runs; "other" (hunger, covering) needs no meeting, so it is left out. No gains reads as 100.
      const sum = (k: SettingId) => runs.reduce((s, r) => s + r.gains[k].grudge, 0);
      const total = SETTING_IDS.reduce((s, k) => s + sum(k), 0);
      return total > 0 ? (100 * sum("work")) / total : 100;
    }
    case "earlySurlyShare":
      // Percent of colonist-days spent Surly in the first 60 days (MORALE_DAYS), per run, then averaged over runs.
      return mean(runs.map((r) => (r.earlySurly.colonistDays > 0 ? (100 * r.earlySurly.surly) / r.earlySurly.colonistDays : 0)));
    case "refusalPairsMean": {
      // NaN when no run reached day 30, so a max gate fails rather than passing on no data.
      const reached = runs.flatMap((r) => (r.refusalPairs === null ? [] : [r.refusalPairs]));
      return reached.length === 0 ? NaN : mean(reached);
    }
  }
}

/** Per-seed values, for paired comparisons. */
function perRun(id: MetricId, r: RunSummary): number {
  return metric(id, [r]);
}

export interface GateResult {
  target: Target;
  value: number;
  passed: boolean;
  /** A readable breakdown, for metrics with several parts. */
  detail?: string;
}

function specKey(spec: RunSpec): string {
  return JSON.stringify(spec);
}

/** Evaluates targets, running each distinct set of runs once. */
export function evaluate(targets: readonly Target[], content: Content, onProgress?: (msg: string) => void): GateResult[] {
  const cache = new Map<string, RunSummary[]>();
  const runsFor = (spec: RunSpec, stage: number) => {
    const key = `${stage}:${specKey(spec)}`;
    let runs = cache.get(key);
    if (!runs) {
      onProgress?.(`running ${spec.player} on ${spec.scenario}/${spec.cast} at engine stage ${stage}, seeds ${spec.seeds[0]}–${spec.seeds[1]}`);
      const config: GameConfig = {
        scenario: spec.scenario,
        cast: spec.cast,
        player: spec.player as GameConfig["player"],
        ...(spec.starvation ? { starvation: spec.starvation } : {}),
        stage,
        ...(spec.moveRachel !== undefined ? { moveRachel: spec.moveRachel } : {}),
        ...(spec.builds ? { builds: spec.builds } : {}),
        ...(spec.sleep ? { sleep: spec.sleep } : {}),
      };
      runs = sweep(config, seedRange(...spec.seeds), spec.tuning ? withOverrides(content, spec.tuning) : content);
      cache.set(key, runs);
    }
    return runs;
  };
  return targets.map((t) => {
    const p = t.pass;
    if (t.metric === "bucketShare" || t.metric === "criterionA") {
      const only = Object.values(t.runs)[0];
      if (!only) throw new Error(`target ${t.id}: no runs`);
      const shares = bucketShares(runsFor(only, t.stage));
      const detail = BUCKETS.map((b) => `${b} ${shares[b].toFixed(1)}`).join(", ");
      if (t.metric === "bucketShare") {
        const ref = p.ref ?? {};
        const worst = Math.max(...BUCKETS.map((b) => Math.abs(shares[b] - (ref[b] ?? 0))));
        return { target: t, value: worst, passed: worst <= (p.tol ?? 0), detail };
      }
      const largest = Math.max(...Object.values(shares));
      const over10 = Object.values(shares).filter((x) => x > 10).length;
      const passed =
        largest <= (p.largestMax ?? 100) && over10 >= (p.bucketsOver10Min ?? 0) && shares.content < (p.contentMax ?? 100);
      return { target: t, value: largest, passed, detail: `largest ${largest.toFixed(1)}, ${over10} buckets > 10%, content ${shares.content.toFixed(1)}` };
    }
    let value: number;
    let detail: string | undefined;
    if (t.compare) {
      const a = t.runs[t.compare.a];
      const b = t.runs[t.compare.b];
      if (!a || !b) throw new Error(`target ${t.id}: unknown run in compare`);
      const ra = runsFor(a, t.stage);
      const rb = runsFor(b, t.stage);
      if (t.compare.op === "diff") value = metric(t.metric, ra) - metric(t.metric, rb);
      else if (t.compare.op === "ratio") value = metric(t.metric, ra) / metric(t.metric, rb);
      else {
        const bySeed = new Map(rb.map((r) => [r.seed, r]));
        value = mean(
          ra.flatMap((r) => {
            const other = bySeed.get(r.seed);
            return other ? [perRun(t.metric, r) - perRun(t.metric, other)] : [];
          }),
        );
      }
    } else {
      const only = Object.values(t.runs)[0];
      if (!only) throw new Error(`target ${t.id}: no runs`);
      const runs = runsFor(only, t.stage);
      value = metric(t.metric, runs);
      if (t.metric === "refusalPairsMean") {
        const reached = runs.filter((r) => r.refusalPairs !== null).length;
        detail = `${reached} of ${runs.length} runs reached day 30`;
      }
    }
    const passed =
      (p.range === undefined || (value >= p.range[0] && value <= p.range[1])) &&
      (p.min === undefined || value >= p.min) &&
      (p.max === undefined || value <= p.max);
    return { target: t, value, passed, ...(detail ? { detail } : {}) };
  });
}
