// Meal-contact sweep: npx tsx experiments/meals.ts [intensity ...]
// Scales all four meal-contact intensities together and runs every design gate at each value. See
// docs/designs/movement.md, stage 2. Default grid: 0 0.5 1 2 4 8.
import { defaultContent } from "../src/content";
import { withOverrides } from "../src/core/content";
import { evaluate, TARGETS } from "../src/runner/targets";

const KEYS = ["friction", "surly", "bond", "strainGrudge"];
const grid = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [0, 0.5, 1, 2, 4, 8];

let firstFail: string | null = null;
for (const v of grid) {
  const content = withOverrides(defaultContent(), Object.fromEntries(KEYS.map((k) => [`meal-contact.${k}`, v])));
  const results = evaluate(TARGETS, content);
  const failed = results.filter((r) => !r.passed && r.target.kind === "design");
  console.log(`\nmeal intensity ${v}: ${failed.length === 0 ? "all design gates pass" : `FAILS ${failed.map((r) => r.target.id).join(", ")}`}`);
  for (const r of results) console.log(`  ${r.passed ? "pass" : "FAIL"}  ${r.target.id.padEnd(24)} ${r.value.toFixed(1)}${r.detail ? `   (${r.detail})` : ""}`);
  if (failed.length > 0 && firstFail === null) firstFail = `${v} (${failed.map((r) => r.target.id).join(", ")})`;
}
console.log(`\nheadroom: ${firstFail === null ? `no failure up to ${Math.max(...grid)}` : `first failure at ${firstFail}`}`);
