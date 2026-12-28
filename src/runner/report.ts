// Runner output. See docs/designs/barn_spike.md, file 52.
import type { PlayerView } from "../core/playerView";
import { GAIN_KEYS, SETTING_IDS, type GameEvent, type State } from "../core/types";
import type { RunSummary } from "./game";
import { BUCKETS } from "./labeler";
import type { GateResult } from "./targets";

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const sd = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(1)}%`;

export function sweepReport(label: string, runs: readonly RunSummary[]): string {
  const n = runs.length;
  const count = (e: RunSummary["ended"]) => runs.filter((r) => r.ended === e).length;
  const scores = runs.map((r) => r.score);
  const barnDays = runs.filter((r) => r.ended === "barn").map((r) => r.day);
  return [
    `${label}: ${n} runs`,
    `  barn ${pct(count("barn"), n)}   perished ${pct(count("perished"), n)}   timeout ${pct(count("timeout"), n)}`,
    `  score mean ${mean(scores).toFixed(1)} (sd ${sd(scores).toFixed(1)})   barn day mean ${barnDays.length ? mean(barnDays).toFixed(1) : "–"}`,
    meetingsLine(runs),
    gainsLine(runs),
    ...bucketChart(runs),
  ].join("\n");
}

/** Where grudge and friendship gains came from (pressures step only), as shares of the run total. */
function gainsLine(runs: readonly RunSummary[]): string {
  const share = (field: "grudge" | "friendship") => {
    const by = GAIN_KEYS.map((k) => [k, runs.reduce((s, r) => s + r.gains[k][field], 0)] as const);
    const total = by.reduce((s, [, v]) => s + v, 0);
    return by.filter(([, v]) => v > 0).map(([k, v]) => `${k} ${((100 * v) / Math.max(total, 1e-9)).toFixed(0)}%`).join(", ") || "none";
  };
  return `  grudge gains: ${share("grudge")}   friendship gains: ${share("friendship")}`;
}

/** Average pair-meetings per run for each setting, and work's share of them. See docs/designs/movement.md. */
function meetingsLine(runs: readonly RunSummary[]): string {
  const avg = SETTING_IDS.map((k) => [k, mean(runs.map((r) => r.meetings[k]))] as const);
  const total = avg.reduce((s, [, v]) => s + v, 0);
  const work = avg.find(([k]) => k === "work")?.[1] ?? 0;
  return `  meetings per run: ${avg.map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", ")}   work share ${total > 0 ? ((100 * work) / total).toFixed(0) : "–"}%`;
}

/** A text bar chart of story buckets, for triangle runs. */
function bucketChart(runs: readonly RunSummary[]): string[] {
  if (runs.length === 0 || runs[0]?.bucket === undefined) return [];
  return BUCKETS.map((b) => {
    const share = (100 * runs.filter((r) => r.bucket === b).length) / runs.length;
    return `  ${b.padEnd(36)} ${"#".repeat(Math.round(share / 2)).padEnd(50)} ${share.toFixed(1)}%`;
  });
}

export function gateReport(results: readonly GateResult[]): string {
  return results
    .map((r) => {
      const { target: t, value, passed } = r;
      const want = t.metric === "criterionA"
        ? `largest ≤ ${t.pass.largestMax}, ≥ ${t.pass.bucketsOver10Min} buckets > 10%, content < ${t.pass.contentMax}`
        : t.metric === "bucketShare"
          ? `each bucket within ±${t.pass.tol} pp`
          : t.pass.range ? `${t.pass.range[0]}–${t.pass.range[1]}` : [t.pass.min !== undefined ? `≥ ${t.pass.min}` : "", t.pass.max !== undefined ? `≤ ${t.pass.max}` : ""].join(" ").trim();
      const verdict = passed ? "PASS" : t.kind === "design" ? "FAIL" : "WARN";
      const python = t.python === undefined ? "" : `  (Python ${t.python})`;
      const detail = r.detail ? `\n      ${r.detail}` : "";
      const note = !passed && t.note ? `\n      note: ${t.note}` : "";
      return `${verdict.padEnd(4)}  stage ${t.stage}  ${t.kind.padEnd(6)}  ${t.id.padEnd(22)}  ${t.metric} = ${value.toFixed(1)}  want ${want}${python}${detail}${note}`;
    })
    .join("\n");
}

export function dayReport(view: PlayerView, events: readonly GameEvent[], state: State, why: boolean): string {
  const lines: string[] = [];
  const ended = view.ended ? `   ENDED: ${view.ended}` : "";
  const m = view.meals;
  const built = view.structures.filter((s) => s.built).map((s) => s.id);
  lines.push(
    `Day ${view.day}: stores ${view.food}, wood ${view.wood}${view.storm ? ", storm" : view.rain ? ", rain" : ""}${built.length ? `, built ${built.join("+")}` : ""}${ended}`,
  );
  lines.push(`  caught ${m.caught}, ate ${m.eatenFresh + m.eatenStores} (${m.eatenFresh} fresh, ${m.eatenStores} stores), dried ${m.dried}, spoiled ${m.spoiled}`);
  for (const s of view.sites) {
    const present = new Set(s.present.map((p) => p.id));
    const crew = s.crew.map((c) => (present.has(c.id) ? c.name : `(${c.name})`)).join(", ") || "–";
    lines.push(`  ${s.name} [${s.job}]: ${crew}${s.debuffPct > 0 ? `   debuff ${s.debuffPct.toFixed(0)}%` : ""}`);
  }
  if (view.aroundCamp.length) lines.push(`  Around camp: ${view.aroundCamp.map((c) => `${c.name} (${c.spot})`).join(", ")}`);
  if (view.alone.length) lines.push(`  On their own: ${view.alone.map((c) => `${c.name} (${c.job})`).join(", ")}`);
  const unwell = view.colonists.filter((c) => c.condition !== "fine");
  if (unwell.length) lines.push(`  Unwell: ${unwell.map((c) => `${c.name} ${c.condition}`).join(", ")}`);
  for (const c of view.colonists) if (c.moodWord !== "Content") lines.push(`  ${c.name} (${c.moodWord}): ${c.moodLine}`);
  for (const d of view.digest) lines.push(`  > ${d}`);
  if (why) {
    for (const e of events) {
      const who = e.actors.map((a) => state.colonists[a]?.name ?? a).join(" → ");
      const cause = Object.entries(e.cause).map(([k, v]) => `${k} ${Number.isInteger(v) ? v : v.toFixed(2)}`).join(", ");
      lines.push(`    why: ${e.type} ${who} [${e.rule}] ${cause}`);
    }
  }
  return lines.join("\n");
}
