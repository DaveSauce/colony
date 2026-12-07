# Consolidated Review Report: `barn_spike.md`

**Target:** `docs/designs/barn_spike.md` (1049 lines). FeatureRange L1–466, DetailedRange L467–1049.
**Mode:** Consolidated report, all five stages run without stopping, no resolution pass. The document has not been edited.
**GoldfishContext:** `concepts_brief.md`, the 9 `spike_*.py` models, `docs/brainstorm-input.md`, `docs/paper-notes.md`. No other context was added.

## Stage reports

| Stage | Report | Reviewers | Status |
| --- | --- | --- | --- |
| 5 Initial Zoom Out | [zoom_out_report.md](zoom_out_report.md) | zoom-out, inventive-catalyst | completed |
| 6 Comprehension | [comprehension_report.md](comprehension_report.md) | comprehension | completed |
| 7 Critic | [critic_report.md](critic_report.md) | design, structural, style | completed |
| 8 Intermediate Zoom Out | [intermediate_zoom_out_report.md](intermediate_zoom_out_report.md) | zoom-out | completed |
| 9 Implementation Readiness | [implementation_readiness_report.md](implementation_readiness_report.md) | implementation-readiness, codebase-details, style | completed |

Every reviewer ran. None failed.

## Verdict

**Not ready to build.** All nine reviewers agree on three points:

1. **The document claims to port `spike_stage3.py` but often differs from it without saying so.** There are about 25 rule-level differences. Gates calibrated on the Python numbers will therefore fail, or pass for the wrong reasons.
2. **Several stage gates cannot pass by design, or cannot be measured.** Stage 0 targets come from the wrong model. Criterion (c) has no numbers. The 400-seed spread in criterion (a) assumes random traits, but the plan pins them.
3. **The frozen-snapshot, delta and merge engine creates most of the remaining problems.** These include phase-order contradictions, float sums whose result depends on order, unworkable output multipliers and a growing list of merge rules.

The scaffolding, the pure step function, the named random streams, `playerView` as the only interface to the UI, building the runner before the UI, and the staged gates all held up under review. Keep them.

**Scope warning (Stage 8):** if you apply every fix from Stages 6–7 literally, the spec roughly doubles in length and hardens machinery that Stage 5 recommended removing. The task list below follows Stage 8's reduced set, plus the Stage 9 findings that hold under either engine choice.

---

## Decisions for the author (settle these first; each one removes several tasks)

| # | Decision | Recommendation | Findings it settles |
| --- | --- | --- | --- |
| D1 | Phase engine: keep the frozen snapshot with deltas and merges, or use ordered sub-steps applied to all colonists at once (close to rejected Alternative A)? | Ordered sub-steps in `spike_stage3.py`'s day order, applied to all colonists at once within each step. This keeps fairness between colonists. | S5 B1, M5, C1, C3; S7 K8, K13; S9 R3, R6, R14–R16, R19 |
| D2 | Saves: snapshot plus `RULES_VERSION`, or replay only? | Replay only: `{seed, scenario, contentVersion, orders[]}`. | S5 M4, C6, N7; S7 K4, K21; S9 R18 |
| D3 | Cast: fixed named traits, or random traits for each seed? | Fixed names with traits from `randomCast(seed)` in both the runner and the web build. Rachel's attraction is a 50% roll. | S5 B2, M7; S6 #2; S7 K1; S9 R2 |
| D4 | Emergency fishing below 48 food: an engine rule, or player behaviour? | Player behaviour shared by all three scripted players. This keeps "three levers" true. | S5 C4; S7 K2; S9 R9 |
| D5 | Show leisure spots on workdays? This reveals who skipped. | Either hide them, or accept the leak and record it as a deliberate difference from the model. | S7 K17 |
| D6 | Constants: the document as a third copy, or `spike_stage3.py` as the default? | "Unstated constants are the `spike_stage3.py` values; `tuning.json` is the single source." The document lists only deliberate deviations. | S5 M1, M6; S6 #4, #19; S9 R4 |

---

## Prioritized action items

### 🔴 Blockers

| ID | Action | Where |
| --- | --- | --- |
| A1 | Settle D1. Rewrite "The day: phases" and the rule files as ordered sub-steps. Delete `merge.ts` claims, the path-string `Delta`, and the shuffle test. Keep the determinism test. *If frozen phases stay:* sort deltas before summing, combine the output multipliers into one `work-output` rule, list every exclusive outcome, and fix the phase order of jealousy and social output. | L192–220; files 9, 14, 26–36, 59, 60 |
| A2 | Settle D3. Define `triangle` exactly as in Python. State that criterion (a) uses random casts. Remove the false "named cast in `spike_stage3.py`" claim. | L82–87, 122, 154, 461; files 40, 41, 44, 49 |
| A3 | Settle D4. Put the starting crews (5 fishers, 3 wood) in `scenarios.json`. | L63–66, 196–203; files 41, 45 |
| A4 | Take the Stage 0 targets from `spike_econ_rationing.py` at `start=120, storm_max=2`. Move the Analysis 21 numbers to Stage 3. Give the exact Python call and the `start=120` setting for the Stage 1–2 reruns. | L296; file 49, L900–901 |
| A5 | Add a gate table to file 49 with these columns: scenario, cast, player, seeds, metric formula, pass range. Use ±5 pp everywhere. Criterion (c): static perish rate ≥ detective + 5 pp, and moving Rachel by day 5 shifts at least one bucket by ≥ 10 pp. Accept (c), or move it to Open Questions. | L89–95, 287, 292; file 49, L1040 |
| A6 | Port each rule's constants and conditions, or mark them *new guess*. See the table in S9 R4: argue, fight, flirt (including both partners resting), accept and reject, harassment, affair, discovery, breakup. | files 33–35, 38 |
| A7 | Port the scripted players from `run()`. Rush is 1 fisher with reserve 0. Detective: move a colonist with a revealed preference, then swap one colonist at a time with a 2-day cooldown. Rest days are fixed. Remove "rests strained colonists". | L282–285; file 45 |
| A8 | RNG: give each draw within a rule its own key or a `draw` index. Specify the hash input order and the seed type. Exempt `rng.ts` from the Math whitelist for `imul` and the bitwise operators, and apply `>>> 0`. | L226, 271; files 4, 10 |
| A9 | Fix the tsconfig and scripts: `module`/`moduleResolution: bundler`, `noEmit`, `isolatedModules`, `lib`, `types`; `typecheck = tsc --noEmit`; pin TypeScript ≥ 5.6 or drop `-b`. | files 1, 2 |

### 🟡 Major

| ID | Action | Where |
| --- | --- | --- |
| A10 | Rewrite the hunger rules in two sentences from Python L178–185: short, full and no food; the disable conditions; disabled colonists still get rations; recovery after 2 full days; the transition order. Define Surly as strain ≥ 4 + 2·grit, and "ends fed" as `happy`. Drop `starvingDays`. | Goal 2, L59–61; files 9, 29 |
| A11 | Port the score exactly: `max(0, 150 − 2·days) + 5·food/24 + 10·happy`. Perishing scores 0. **Add a day-150 cap**, because without it the runner can loop forever. Check perish before barn. | L51–54; files 17, 36 |
| A12 | Disobey: the colonist dislikes the current job, works their preferred job with output counting, and leaves the crew. Precedence: rest > disabled > benched > skip > disobey. Benched counts as skipped for cover grievance. Use `prefers: JobId \| null`. | L199–201, 214–216; file 26 |
| A13 | Rationing: write the exact algorithm, including the greedy colonist's insufficient-food case, disabled colonists, and sort keys. Choose the favour mechanic: Python's food-sharing, or the plan's cover favour marked *new guess*. Choose the tie-breaks: a seeded draw, or ID order stated as acceptable. | L62, 203; files 28, 34 |
| A14 | Pressure rules: `grievance-hungry` applies to every fed colonist. Delete `rationing-resentment` (it counts the same grievance twice) and the Open Question at L134. Bond is not symmetric; remove that claim. Add bond decay −0.05 with a floor of 0, a bond cap of 10, +0.1 strain per grudging crew-mate, and +1 strain per fight. Fix `bond-good-catch`. Jealousy uses run-long flirts plus a same-site condition. | L134, 559; files 30–33 |
| A15 | Incidents are evaluated per unordered pair at the same site with both present, using max(G), and produce one event. Clamp grievance to the scar floor per pair. | files 14, 31, 34 |
| A16 | Output uses `sr()` stochastic rounding on the fish stream. Compute the cold shoulder inside work from morning grievance (×0.9 at most once per colonist). An argument costs 1 wood per arguing woodcutter. | L56, 202; file 27 |
| A17 | Labeler: write the precedence in one sentence. Use Python's bucket names. Define the `Event.type` enum and which rule emits each type. Use `label(events, roles)`. Put "3 named buckets above 10%" in Open Questions; do not change criterion (a). | L82–87, 286; files 9, 47 |
| A18 | Settle D2. Replay-only saves, one autosave plus export/import, and a zod check on import. Rewrite the Alternative B rejection. Rebuild events by replay for `revealView` and `playerView`, and keep the last day's events and recent breakups. | Goal 13, L263–271, 325; files 12, 15, 18, 19, 22, 23, 55, 65 |
| A19 | playerView: add whereabouts and hunger/disabled status. Templates get only type, actors and job, never `cause`. Deny-list: trait labels and pressure names, case-insensitive, whole word. Settle D5. | L75, 237–245; files 18, 20, 21 |
| A20 | Settle D6. Add a short "Intentional deviations from `spike_stage3.py`" list. | L469; files 13, 38 |
| A21 | Assign each file and rule ID to a build stage. | Target Files |
| A22 | Test list: give every rule file a test that triggers it and a test where it stays quiet. Add the fixtures and `tests/helpers/state.ts`. RNG uniformity: 100k draws in 10 buckets, each 10% ± 1%. Playtest pass condition: the named pair is in the top 2 by grievance. | files 58–66; L971, 1047 |
| A23 | Lint and wiring: use `no-restricted-syntax` for Math, and `**/web/**` patterns. Keep `State` out of components, with App.tsx exempt. Add a `.d.ts` for `__DEV_TOOLS__`. Use `vitest/config`'s `defineConfig`. Add a web scenario picker and seed source. Pin major versions. Fix the `check` script's flag conflict. | files 1, 3, 4, 50 |
| A24 | Goals: renumber them in order and fix the references at L287, L292 and L532. Reword goal 11 as "traits and tuning are data; rules are code". | L49–101 |
| A25 | Performance: delete the 1 ms/day figure, which contradicts the 10 s sweep target. | L441–444 |
| A26 | Mood words: add a decision table from (kind, sub-kind, Surly) to word. | file 20 |
| A27 | Delete the duplicate `docs/designs/design_draft.md`. | repository |

### 🟢 Nits (optional or deferred)

| ID | Action |
| --- | --- |
| A28 | Overclaims: L43 should say "tests whether". L304 and L486: running vitest directly skips lint. Also L271, L323, L406, L424, L435 and L875. |
| A29 | Consistency: the `step` signature (L168 vs L624); the content file list (L230); the runner command missing `sweep` (L279); the "Decision 2 example" reference (L780); `mood-line` listed twice (L667 vs L826). |
| A30 | Define on first use: EGM, `sr()`, attraction type, "gentle cast", the storm start day, the digest priority order, the localStorage keys, the default scenario's spread, and the random stream for each rule. |
| A31 | Defer: the web "why" view (file 56), the digest-only bot, the Risks & Mitigations section (at most 3 rows if kept), trade-off links for all 16 alternatives, renaming sections to match the standard, prior-work links, and figurative wording. |
| A32 | Cut: K19's trait-to-pressure schema, C3's read declarations, K21's code hash and golden-seed hash, K24's reference machine, K16's separate observable-event layer, the `**` ban (optional). |

---

## Traceability matrix

| Raw finding | Action |
| --- | --- |
| S5 B1, M5, C1, C3 · S6 #4 · S7 K8, K13 · S9 R3, R6, R16 | A1 |
| S5 B2, M7 · S6 #2 · S7 K1 · S8 X4 · S9 R2 | A2 |
| S5 C4 · S7 K2 · S8 N-K2 | A3 |
| S5 M2 · S7 K15 (stage 0) · S9 R1 | A4 |
| S6 #9 · S7 K5, K6 · S8 N-K5 · S9 R5 · Sy9 2 | A5 |
| S5 M1 (partial) · S6 #19 · S9 R4 · Sy9 3 | A6 |
| S5 C4 (players) · S7 K15 · S8 N-K15 · S9 R9 · Sy9 4 · S6 #7 · S8 X7 | A7 |
| S5 C2, N5 · S7 K9 · S8 N-K9 · S9 R7, R17 | A8 |
| S9 R8 | A9 |
| S6 #5, #8 · S7 K11 · S8 N-K11 · S9 R10 | A10 |
| S5 M3 · S6 #18 · S7 K20 · S8 N-K20 · S9 R19, R20 | A11 |
| S6 #3 · S7 K12 · S8 N-K12 · S9 R12 | A12 |
| S5 C5, M1 (favour) · S7 K14 · S9 R11 | A13 |
| S5 M1, C8 · S7 K18 · S8 N-K18 · S9 R13 | A14 |
| S5 M1 (fight) · S9 R14, R15 | A15 |
| S5 M1 · S7 K10 · S8 N-K10 · S9 R3 | A16 |
| S6 #1 · S7 K7 · S8 N-K7 · S9 R24 | A17 |
| S5 M4, C6, N7 · S6 #6 · S7 K4, K21 · S8 X2 · S9 R18 | A18 |
| S7 K16, K17 · S8 N-K16 · Sy7 6 | A19 |
| S5 M1, M6 · S8 X3 | A20 |
| S9 R21 | A21 |
| S9 R22, R27 | A22 |
| S5 N4 · S6 #13 · S9 R23, R25 · Sy9 5 | A23 |
| S5 N3, N6 · S6 #10 · S7 K3, K19 · S8 X5 | A24 |
| S5 C9 · S7 K24 | A25 |
| S9 R26 · S7 nit (mood word) | A26 |
| S5 N8 · S8 X6 | A27 |
| S7 K25 · Sy9 10 | A28 |
| S6 #11, #12, #14 · S7 nits · Sy9 9 | A29 |
| S6 #15–17, #21 · S9 nits | A30 |
| S5 N1, N2 · S7 K22, K23, structural and style nits | A31 |
| S8 Part 2 cut list | A32 |

Key: S5–S9 = stage reports. Sy7 and Sy9 = the style reviewer in stages 7 and 9. Finding IDs are those used in each stage report.

## Suggested order of work

1. Settle D1–D6 with the author.
2. A1–A4 and A20 (engine, cast, crews, constants policy).
3. A5–A9 (gates, rules, players, RNG, toolchain).
4. The remaining Majors.
5. Optionally, run `/egm-review` again with `Step: 9` on the revised DetailedRange.
