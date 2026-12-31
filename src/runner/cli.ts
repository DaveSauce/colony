// The headless runner. See docs/designs/barn_spike.md, "Headless runner" and file 48.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { defaultContent } from "../content";
import { withOverrides, type Content } from "../core/content";
import { createRun } from "../core/init";
import { playerView } from "../core/playerView";
import { fingerprint } from "../core/replay";
import { revealView } from "../core/revealView";
import { parseSave } from "../core/save";
import { step } from "../core/step";
import type { CastFlavour, GameEvent, Starvation } from "../core/types";
import { playRun, seedRange, sweep, type GameConfig } from "./game";
import { PLAYER_NAMES, type PlayerName } from "./players";
import { dayReport, gateReport, sweepReport } from "./report";
import { evaluate, suiteTargets, TARGETS } from "./targets";

const USAGE = `Usage:
  npm run sim -- sweep <scenario> --seeds N --player P [--cast random|quick-tempered|gentle]
                 [--starvation workers-first|hungriest-first] [--engine-stage 0-3] [--move-rachel DAY] [--set rule.key=value ...] [--out runs/x.jsonl]
  npm run sim -- log <scenario> --seed S --player P [--cast C] [--why]
  npm run sim -- replay <save.json> [--why]
  npm run sim -- check [--stage N | --all]
Players: ${PLAYER_NAMES.join(", ")}`;

function fail(msg: string): never {
  console.error(`${msg}\n\n${USAGE}`);
  process.exit(2);
}

function parseSets(sets: readonly string[] | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sets ?? []) {
    const eq = s.indexOf("=");
    const value = Number(s.slice(eq + 1));
    if (eq < 1 || Number.isNaN(value)) fail(`bad --set ${s}`);
    out[s.slice(0, eq)] = value;
  }
  return out;
}

function config(scenario: string | undefined, values: Record<string, unknown>): GameConfig {
  if (!scenario) fail("missing scenario");
  const player = (values.player as string | undefined) ?? "static";
  if (!PLAYER_NAMES.includes(player as PlayerName)) fail(`unknown player ${player}`);
  const cast = (values.cast as string | undefined) ?? "random";
  if (!["random", "quick-tempered", "gentle"].includes(cast)) fail(`unknown cast ${cast}`);
  const starvation = values.starvation as string | undefined;
  if (starvation !== undefined && !["workers-first", "hungriest-first"].includes(starvation)) fail(`unknown starvation rule ${starvation}`);
  const engineStage = values["engine-stage"] as string | undefined;
  const moveRachel = values["move-rachel"] as string | undefined;
  return {
    ...(moveRachel !== undefined ? { moveRachel: Number(moveRachel) } : {}),
    ...(engineStage !== undefined ? { stage: Number(engineStage) } : {}),
    scenario,
    cast: cast as CastFlavour,
    player: player as PlayerName,
    ...(starvation ? { starvation: starvation as Starvation } : {}),
  };
}

function main(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      seeds: { type: "string" },
      seed: { type: "string" },
      player: { type: "string" },
      cast: { type: "string" },
      starvation: { type: "string" },
      set: { type: "string", multiple: true },
      out: { type: "string" },
      why: { type: "boolean" },
      stage: { type: "string" },
      "engine-stage": { type: "string" },
      "move-rachel": { type: "string" },
      all: { type: "boolean" },
      suite: { type: "string" },
    },
  });
  const [command, scenario] = positionals;
  let content: Content = defaultContent();
  content = withOverrides(content, parseSets(values.set));

  switch (command) {
    case "sweep": {
      const cfg = config(scenario, values);
      const n = Number(values.seeds ?? "400");
      if (!Number.isInteger(n) || n < 1) fail("--seeds must be a positive whole number");
      const seeds = seedRange(0, n - 1);
      const runs = sweep(cfg, seeds, content);
      console.log(sweepReport(`${cfg.scenario} / ${cfg.cast} / ${cfg.player} / ${cfg.starvation ?? "workers-first"}`, runs));
      if (cfg.starvation === "hungriest-first") {
        const base = sweep({ ...cfg, starvation: "workers-first" }, seeds, content);
        console.log(sweepReport(`${cfg.scenario} / ${cfg.cast} / ${cfg.player} / workers-first (for comparison)`, base));
      }
      if (values.out) {
        mkdirSync(dirname(values.out), { recursive: true });
        writeFileSync(values.out, runs.map((r) => JSON.stringify(r)).join("\n") + "\n");
        console.log(`wrote ${runs.length} runs to ${values.out}`);
      }
      return 0;
    }
    case "log": {
      const cfg = config(scenario, values);
      const seed = Number(values.seed ?? "0");
      if (!Number.isInteger(seed) || seed < 0) fail("--seed must be a whole number ≥ 0");
      const { summary } = playRun(cfg, seed, content, (d) => console.log(dayReport(d.view, d.events, d.state, values.why ?? false)));
      console.log(`\nEnded: ${summary.ended} on day ${summary.day}, score ${summary.score.toFixed(1)}`);
      return 0;
    }
    case "check": {
      if ([values.stage !== undefined, values.all === true, values.suite !== undefined].filter(Boolean).length > 1) {
        fail("pass one of --stage N, --suite NAME or --all");
      }
      const stage = values.stage === undefined ? undefined : Number(values.stage);
      const targets =
        values.suite !== undefined
          ? suiteTargets(TARGETS, values.suite)
          : values.all || stage === undefined
            ? TARGETS
            : TARGETS.filter((t) => t.stage === stage);
      if (targets.length === 0) fail(values.suite !== undefined ? `no gates in suite ${values.suite}` : `no gates for stage ${stage}`);
      const results = evaluate(targets, content, (msg) => console.error(msg));
      console.log(gateReport(results));
      const failed = results.filter((r) => !r.passed && r.target.kind === "design");
      const warned = results.filter((r) => !r.passed && r.target.kind === "port");
      if (warned.length) console.log(`\n${warned.length} port check(s) outside their band: explain each before moving on.`);
      if (failed.length) {
        console.log(`${failed.length} design gate(s) failed.`);
        return 1;
      }
      console.log("All design gates passed.");
      return 0;
    }
    case "replay": {
      // `scenario` is the save file's path here.
      if (!scenario) fail("replay needs a save file: npm run sim -- replay runs/colony-run-123.json");
      let file;
      try {
        file = parseSave(readFileSync(scenario!, "utf8"));
      } catch (e) {
        fail(e instanceof Error ? e.message : String(e));
      }
      const run = file!;
      let state = createRun(run.scenario, content, run.seed, run.cast);
      const all: GameEvent[] = [];
      for (const orders of run.orders) {
        if (state.ended !== null) break;
        const r = step(state, orders, content, run.seed);
        state = r.state;
        all.push(...r.events);
        console.log(dayReport(playerView(state, r.events, content), r.events, state, values.why ?? false));
      }
      const f = fingerprint(state, all);
      const want = run.fingerprint;
      if (f.day !== want.day || f.food !== want.food || f.wood !== want.wood || f.eventsHash !== want.eventsHash) {
        console.warn(
          `\nWarning: the replay does not match the save (saved day ${want.day}, food ${want.food}, wood ${want.wood}; ` +
            `replayed day ${f.day}, food ${f.food}, wood ${f.wood}). The rules or content have changed since it was saved.`,
        );
      }
      if (state.ended !== null) {
        const rv = revealView(state, all, content);
        console.log(`\nEnded: ${rv.ended} on day ${rv.day}, score ${rv.score.total.toFixed(1)}`);
        const w = rv.weather;
        console.log(`Weather: ${w.stormDays} storm days (no fishing), ${w.rainDays} rainy days, ${w.wetNights} wet nights without a shelter`);
        for (const c of rv.colonists) console.log(`  ${c.standout}`);
      } else console.log(`\nIn progress: day ${state.day}.`);
      return 0;
    }
    default:
      fail(command ? `unknown command ${command}` : "missing command");
  }
  return 0;
}

process.exit(main(process.argv.slice(2)));
