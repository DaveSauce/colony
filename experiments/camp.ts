// Camp experiment: npx tsx experiments/camp.ts [overrides as key=value ...]
// Compares players on the standard scenario, and what each camp structure is worth to the detective and the oracle.
import { defaultContent } from "../src/content";
import { withOverrides } from "../src/core/content";
import type { StructureId } from "../src/core/types";
import { playRun, type GameConfig } from "../src/runner/game";
import type { PlayerName } from "../src/runner/players";

const overrides = Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")).map(([k, v]) => [k!, Number(v)]));
const content = withOverrides(defaultContent(), overrides);
const N = Number(process.env.N ?? 400);

function row(label: string, player: PlayerName, builds?: StructureId[]): void {
  let barn = 0;
  let perished = 0;
  let day = 0;
  let ate = 0;
  let spoiled = 0;
  let dried = 0;
  let days = 0;
  let refuse = 0;
  let complaints = 0;
  let fights = 0;
  let rackDay = 0;
  let shelterDay = 0;
  let racks = 0;
  let shelters = 0;
  for (let s = 0; s < N; s++) {
    const cfg: GameConfig = { scenario: "standard", cast: "random", player, ...(builds ? { builds } : {}) };
    const { summary, events } = playRun(cfg, s, content, (d) => {
      const m = d.state.today.meals;
      ate += m.eatenFresh + m.eatenStores;
      spoiled += m.spoiled;
      dried += m.dried;
      days++;
    });
    if (summary.ended === "barn") {
      barn++;
      day += summary.day;
    }
    if (summary.ended === "perished") perished++;
    refuse += summary.counts.refuse ?? 0;
    complaints += (summary.counts.complaint ?? 0) + (summary.counts.disobey ?? 0);
    fights += summary.counts.fight ?? 0;
    for (const e of events) {
      if (e.type !== "built") continue;
      if (e.what === "rack") {
        racks++;
        rackDay += e.day;
      } else {
        shelters++;
        shelterDay += e.day;
      }
    }
  }
  const pc = (x: number) => `${((100 * x) / N).toFixed(1)}%`.padStart(6);
  const avg = (x: number, n: number) => (n ? (x / n).toFixed(1) : "–").padStart(5);
  console.log(
    `${label.padEnd(22)} barn ${pc(barn)}  perished ${pc(perished)}  barn-day ${avg(day, barn)}  ` +
      `ate/day ${avg(ate, days)}  spoiled/day ${avg(spoiled, days)}  dried/day ${avg(dried, days)}  ` +
      `rack day ${avg(rackDay, racks)} (${pc(racks)})  shelter day ${avg(shelterDay, shelters)} (${pc(shelters)})  ` +
      `refusals ${avg(refuse, N)}  complaints ${avg(complaints, N)}  fights ${avg(fights, N)}`,
  );
}

const which = process.env.ROWS ?? "players,value";
if (which.includes("players")) for (const p of ["idle", "static", "detective", "oracle"] as const) row(p, p);
if (which.includes("value")) {
  for (const p of ["detective", "oracle"] as const) {
    row(`${p}, nothing built`, p, []);
    row(`${p}, rack only`, p, ["rack"]);
    row(`${p}, shelter only`, p, ["shelter"]);
  }
}
if (which.includes("shelter")) {
  for (const p of ["detective", "oracle"] as const) {
    row(`${p}, rack only`, p, ["rack"]);
    row(`${p}, rack + shelter`, p);
  }
}
