# Stage 9: Implementation Readiness Test (round 2)

**Target:** `docs/designs/barn_spike.md`, DetailedRange L526–1282, plus GoldfishContext.
**Mode:** uninterrupted, single pass, direct dispatch.

| Reviewer | Standard | Verdict |
| --- | --- | --- |
| `egm-implementation-readiness` (IR) | `implementation-readiness-standard` | NOT READY: 2 Blocker, 10 Major, 12 Nit |
| `egm-codebase-details` (CD) | `implementation-readiness-standard` | NOT READY: 2 Blocker, 17 Major, about 20 Nit |
| `egm-style` (S9) | none | 2 Blocker, 17 Major, 3 Verification, about 21 Nit |

**What landed from round 1:**
- the stage 0 targets;
- the triangle overlay;
- the constants table;
- the hunger state machine;
- rationing and favours;
- the end-check order and the score cap;
- tsconfig, lint and `Math.imul`;
- the RNG `draw` key;
- the stage column;
- the labeler's precedence.

CD checked rule by rule against `spike_stage3.py`. These match: storm, attendance, work multipliers, rationing, favour, every grievance and bond rule, clashes, flirting, affairs, discovery, breakup, jealousy, hunger, strain, end checks, the rest-day formula, crew split, cast ranges, score and low-food move. The toolchain claims (Vitest `defineConfig`, `parseArgs`, esquery selectors, the dev-tools dynamic import) are valid.

**Round-1 fixes that didn't fully land:**
- **R3/A16 (cold-shoulder formula):** the sign was reversed (B1).
- **R6 (sorted sums):** the sort key has no subject (M2).
- **R9/A7 (detective):** the preference-move filter is missing (M5).
- **R24/A17 (labeler):** there is no event whitelist (M4).
- **R23/A23 (`State` kept out of components):** this conflicts with `WhyView` (M12).

Findings raised by more than one reviewer are merged below, with sources in brackets.

## Blocker

### B1. The cold-shoulder threshold has the wrong sign [IR-B1]
**Where:** file 14 `ladder` (L698), file 30 cold-shoulder (L855), file 43 (L1024).

Python (`spike_stage3.py` L77) fires a cold shoulder when `G ≥ 4 − 2·temper − 1.5·surly`, so a hotter, Surly colonist cold-shoulders more readily, with a threshold between 0.5 and 4. The doc's shared `ladder` gives `G − 2·temper − 1.5·surly ≥ 4`, a threshold between 4 and 7.5. Cold shoulders, debuffs, detective swaps and the `cold` events in two buckets would all become much rarer. This breaks the stage 2 and 3 gates. *I checked this against the Python source and it is confirmed.*

The clash rule (L121) uses `G − 2t − 1.5s ≥ 8`, so in Python a hotter temper fights *less*. That is probably a bug in the Python model.

**Fix:**
- Split the helper into `coldAt` and `clashTop`, with the Python signs.
- Add a unit test that pins the sign (temper 1, Surly, G = 0.5 → the cold shoulder fires).
- Decide whether to port the clash sign as is, or list it as an intentional deviation and re-measure. Either way, don't leave it unstated.

### B2. The rule and effect contract can't carry out the steps [IR-B2, IR-M1, CD-B1, CD-B2, CD-M1, S9-B1; also Z-M2, D-M1]
**Where:** L181, L228–240, L255; file 10 `Effect`/`FieldRef` (L649–652); file 13 `registerRule` (L684–686); file 15 (L701–709); file 16 (L716–719); files 29–38.

**Chained rules inside a step** need same-step results, which frozen input forbids:
- **step 4:** the debuff needs actual and counterfactual output; cold shoulder is a multiplier, not an effect;
- **step 5:** a favour needs today's rations;
- **step 6:** `grievance-scale` multiplies a sum;
- **step 8:** flirt → accept or reject → harassment count → couple or affair on today's +1 bond;
- **step 9:** a breakup needs that day's discovery;
- **step 12:** `strain-no-rest` reads the updated `daysSinceRest` (frozen is one day off), and `job-complaint` reads this step's strain.

`checkRegistry` requires a function for blocks that have none (`grievance-scale`, `cold-shoulder`, `site-debuff`, `bond-fade`, `flirt-accepted`, `breakup`).

**A second set throws on legal states:**
- a colonist in two fights → two `benchedOn` sets, so the required test at L1239 can't pass;
- two affairs of one partner discovered on the same day → two `partner`/`scar`/`lastBreakup` sets;
- more than one complaint path.

**`FieldRef` is unfinished** (it ends in "…"). Nothing addresses:
- `affairs` (a list);
- `crews`;
- `Today.*`;
- `stormDaysLeft`, `ended`;
- `partner`, `lastBreakup`, `mood`.

The order of mixed set and add is undefined. `Snapshot.rand` has no stream parameter (also CD-M12).

**Fix (all three reviewers converge):**
- **One function per step.** Each step file exports `run(snap, tune) → { effects, events }`, which computes its sub-rules in the written order with local intermediate values, all derived from the frozen snapshot.
- **Rule IDs.** They become tuning namespaces plus `rule` labels on effects and events. `checkRegistry` checks the IDs each step declares.
- **Fairness.** Restate it as "no colonist sees another colonist's same-step result, except through the step's documented chain".
- **Sets.** Identical repeated sets are allowed, or add an idempotent `max` op for `benchedOn`, `scar` and fight grievance. Stop checking an affair after its first discovery, as Python does with `break`.
- **Field coverage.** Complete the `FieldRef` union. Add `insert`/`remove` for `affairs`, or store `inAffair` on the pair (Z-M2). Let steps write `Today` directly.
- **Ordering.** Within a field: sets, then the sorted adds, then the clamp.
- **Randomness.** Use `rand(stream, ruleId, a, b, draw)`.

## Major

### M1. Wrong cross-references and two `registerRule` signatures [S9-M1, IR-N2, CD-Nit; also C1, St-M2]
- L101 "file 47" should be file 51.
- L317 "file 45" should be file 50.
- L686 "file 38" should be file 43.
- L255 and L684 give different `registerRule` signatures.

### M2. The sort key for adds is too weak for the fairness test [IR-M2]
`Effect` has no subject, so same-rule adds to one field sum in processing order.

**Fix:** add `subject: string` and sort by (rule, subject, value).

### M3. Duplicate and hard-coded tuning [S9-M3, S9-M4, CD-M13, IR-N3; also C9]
**Duplicates:**
- `economy.need` and `ration.need`;
- `ladder.argue`/`fight` and `argue.level`/`fight.level`;
- the global `surly` and work-output's 0.75.

**Hard-coded:**
- `startFood` (file 17);
- strain-no-rest's 1.5;
- the grudge threshold 4;
- `/24` in the score.

**Fix:** one key per constant, with its readers listed. Add `strain-grudge.threshold` and `strain-no-rest.gritBase`.

### M4. The labeler counts events Python never recorded [IR-M3, CD-M10; also Z-M1]
**Fix:**
- Whitelist Python's 11 `pe` kinds.
- Require at least 2 actors, both in the trio.
- Define the actor order for each type (`[p, x, y]` for `discovered`, `[p, x]` for `breakup`).
- Test that a run with only `favour` and `couple` events labels as "content".

*Also from S9-M13:* define the scope of "among the three" and of "any breakup".

### M5. The detective's clue and preference move differ from Python [IR-M4, CD-M2, CD-M3, S9-M14; also D-M4, F2, C4]
**The clue.** The strain line is lossy, and L282 and L755 define it two ways: the first can name a *liked* job. The clue is free text the player would have to parse.

**The preference move.**
- It doesn't port Python's target filter (it excludes targets known to dislike i's site job).
- It doesn't port Python's "next complainer if no target".
- The candidate ordering is ambiguous.

**Fix:**
- Make L282 match the table.
- Add a structured, persistent `complaint: JobId | null` (or `grumbledAbout`) to `PlayerView.colonists[]`.
- Port Python's loop exactly: complainers in ID order; targets on the liked job, excluding those known to dislike i's site; minimum by (complained, ID); stop after one swap.
- Or list the gap as a deviation and re-measure.

### M6. The site debuff doesn't match Python's flag [IR-M5, CD-M4, S9-M5; also Z-M6]
- `debuffPct` is 0 when rounding hides the 0.9 factor.
- It is 0 ÷ 0 on storm days.
- "Debuffed site-day" is undefined.

**Fix:**
- Add a boolean `debuffed` (or `coldSite`) to `Today` and `PlayerView.sites[]`.
- The detective and the gate read the boolean.
- `debuffPct` = 0 when output without the cold shoulder is 0; it is for display only.

### M7. The gate table can't be built as written [IR-M6, CD-M6, CD-M7, CD-M9, S9-M12; also Z-M4, Z-M5, F1, D-M2]
**`targets.json` has no grammar** for metrics or pass checks. It can't express:
- ratios and differences;
- per-bucket references;
- `moveRachel` rows.

**Undefined metrics:**
- Surly-days (Python counts after the strain update, over all colonists);
- fight runs;
- whether a timeout counts as perishing.

**Python calls missing:**
- the triangle rows give no call, and `histogram()` defaults to `start=96` with mode `job`;
- stage 0's greedy count `g` can't be re-derived per seed.

The seed count and seed set are unstated. The detective and gap rows sit within about 1 SE (CD-M8).

**Fix:**
- A zod schema: `{ id, stage, runs: {…}, metric: MetricId, compare?: {a, b, op}, pass: {range | min | max | ref+tol} }`, with a formula for each metric.
- A "Python expression" column with the full call and counter.
- The exact derivation of `g`.
- Seeds `0..N−1`, with N sized from the standard error (see the consolidated report).

### M8. The runner loop and player hooks are unspecified [IR-M6, CD-M5, CD-M16, S9-M16, S9-M17; also C11]
**Unspecified:**
- whether the player is called before day 0 (rush needs its crews on day 0);
- which events the player sees;
- the stop condition;
- which colonist rush uses as its fisher.

Rush's fixed `fish1` fisher rests 1 day in 7. Python re-picks from non-resters, so this is a systematic gap that ±5 pp can't absorb. The fairness test has no hook to shuffle the order.

**Fix:**
- Write the loop as pseudocode; the first `player()` call sees the initial state.
- Name rush's fisher, and either port the rotation or record the deviation.
- Add a test-only `opts.order` to `step()`.

### M9. Run parameters aren't threaded through [IR-M7, CD-M14]
- `State` has no `seed`, so `digest` and the players can't draw.
- `--cast hothead|gentle` can't reach `createRun`, `replay` or `SaveFile`.

**Fix:** put `seed` and `cast` on `State`; give `createRun` and `replay` a `cast` argument that defaults to `"random"`; pass `seed` to the players.

### M10. Day indexing is off by one [CD-M15, IR-N1]
- `moveRachel` "at the end of day 5" means `d = 5`, but Python's is `d + 1 == 5`.
- The score's `2·day` must run after the increment.
- Python moves Rachel before the low-food move.

**Fix:**
- Day 0 is the first day.
- Define `moveRachel(n)` against the post-increment day, and state that it runs before the low-food move.
- Score = `150 − 2·(endDay + 1)`.
- State the initial values in `createRun`.

### M11. Mood selection is ambiguous [IR-M8, S9-M7, S9-M2]
**Undefined:**
- the grievance and bond pressure values;
- whether "largest above floor" means raw or excess;
- the target of a strain line;
- "significant event";
- persistence (and the test disagrees with the spec).

**Fix:**
- Grievance = `max_o g`; bond = the partner's bond, else the maximum.
- Compare raw values against the floors; ties go by kind order, then lower target ID.
- The strain sub-kind is part of the target.
- One template per key.
- Enumerate the significant-event set once.

### M12. The lint config may lint nothing, and it blocks `WhyView` [CD-M11, IR-M10, S9-Nit]
**The parser.** There is no typescript-eslint parser and no `files` glob, so ESLint 9 skips `.ts` and `.tsx` files.

**The `State` ban.** It blocks `src/web/dev/WhyView.tsx`.

**Gaps:**
- the `node:*` pattern misses bare `crypto`, `os` and `util`;
- `crypto`, `performance` and `globalThis` aren't banned;
- `Math["random"]` computed access isn't caught.

**Fix:**
- `tseslint.config(...recommended, { files: ["**/*.{ts,tsx}"] })`, with `ignores: ["dist", "runs"]`.
- Exempt `src/web/dev/**`.
- Extend the banned globals and the import patterns.
- Add a computed `Math` selector.

### M13. The content schemas and reveal templates are open [IR-M9]
**Fix:**
- `scenarios.json` holds declarative overrides only (names, types, the `likesTypeRoll`, partners, `crewRule`), with the algorithms in `init.ts`.
- Give the `text.json` key tree.
- Allow `{cause}` and `{trait}` in reveal templates only.
- List each rule's `cause` keys.

### M14. Smaller definitions an implementer would have to invent [S9-M6, S9-M8, S9-M9, S9-M10, S9-M11, S9-M15, CD-M17]
- **Event sort order** (M6).
- **Condition precedence** (M8): disabled > weak > hungry > fine.
- **`RULES_VERSION`** (M9): its source and when to bump it. (Z-N3 suggests an automatic build ID.)
- **Couples** (M10): "mutual bond" (min or sum?), de-duplicating a pair that flirts in both directions on the same day, and the tie-break.
- **Rejections** (M11): which `PairKey` stores a rejection.
- **Cooldowns** (M15): the cooldown boundary (`day − last < n`), and the mapping from `pick` to an index.
- **Names** (CD-M17): triangle names can collide with the random names. Exclude the three fixed names, and make `crew`/`present` carry `{id, name}`.

## Verification [S9-V1–V3]
- **V1.** The manual playtest has no pass criterion.
- **V2.** The timing of the criterion (b) check and its pair direction.
- **V3.** "Streams independent" and "±1%" need precise wording, and the clamping list must be complete.

## Nit (merged)
**Setup and environment:**
- the Create/Modify heading;
- the `State`-import lint mechanism (`importNames`/`group`);
- FNV byte encoding;
- the gentle cast ranges;
- `engines.node ≥ 20`;
- pins for `@vitejs/plugin-react@^4` and `@types/node@^20`;
- `vite.config.ts` missing from the tsconfig;
- JSON imports under `tsx`;
- `__pycache__/` in `.gitignore`.

**Randomness and tie-breaks:**
- the `pick` key omits `seed`;
- `runStep` lacks content and seed;
- the fish-stream keys and `draw` indices (`randInt` = 0, `sr` = 1, wood uses the fish stream);
- the `randInt` formula;
- the `day` value for cast draws;
- the greedy tie-break;
- the `quoteKey` tie-break;
- the hungriest-first key against the econ model's `(−short, −state, i)` (L349 says Python had none, but the econ model does).

**Rule details:**
- "working today" includes colonists working alone;
- couple-apart uses Python's `did`;
- the direction of `Pair.flirted` (rejections only q→x);
- `Today.skipped` includes benched colonists;
- `affair` requires "not already an affair";
- the bond rule details;
- the warmth key name.

**Detective:**
- advance the pointer when the partner site is empty;
- swaps keep crew positions.

**Content and output:**
- `contentVersion` uses canonical JSON;
- `rachelMutual`'s file;
- the tolerance sentence at L1092;
- the JSONL `--out` format;
- the localStorage order;
- the pressure-name deny-list;
- the template test also scans mood lines and profile quotes;
- whether `favour` emits an event;
- the web move control and the rest-day display.

**Tests:**
- add tests for castgen/init, digest, the low-food move and return, and the day cap;
- name each step's test file;
- name the bad-content fixtures;
- `views.test` at stage 0 tests the stage 1 mood table;
- the stage 0 "social tuning" determinism check has no social tuning to change.

**Numbers:**
- Rachel drama is 39% against a bucket sum of 40% (rounding);
- note why the stage 0 rush figure (40%) differs from the brief's "almost never fails".
