// Shelter tables: npx tsx experiments/shelters.ts
// Tries several values of one setting at a time and prints the gates side by side. See docs/designs/movement.md,
// stage 3A. Nothing is chosen for you except the night penalty, where it names the lowest amount at which the
// sleeping-apart mechanic shows at least 1 point and every gate passes.
// 1. The night penalty (strain-night-grudge.amt): every gate.
// 2. Crowding strain (strain-crowding.amt): the shelter suites.
// 3. Shelter costs (build.shelter × build.shelterAfter): the cost suite.
import { defaultContent } from "../src/content";
import { withOverrides } from "../src/core/content";
import { evaluate, suiteTargets, TARGETS, type GateResult } from "../src/runner/targets";

const NIGHT = [0.05, 0.1, 0.2, 0.4];
const CROWDING = [0.025, 0.05, 0.1, 0.2];
const FIRST = [30, 40, 50];
const LATER = [20, 30, 40, 50];
const SHELTER = [...suiteTargets(TARGETS, "shelter-effect"), ...suiteTargets(TARGETS, "shelter-cost")];

function table(title: string, rows: [string, GateResult[]][]): void {
  console.log(`\n${title}`);
  const ids = rows[0]![1].map((r) => r.target.id);
  for (const id of ids) {
    const cells = rows.map(([label, rs]) => {
      const r = rs.find((x) => x.target.id === id)!;
      return `${label}: ${r.value.toFixed(1)}${r.passed ? "" : "✗"}`;
    });
    console.log(`  ${id.padEnd(36)} ${cells.join("   ")}`);
  }
}

const night = NIGHT.map((amt) => [`${amt}`, evaluate(TARGETS, withOverrides(defaultContent(), { "strain-night-grudge.amt": amt }))] as [string, GateResult[]]);
table("1. Night penalty (strain-night-grudge.amt), every gate", night);
const ok = night.find(([, rs]) => rs.every((r) => r.passed || r.target.id.startsWith("shelter-sleeping-apart")) && rs.find((r) => r.target.id === "shelter-sleeping-apart-works")!.value >= 1);
console.log(ok ? `\nLowest night penalty that works: ${ok[0]}` : "\nNo night penalty works: stop and report to the author.");

table("2. Crowding strain (strain-crowding.amt), shelter suites", CROWDING.map((amt) => [`${amt}`, evaluate(SHELTER, withOverrides(defaultContent(), { "strain-crowding.amt": amt }))]));
const costs: [string, GateResult[]][] = [];
for (const first of FIRST) for (const later of LATER) {
  costs.push([`${first}/${later}`, evaluate(suiteTargets(TARGETS, "shelter-cost"), withOverrides(defaultContent(), { "build.shelter": first, "build.shelterAfter": later }))]);
}
table("3. Shelter costs (first/later), cost suite", costs);
