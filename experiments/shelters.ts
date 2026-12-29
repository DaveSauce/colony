// Shelter sweep: npx tsx experiments/shelters.ts [crowding ...]
// Runs every design gate at each setting. See docs/designs/movement.md, stage 3A.
// Pass 1: crowding strain (strain-crowding.amt) with both shelter costs at 50. Default grid 0.025 0.05 0.1 0.2.
// Pass 2: first-shelter cost 30/40/50 × later-shelter cost 20/30/40/50, at the crowding chosen in pass 1.
// Choosing: crowding is the lowest value at which every gate passes; costs are the highest first cost, then the highest
// later cost, at which every gate passes. If nothing passes, it says so and stops: the author decides.
import { defaultContent } from "../src/content";
import { withOverrides } from "../src/core/content";
import { evaluate, TARGETS } from "../src/runner/targets";

const crowding = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [0.025, 0.05, 0.1, 0.2];
const FIRST = [30, 40, 50];
const LATER = [20, 30, 40, 50];
const SHOW = ["camp-rack-improves", "camp-first-shelter-improves", "camp-second-shelter-improves", "move-meal-work-share"];

function run(label: string, overrides: Record<string, number>): boolean {
  const results = evaluate(TARGETS, withOverrides(defaultContent(), overrides));
  const failed = results.filter((r) => !r.passed && r.target.kind === "design");
  console.log(`\n${label}: ${failed.length === 0 ? "all design gates pass" : `FAILS ${failed.map((r) => r.target.id).join(", ")}`}`);
  for (const r of results) {
    const mark = SHOW.includes(r.target.id) ? "*" : " ";
    console.log(` ${mark}${r.passed ? "pass" : "FAIL"}  ${r.target.id.padEnd(30)} ${r.value.toFixed(1)}${r.detail ? `   (${r.detail})` : ""}`);
  }
  return failed.length === 0;
}

console.log("Pass 1: crowding strain, both shelters 50 wood");
const passing = crowding.filter((amt) => run(`crowding ${amt}`, { "strain-crowding.amt": amt }));
if (passing.length === 0) {
  console.log("\nNo crowding value passes every gate. Stop and report to the author.");
  process.exit(0);
}
const amt = Math.min(...passing);
console.log(`\nChosen crowding: ${amt}`);

console.log("\nPass 2: shelter costs");
let chosen: [number, number] | null = null;
for (const first of [...FIRST].reverse()) {
  for (const later of [...LATER].reverse()) {
    const ok = run(`first ${first}, later ${later}`, { "strain-crowding.amt": amt, "build.shelter": first, "build.shelterAfter": later });
    if (ok && chosen === null) chosen = [first, later];
  }
}
console.log(chosen === null ? "\nNo cost pair passes every gate. Stop and report to the author." : `\nChosen costs: first ${chosen[0]}, later ${chosen[1]} (crowding ${amt})`);
