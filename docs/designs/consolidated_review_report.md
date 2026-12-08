# Consolidated Review Report (round 2)

**Target:** `docs/designs/barn_spike.md`, revised 2026-12-07. FeatureRange L1–525, DetailedRange L526–1282.
**Mode:** consolidated (Stages 5 → 9, no checkpoints). GoldfishContext: linked files only.

| Stage | Report | Verdict |
| --- | --- | --- |
| 5 Initial zoom-out + catalyst | `zoom_out_report.md` | Revise: 11 Major, 4 Nit |
| 6 Comprehension | `comprehension_report.md` | 4 Major, 9 Nit; both ranges could be paraphrased |
| 7 Critic (design, structural, style) | `critic_report.md` | 17 Major, about 30 Nit |
| 8 Intermediate zoom-out | `intermediate_zoom_out_report.md` | Revise with a smaller change set: 7 Major, 5 Nit |
| 9 Readiness (IR, codebase, style) | `implementation_readiness_report.md` | **NOT READY: 2 Blocker**, about 30 Major after merging |

## Verdict: NOT READY, but close

The game design held up. No reviewer challenged these:
- the claim the spike tests;
- the 14-step day order;
- the levers;
- replay-only saves;
- random casts;
- runner first;
- the hybrid content/rules split.

Codebase-details checked every rule against `spike_stage3.py` and found nearly all of them ported faithfully.

**What blocks the build:**
1. **The cold-shoulder sign is reversed** from Python. I confirmed this against the source. It would quietly break the stage 2–3 gates.
2. **The rule and effect contract can't carry out the steps.** Rules that chain inside a step can't be expressed. Legal states (a colonist in two fights) throw. `FieldRef` is unfinished.

**Root problems behind most Majors** (Stage 8):
- (a) the port is gated at tight tolerances against Python models whose rules now differ;
- (b) a generic effect layer is left over from the rejected merge engine;
- (c) the clue layer (debuff, mood line) loses information, and the scripted detective depends on it;
- (d) the save version stamps are kept up by hand.

Fixing those four directly resolves about half of the raw findings. Stage 8 also recommends **dropping or narrowing** about a dozen recommendations from Stages 5–7 that would add process or scope without fixing a root problem (see "Recommended against").

## Decisions for the author

These touch decisions you already made, or are judgement calls:

1. **Gate philosophy (R3).** Should the Python-match rows become *port checks* (bug detectors, with a band of ±3 standard errors, where a miss triggers an investigation, not a target change), with only criteria (a), (c) and the detective's 5–10% band kept as hard *design gates* at 2,000 seeds? This rewords goal 10 and adjusts A5. The reviewers recommend yes.
2. **Python's clash sign (R1).** In `spike_stage3.py`, a hotter temper makes a colonist cold-shoulder *more*, but fight and argue *less* (`G − 2·temper ≥ 8`). The second is probably a bug in the Python model. Port it as is (the gate numbers depend on it), or fix it and re-measure?
3. **Risks & Mitigations (D-M7/St-M1).** You declined this last round (A31). The feature-spec standard says "must". Two options:
   - add at most 5 rows that point to existing mitigations;
   - keep it declined.
4. **Leisure spots (Stage 8 N4 / D-N2).** Colonists who rest on the same day currently bond as if together, but each draws a separate spot. Choose one:
   - put same-day resters at the same spot, which keeps the visible information truthful;
   - say that spots are cosmetic.

   The reviewers recommend the first.

### Author answers (2026-12-08)

1. **Gates:** the Python-match rows now warn instead of failing, and "matches" means a close band (Python ± 3 standard errors). Later improvements are expected to move them. Only criteria (a) and (c) are hard gates, run on 2,000 seeds. The detective's 5–10% band is a difficulty target that warns. **Applied** to goals 9–10, the build order, the non-functional requirements, the verification plan and the file 49 table.
2. **Temper sign:** a quick temper giving *fewer* incidents is a bug, in both the design (cold shoulders) and the Python models (fights and arguments). Drop "hot-headed" as a label and use "quick temper". **Applied now:**
   - one `heat(a, b) = g + 2·temper + 1.5·Surly` helper for cold shoulders, arguments and fights;
   - sign tests;
   - the Quick temper trait label, with a naming rule against heat and cold metaphors;
   - the `quick-tempered` cast;
   - the clash fix in `spike_grievance.py`, `spike_sites.py` and `spike_stage3.py`;
   - a dated note in `concepts_brief.md`;
   - the stage 2–3 gate numbers re-measured at 2,000 seeds. Fights rose from 13.5% to 38% of static runs, and the reorganizing gap from +7.3 to +9.4 pp. Criteria (a) and (c) still pass in Python.

   This closes R1.
3. **Risks & Mitigations:** the author decided to omit the table (it confirms the round-1 decision, A31). The project risks the reviewers named are covered elsewhere: flaky gates by the warning bands, Python drift by the deviations list, replay changes by the save prompt, and storage loss by export.
4. **Leisure spots are real.** Colonists who share a spot spend the day together, and colonists who dislike each other don't choose the same spot. More rest days cool people down, and the spots show the player who gets along. **Applied:**
   - a leisure-spot rule in attendance: a keyed order, a grudge at `g ≥ 3` closes a spot, and the colonist joins the spot with the highest bond, otherwise their tent;
   - bonding and flirting at leisure need the same shared spot;
   - an entry in the deviations list;
   - tests;
   - a line in Goal 5.

   **Rest days are 0–7 per week (author, 2026-12-08). Applied:**
   - a `restDays` weekday set on each colonist, in the orders and in `playerView`;
   - seven toggles in the web UI;
   - the default is still one day;
   - rest relief is −4 × (1 − Diligence), so it is large for lazy colonists, about zero for those who love to work, and averages Python's −2;
   - an entry in the deviations list;
   - off-day activities (art, full-time artists) added to Future Improvements.

## Action items

### 🔴 Blocker

- **R1. Fix the cold-shoulder sign.** Split `ladder` into:
  - `coldAt`: `G ≥ cold − temper·t − surly·s`;
  - `clashTop`: `G − temper·t − surly·s`, per decision 2.

  Add a unit test that pins the sign. *(IR-B1)*
- **R2. Replace the effect layer with one function per step.**
  - Each step file exports `run(snapshot, tune, rand) → { state, events }`. It computes each subject from the frozen snapshot, chains its own sub-rules with local values (rations → favours; flirt → response → harassment → couple; discovery → breakup; strain → complaint), and writes results in canonical ID order through a shared `clamp`.
  - Drop `Effect`, `FieldRef`, `applyEffects` and `kind`. Keep `registerRule` only as the index from rule ID to tuning block, and have `checkRegistry` check the IDs each step declares.
  - Fields written by several subjects use idempotent or max semantics: `benchedOn`, `scar`, `partner = null`. Stop checking an affair after its first discovery.
  - Add `rand(stream, …)`.
  - Add one sentence: a pair's own chain runs inside its rule, and other pairs see only the frozen input. List the effect across pairs under the frozen-input deviation.
  - Fix `strain-no-rest` so that it reads the updated `daysSinceRest`.
  - Reword L228 to "nobody gains from processing order".

  *(IR-B2, IR-M1, IR-M2, CD-B1, CD-B2, CD-M1, CD-M12, S9-B1, S9-B2, Z-M2, Z-N1, D-M1, ZO-2, ZO-3, St-N3, C5)*

### 🟡 Major

- **R3. Restructure the gates** (per decision 1).
  - **Design gates:** 2,000 seeds, and the (c) gap as a paired difference on the same seeds.
  - **Port checks:** re-measure once from `spike_stage3.py` with `stage` switches and `emergency_mode="move"`, so the stage 0–1 rows stop depending on `spike_econ_rationing`/`spike_strain`.
  - **`targets.json`:** give it a zod schema (`runs`, `metric: MetricId`, `compare`, `pass`) and a formula for each metric (Surly-days, fight runs, debuffed site-days, perish including timeout?).
  - **Gate table:** add a "Python expression" column, state the seed set `0..N−1`, and give the exact derivation of the stage 0 greedy count `g`.
  - **Non-functional requirements:** state 2,000 seeds and about 50 s per sweep.

  *(Z-M4, Z-M5, F1, D-M2, D-M3, Sy-N1, C7, IR-M6, CD-M6, CD-M7, CD-M8, CD-M9, S9-M12, ZO-1)*
- **R4. Whitelist the labeler.**
  - Count only Python's 11 `pe` kinds, with two or more actors and both of the first two in the trio.
  - Define the actor order for each type.
  - Add a test: a run with only `favour` and `couple` events among the trio is labelled "content".

  *(Z-M1, IR-M3, CD-M10, S9-M13)*
- **R5. Repair the clue layer.**
  - **Debuff:** a per-site cold-shoulder flag or count instead of the counterfactual `debuffPct`. The detective and the gate read the flag.
  - **Complaints:** add a persistent `grumbledAbout: JobId[]` to `playerView` and to Goal 5's visible list. The detective reads it.
  - **Detective move:** port Python L217–221 exactly: complainers in ID order; targets on the liked job, minus those known to dislike i's site job; minimum by (complained, ID); one swap; next complainer if there is no target.
  - **Mood-line text:** make L282 match the word table.
  - **Logs:** `sim log` prints the `playerView`.

  *(Z-M6, F2, F5, D-M4, C4, IR-M4, IR-M5, CD-M2, CD-M3, CD-M4, S9-M5, S9-M14, ZO-4, ZO-N3)*
- **R6. Specify the runner loop and how run parameters reach it.**
  - **Loop:** write it as pseudocode, where the first `player()` call sees the initial state and the loop stops when the run ends.
  - **Run parameters:** put `seed` and `cast` on `State`; give `createRun` and `replay` a `cast` argument; pass `seed` to players.
  - **Rush player:** name rush's fisher, and either port the daily re-pick or record a deviation.
  - **Day indexing:** day 0 comes first; `moveRachel(n)` uses the day after the increment and runs before the low-food move; score = `150 − 2·(endDay + 1)`.
  - **Initial values:** state them in `createRun`.
  - **Fairness test:** add a test-only `opts.order` hook.

  *(IR-M6, IR-M7, IR-N1, CD-M5, CD-M14, CD-M15, CD-M16, S9-M16, S9-M17, C11)*
- **R7. Replace both version stamps with a replay fingerprint.**
  - The save stores `{format, seed, scenario, cast, orders[], fingerprint}`, where the fingerprint is `day`, `food`, `wood` and an FNV hash of the event log.
  - On load, replay and compare: a mismatch or an early end shows the existing prompt; a throw offers discard. `sim replay` warns on a mismatch.
  - Drop `contentVersion`, `RULES_VERSION` and `checkVersions`.

  *(ZO-5, F3, Z-N3, D-N6, S9-M9, part of D-M7)*
- **R8. Name one source of truth.**
  - Add the rule "Python wins unless a deviation is listed".
  - Fix the two drifts: couple-apart uses Python's `did`; jealousy counts rejections only from q to x.
  - Use one key per constant: drop `economy.need` or `ration.need`, and the `ladder` or the per-rule levels; read `startFood`; add `strain-grudge.threshold` and `strain-no-rest.gritBase`; name the `/24`.

  *(Z-M3(a), C9, C10, IR-N3, CD-M13, S9-M3, S9-M4, ZO-6)*
- **R9. Define mood selection.**
  - grievance = `max_o g`;
  - bond = the partner's bond, otherwise the maximum;
  - compare raw values against the floors, with ties broken by kind order and then by lower target ID;
  - the strain sub-kind is part of the target;
  - one template per key;
  - enumerate the significant-event set once;
  - make the persistence test match the spec.

  *(IR-M8, S9-M2, S9-M7)*
- **R10. Make the lint config work.**
  - Use the typescript-eslint parser, a `files: ["**/*.{ts,tsx}"]` glob and `ignores`.
  - Exempt `src/web/dev/**` from the `State` ban.
  - Ban bare `crypto`, `os`, `util`, `performance` and `globalThis`.
  - Add a selector for computed `Math` access.

  *(IR-M10, CD-M11)*
- **R11. Close the content schemas.**
  - `scenarios.json` holds declarative overrides only.
  - Give the `text.json` key tree.
  - Allow `{cause}` and `{trait}` only in reveal templates.
  - List the `cause` keys for each rule.

  *(IR-M9)*
- **R12. Fill in the missing definitions.**
  - a glossary of six terms in the Overview: Surly, cold shoulder, favour, benched, scar, short-day streak;
  - a null preference dislikes no job (Python L27);
  - condition precedence: disabled > weak > hungry > fine;
  - the event sort order;
  - "mutual bond" (min or sum), plus de-duplicating flirts made in both directions;
  - which `PairKey` stores rejections;
  - the cooldown boundary and the `pick` index;
  - the triangle names excluded from the random draw, with `crew` carrying `{id, name}`.

  *(Sy-M1, C2, C3, ZO-N5, S9-M6, S9-M8, S9-M10, S9-M11, S9-M15, CD-M17, D-N3)*
- **R13. Replace "file N" with paths everywhere.** This fixes L101 (should point to 51), L317 (to 50) and L686 (to 43). *(C1, St-M2, Sy-M2, S9-M1, ZO-N1)*
- **R14. Narrow the lever and leak checks.**
  - Run one `--starvation hungriest-first` sweep comparison, and move the rest-day comparison to Open Questions.
  - Write a test that scans the play-time sections of `text.json` for trait and pressure stems.
  - Reword "checks mechanically" as "guards against leaks".

  *(D-M5, D-M6, ZO-7)*
- **R15. Verification.**
  - Point criterion (b) to its playtest protocol.
  - Use triangle seeds for the playtest.
  - Give a pass criterion for the manual playtest (V1).
  - Give the timing and pair direction for (b) (V2).
  - Give precise wording for "streams independent" and "±1%", and the full clamp list (V3).
  - From stage 1, read logs without `--why` as an early human check.

  *(Sy-M5, C12, S9-V1–V3, Z-M7 item 1)*
- **R16. Fix the wording errors.**
  - L94: "Hector's preferred type matches both Sally's and Rachel's" (Sy-M3).
  - Fix the garbled CUJ 1 sentence at L154 (Sy-M4).
  - State "milliseconds" as an estimate (Sy-M6).
- **R17. Fix the Alternatives selectively.** Link analyses only where one exists, and fix the trade-off wording of Alternatives I and K. *(St-M3, narrowed)*

### 🟢 Nit

- **N-a. Rule details:**
  - "working today" includes colonists working alone;
  - `Today.skipped` includes benched colonists;
  - `affair` requires "not already";
  - `Pair.flirted` direction;
  - tie-breaks for greedy order, favours and `quoteKey`;
  - the hungriest-first key compared with the econ model;
  - canonical (min, max) RNG keys for pairs;
  - the greedy colonist with fewer than 3 food left;
  - the barn condition is wood ≥ 100.

  *(D-N3, D-N4, D-N6, IR-N8, CD nits)*
- **N-b. Randomness:**
  - the `draw` indices (`randInt` = 0, `sr` = 1);
  - wood uses the fish stream;
  - the `randInt` formula;
  - the cast-draw day;
  - `pick` and `runStep` need the seed.

  *(IR-N4, CD nits)*
- **N-c. Detective and rush:**
  - define `day − lastSwap < 2`;
  - skip the swap when the partner site is empty, while still advancing the pointer;
  - swaps keep crew positions.

  *(IR-N9, CD nits)*
- **N-d. Environment:**
  - `engines.node ≥ 20`;
  - pin `@vitejs/plugin-react@^4` and `@types/node@^20`;
  - add `vite.config.ts` to the tsconfig;
  - say how JSON is imported under `tsx`;
  - add `__pycache__/` to `.gitignore`.

  *(IR-N11, CD nits)*
- **N-e. Tests:**
  - cover castgen/init, digest, the low-food move and return, and the day cap;
  - name each step's test file and the bad-content fixtures;
  - `views.test` at stage 0 tests the stage 1 mood table;
  - stage 0 has no social tuning for the determinism check.

  *(IR-N10)*
- **N-f. Formats:**
  - the JSONL `--out` shape;
  - the web move control and how rest days are shown;
  - localStorage order;
  - Rachel drama 39% against a bucket sum of 40% (rounding);
  - why the stage 0 rush figure differs from the brief.

  *(IR-N12, CD nits, S9 nits)*
- **N-g. Structure:**
  - the Goals numbering and pseudo-headings;
  - the data-flow fence;
  - Open Questions sits next to Future Improvements;
  - Additional Resources should list the review reports;
  - link Ensemble Engine and Comme il Faut;
  - rename the "content" bucket so it doesn't collide with the content layer;
  - "every ECMAScript-conformant engine".

  *(St-N2, St-N4, St-N6, St-N8, C13, Sy-N8, selected Sy-N)*
- **N-h. Decision 1 follow-up:**
  - settle "other" as one of criterion (a)'s three buckets before Stage 3 (D-N1);
  - a debuff glossary entry, after R5 (ZO-N2).

## Recommended against (dropped or deferred)

| Raw finding | Ruling | Why (Stage 8) |
| --- | --- | --- |
| D-M3: port every deviation into Python | Drop | It means writing the simulation twice. R3's port checks plus `log --why` investigation cover it. |
| Z-M4: bands from disjoint seed blocks | Drop | The binomial ±3 SE is enough. |
| Z-M3(b): cut the rule prose to a table | Drop | Prose is needed for the frozen-input semantics. R8 takes option (a). |
| D-M1: sub-steps 8a–8d | Drop | Each pair's chain is already inside its rule. R2 handles the throws. |
| D-M4's alternative (complaint refreshes the mood line) | Drop | R5's `grumbledAbout` replaces it. |
| Z-M7 items 2–3 (mood-line metric, second detective) | Drop | Not needed once the detective doesn't parse text. |
| F3: stored content diffs and truncation | Drop | R7's fingerprint covers it. |
| F4: rotating ID tie-break | Drop | It adds a deviation. L228 is reworded instead (R2). |
| D-M5: rest-day comparison | Defer to Open Questions | No player varies rest days; it would be new scope. |
| D-M6: lemma deny-list, rendering every template | Narrow | R14's stem scan. |
| St-M4: one rejection-label form | Drop | Cosmetic. |
| St-M3: relabel all 20 Alternatives | Narrow | R17. |
| Sy-M6: gate each performance claim | Narrow | R16 restates it as an estimate. |
| Most Sy-N1–N17 | Drop | Only the ones that change meaning are kept (N-g). |
| D-M7/St-M1: Risks table | Author decision 3 | — |

## Traceability matrix

| Raw finding | Action |
| --- | --- |
| **Stage 5** | |
| Z-M1 | R4 |
| Z-M2 | R2 |
| Z-M3 | R8 for (a); (b) dropped |
| Z-M4 | R3; the disjoint blocks dropped |
| Z-M5 | R3 |
| Z-M6 | R5 |
| Z-M7 | R15 for item 1; items 2–3 dropped |
| Z-N1 | R2 |
| Z-N2 | N-g (optional: keep IDs as TypeScript constants) |
| Z-N3 | R7 |
| F1 | R3 |
| F2 | R5 |
| F3 | R7 |
| F4 | Dropped (R2 rewording) |
| F5 | R5 |
| **Stage 6** | |
| C1 | R13 |
| C2 | R12 |
| C3 | R12 |
| C4 | R5 |
| C5 | R2 |
| C6 | R8 (`/24`); R12 |
| C7 | R3 |
| C8 | R12 (glossary) |
| C9 | R8 |
| C10 | R8 |
| C11 | R6 |
| C12 | R15 |
| C13 | N-g |
| **Stage 7** | |
| D-M1 | R2; sub-steps dropped |
| D-M2 | R3 |
| D-M3 | R3; the Python port dropped |
| D-M4 | R5 |
| D-M5 | R14 |
| D-M6 | R14 |
| D-M7/St-M1 | Decision 3; R7 |
| St-M2 | R13 |
| St-M3 | R17 |
| St-M4 | Dropped |
| Sy-M1 | R12 |
| Sy-M2 | R13 |
| Sy-M3 | R16 |
| Sy-M4 | R16 |
| Sy-M5 | R15 |
| Sy-M6 | R16 |
| D-N1 | N-h |
| D-N2 | Decision 4 |
| D-N3 | N-a; R12 |
| D-N4 | N-a |
| D-N6 | N-a; R7 |
| St-N2 to St-N8 | N-g; St-N3 → R2 |
| Sy-N1 | R3 |
| Sy-N2 to Sy-N17 | N-g (selected); the rest dropped |
| **Stage 8** | |
| ZO-1 | R3; Decision 1 |
| ZO-2 | R2 |
| ZO-3 | R2 |
| ZO-4 | R5 |
| ZO-5 | R7 |
| ZO-6 | R8; R2 |
| ZO-7 | R14; R16; R17; dropped items |
| ZO-N1 | R13 |
| ZO-N2 | N-h |
| ZO-N3 | R5 |
| ZO-N4 | Decision 4 |
| ZO-N5 | R12 |
| **Stage 9: implementation readiness** | |
| IR-B1 | R1; Decision 2 |
| IR-B2 | R2 |
| IR-M1 | R2 |
| IR-M2 | R2 |
| IR-M3 | R4 |
| IR-M4 | R5 |
| IR-M5 | R5 |
| IR-M6 | R3; R6 |
| IR-M7 | R6 |
| IR-M8 | R9 |
| IR-M9 | R11 |
| IR-M10 | R10 |
| IR-N1 | R6 |
| IR-N2 | R13 |
| IR-N3 | R8 |
| IR-N4 | N-b |
| IR-N5 and IR-N6 | R8 (drifts) |
| IR-N7 | R9 |
| IR-N8 | N-a; R12 |
| IR-N9 | N-c |
| IR-N10 | N-e |
| IR-N11 | R10; N-d |
| IR-N12 | N-f |
| **Stage 9: codebase details** | |
| CD-B1 | R2 |
| CD-B2 | R2 |
| CD-M1 | R2 |
| CD-M2 | R5 |
| CD-M3 | R5 |
| CD-M4 | R5 |
| CD-M5 | R6 |
| CD-M6 | R3 |
| CD-M7 | R3 |
| CD-M8 | R3 |
| CD-M9 | R3 |
| CD-M10 | R4 |
| CD-M11 | R10 |
| CD-M12 | R2 |
| CD-M13 | R8 |
| CD-M14 | R6 |
| CD-M15 | R6 |
| CD-M16 | R6 |
| CD-M17 | R12 |
| CD nits | N-a to N-f |
| **Stage 9: style** | |
| S9-B1 | R2 |
| S9-B2 | R2 |
| S9-M1 | R13 |
| S9-M2 | R9 |
| S9-M3 | R8 |
| S9-M4 | R8 |
| S9-M5 | R5 |
| S9-M6 | R12 |
| S9-M7 | R9 |
| S9-M8 | R12 |
| S9-M9 | R7 |
| S9-M10 | R12 |
| S9-M11 | R12 |
| S9-M12 | R3 |
| S9-M13 | R4 |
| S9-M14 | R5 |
| S9-M15 | R12 |
| S9-M16 | R6 |
| S9-M17 | R6 |
| S9-V1 to S9-V3 | R15 |
| S9 nits | N-a to N-g |

## Suggested next step
Run `/egm-resolve docs/designs/barn_spike.md` against this report. Answer decisions 1–4 first. R1 and R2 change the core contract, so apply them before the other items.
