// The gate table: schema, metrics and evaluation. See docs/designs/barn_spike.md, file 49.
import { z } from "zod";
import type { Content } from "../core/content";
import { seedRange, sweep, type GameConfig, type RunSummary } from "./game";
import { PLAYER_NAMES } from "./players";
import rawTargets from "./targets.json" with { type: "json" };

const runSchema = z.object({
  scenario: z.string(),
  cast: z.enum(["random", "quick-tempered", "gentle"]),
  player: z.enum(PLAYER_NAMES as [string, ...string[]]),
  starvation: z.enum(["workers-first", "hungriest-first"]).optional(),
  moveRachel: z.number().int().optional(),
  seeds: z.tuple([z.number().int(), z.number().int()]),
});

export const METRICS = ["perishRate", "surlyDaysMean", "fightRunRate", "debuffSiteDaysMean"] as const;
export type MetricId = (typeof METRICS)[number];

const targetSchema = z.object({
  id: z.string(),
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
  }),
});

export type Target = z.infer<typeof targetSchema>;
export type RunSpec = z.infer<typeof runSchema>;

export const TARGETS: Target[] = z.array(targetSchema).parse(rawTargets);

const mean = (xs: number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

/** One metric over a set of runs. Rates are percentages of runs. */
export function metric(id: MetricId, runs: readonly RunSummary[]): number {
  switch (id) {
    case "perishRate":
      return (100 * runs.filter((r) => r.ended === "perished").length) / runs.length;
    case "surlyDaysMean":
      return mean(runs.map((r) => r.surlyDays));
    case "fightRunRate":
      return (100 * runs.filter((r) => (r.counts.fight ?? 0) > 0).length) / runs.length;
    case "debuffSiteDaysMean":
      return mean(runs.map((r) => r.debuffSiteDays));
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
      if (spec.moveRachel !== undefined) throw new Error("moveRachel arrives in stage 3");
      onProgress?.(`running ${spec.player} on ${spec.scenario}/${spec.cast} at engine stage ${stage}, seeds ${spec.seeds[0]}–${spec.seeds[1]}`);
      const config: GameConfig = {
        scenario: spec.scenario,
        cast: spec.cast,
        player: spec.player as GameConfig["player"],
        ...(spec.starvation ? { starvation: spec.starvation } : {}),
        stage,
      };
      runs = sweep(config, seedRange(...spec.seeds), content);
      cache.set(key, runs);
    }
    return runs;
  };
  return targets.map((t) => {
    let value: number;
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
        value = mean(ra.flatMap((r) => {
          const other = bySeed.get(r.seed);
          return other ? [perRun(t.metric, r) - perRun(t.metric, other)] : [];
        }));
      }
    } else {
      const only = Object.values(t.runs)[0];
      if (!only) throw new Error(`target ${t.id}: no runs`);
      value = metric(t.metric, runsFor(only, t.stage));
    }
    const p = t.pass;
    const passed =
      (p.range === undefined || (value >= p.range[0] && value <= p.range[1])) &&
      (p.min === undefined || value >= p.min) &&
      (p.max === undefined || value <= p.max);
    return { target: t, value, passed };
  });
}
