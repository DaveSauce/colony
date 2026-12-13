# Colony

An island colony sim in which the economy and a hidden soap opera are one system. You assign work crews and rest
days; the colonists' hidden traits, grudges, friendships and romances decide how that plays out. The first slice is
the "barn spike": eight colonists must build a barn before they starve. The design is in
[docs/designs/barn_spike.md](docs/designs/barn_spike.md).

## Running it

```bash
npm install
npm test                 # lint, type-check, then unit and property tests
npm run sim -- sweep standard --seeds 2000 --player static
npm run sim -- log standard --seed 3 --player static --why
npm run check -- --stage 0
npm run dev              # web UI, with the developer "why" view
```

`npm run check` runs the gate table in `src/runner/targets.json`. Design gates must pass. Port checks compare
against the Python model (`docs/designs/spike_stage3.py`) and only warn; each warning must be explained. Since the camp-and-stakes changes (see the design doc), the port checks are retired and the gates describe the game's goals instead.

## Layout

*   `src/core`: the simulation. A pure `step(state, orders, content, seed)` made of 14 ordered steps.
*   `src/content`: traits, tuning numbers, names and text, as JSON checked with zod.
*   `src/runner`: the headless runner, scripted players and gates.
*   `src/web`: the React UI (stage 4).

## Rules for the core

*   No UI or platform code: no React, DOM, Node modules, or imports from `src/web` or `src/runner`.
*   No clock and no `Math.random`. All randomness comes from the keyed generator in `src/core/rng.ts`.
*   Only `Math.min`, `max`, `floor`, `round`, `abs` and `sqrt`, so every JavaScript engine gives the same run.

Lint enforces all three. `npm test` runs lint first.

## Build status

*   **Stage 0** (economy: storms, rest days, leisure spots, work, rationing, hunger, end check, score, runner): built.
*   **Stage 1** (strain, Surly, skipping work, disobeying, job complaints, mood lines, the detective's preference move): built.
*   **Stage 2** (grudges, friendships, cold shoulders, site debuffs, arguments, fights, scars, favours): built.
*   **Stage 3** (flirting, rejection, harassment, couples, affairs and their discovery, breakups, jealousy, the story
    labeler for the triangle scenario): built.
*   **Camp and stakes** (fresh fish and stores, rain, the drying rack and shelter, relationship and job stakes, new gates): built. `npx tsx experiments/camp.ts` compares players and structures.
*   **Stage 4** (the web UI: new run, site board, orders, digest, profiles, end-of-run reveal, autosaves, export and
    import, and the developer "why" view; `npm run sim -- replay <save.json>` replays an exported run): built.

`npm run sim -- sweep triangle --seeds 2000 --player static` prints the story-bucket chart; add `--move-rachel 5`
to move Rachel off Sally and Hector's crew on day 5.

`npm run sim -- sweep … --engine-stage N` turns off later systems, as the Python model's `stage` switch does. The
port checks use it, so each stage's rows stay comparable as later stages are added.
