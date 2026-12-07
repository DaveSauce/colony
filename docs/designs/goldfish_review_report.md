# Goldfish Annotated Review Report

Status: resolved (2026-12-07). Author decisions: D2 replay-only saves; D3 random names and traits every run, in the runner and the web game; A5 criterion (c) accepted, with the Rachel check stated as "moving the trouble-maker cuts Rachel-centred drama by ≥ 20 pp". All other PROPOSE FIX items were applied. D5 and A31 (the "why" view) were contested and kept. A32 and the remaining A31 items were declined. D4 deviated from the suggestion: emergency fishing is a player food rule (part of lever 3) instead of scripted-player crew moves, because Python keeps crews in place and only switches the job.

**Target:** `docs/designs/barn_spike.md` (full file, L1–1049)
**Findings source:** [consolidated_review_report.md](consolidated_review_report.md) (decisions D1–D6, actions A1–A32), with details from [implementation_readiness_report.md](implementation_readiness_report.md) (R1–R27) and the stage reports.

**Tally:**

| Category | Count | Items |
| --- | --- | --- |
| PROPOSE FIX | 27 | |
| ESCALATE | 3 | D2, D3 (web half), A5 (criterion c) |
| CONTEST | 2 | D5, A31 (deferring the "why" view) |
| DECLINE | 2 | A31 (rest), A32 |

D1 is a PROPOSE FIX, but it revisits Decision 1 of the Technical Plan, so it needs the author's explicit yes.

## Needs the author first

### [D1] [`zoom-out`, `design`, `implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** [L192–220](barn_spike.md#L192-L220) (The day: phases; Deltas, clamping and merges); files 9, 14, 26–36, 59, 60
*   **Discrepancy Description:** Several rules read results that a later rule in the same phase, or a later phase, produces. This makes the eight-phase frozen model unbuildable as written. Examples:
    *   jealousy reads today's flirts, which happen later;
    *   social output reads incidents, which happen later;
    *   flirt-response, harassment and couple formation all depend on each other within one phase;
    *   `eat` duplicates rationing.

    The output multipliers can't be combined as `add` deltas. Float sums depend on order.
*   **Rationale:** The rules must run in the model's real order, or the tuned numbers won't reproduce.
*   ***AI Suggestion:*** PROPOSE FIX (it revisits an author decision)
*   ***Justification:*** The finding is correct. The fault is in how finely the day is split into phases, not in your reason for choosing Decision 1. The reviewers' own recommendation keeps your fairness rule: "compute every colonist's result from the step's input, then apply all the results together". The fix keeps the frozen-input principle and makes the steps finer:
    *   about 15 ordered steps in `spike_stage3.py`'s day order;
    *   each step is a typed function. Every colonist (or pair) is computed from the same input, then the results are applied together.

    The generic `claim`/merge engine and string paths are dropped. Each step resolves its own exclusive outcomes in written code:
    *   the couple step gives a contested colonist to the higher bond;
    *   attendance applies the precedence rest > disabled > benched > skip > disobey.

    Additive results are sorted by (step, actor IDs) before summing, which fixes the float-order problem. The shuffle test stays, but it shuffles *colonist order* within a step. That is exactly the "Sally goes first because of her ID" bias you wanted ruled out. The rule-order shuffle goes, because steps now have a fixed order.
*   ***Proposed Edit:***
    *   Location: "The day: phases" through "Deltas, clamping and merges"; Decision 1 table row; files 9, 12, 14, 15, 25–36, 59, 60.
    *   Change: replace the 8 phases with the ordered step list:
        1.  orders + emergency (player) moves;
        2.  storm;
        3.  attendance (rest > disabled > benched > skip > disobey, leisure spot);
        4.  work output, with the cold shoulder computed here from morning grievance;
        5.  argument/fight;
        6.  rationing, including favours;
        7.  hunger;
        8.  strain;
        9.  grievance and bond gains, and fades;
        10. flirt, then response, then harassment;
        11. couple/affair;
        12. discovery, then breakup;
        13. jealousy;
        14. end check;
        15. mood lines.

        Replace `merge.ts` with `sumSorted()` and per-step clamping (with the scar floor per pair). `registerRule(id, phase, fn)` becomes `registerRule(id, step, fn)`. Shuffle test (file 60): shuffle colonist order only.

### [D2 / A18] [`zoom-out`, `design`, `implementation-readiness`] - Severity: Major
*   **Affected Scope:** Goal 13 (L78), [L263–271](barn_spike.md#L263-L271) (Saves and reproducibility), L325 (Alternative B), files 19, 22, 23, 55, 65
*   **Discrepancy Description:** The snapshot plus `RULES_VERSION` save is over-built. Alternative B's rejection reason ("saves are an open question rather than a goal") contradicts goal 13. Events are lost after a load, so `revealView`, the digest and Heartbroken can't work.
*   **Rationale:** Replaying a 40-day run takes milliseconds. A replay-only save is simpler and also restores the events.
*   ***AI Suggestion:*** ESCALATE (the snapshot part) + PROPOSE FIX (the rest)
*   ***Justification:*** The combined snapshot-plus-orders save was your explicit choice in the drafting session. The document doesn't record why, so the reviewers couldn't see it. Two parts are valid regardless:
    *   **Lost events:** after a load, events must be rebuilt by replaying the orders, whatever the save holds. Once that replay runs on every load, the snapshot's only remaining job is to act as the determinism check (replay == snapshot).
    *   **Alternative B wording:** its rejection reason is stale.

    Choices: keep the snapshot as the determinism check, or drop to replay-only.
*   ***Proposed Edit:***
    *   Location: "Saves and reproducibility", files 23, 55, 65; Alternative B.
    *   Change:
        *   loading always replays the orders, to rebuild state and events;
        *   if the snapshot is kept, it is compared with the replay and nothing else (the exact/stale split goes);
        *   the version stamp becomes the content hash plus `RULES_VERSION`, and a mismatch offers replay or discard;
        *   one autosave plus export/import, with zod validation on import (the 3 named slots are cut);
        *   Alternative B's rejection becomes: "The pure step function gives the same replay from seed + orders without making event replay the only source of truth for every view."

### [D3 / A2] [`zoom-out`, `comprehension`, `design`, `implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** Goal 6 (L82–87), CUJ 3 (L154), files 40, 41, 44, 49
*   **Discrepancy Description:** `spike_stage3.py` has no named cast. Traits are random for every seed. The triangle overrides only the types, the preferences, the couple (bond 7) and the crews. Rachel's attraction is a 50% roll. With a fixed `cast.json`, 400 seeds differ only in dice rolls, so criterion (a)'s spread collapses.
*   **Rationale:** The spread in Analyses 20–21 comes from random casts.
*   ***AI Suggestion:*** PROPOSE FIX (the runner half) + ESCALATE (the web half)
*   ***Justification:*** The runner half is clearly right: criterion (a) must use random casts with the triangle overlay ported exactly. The web half conflicts with a recorded Non-Goal ("No procedurally generated colonists or random casts in the player-facing game"). It interacts with your full end-of-run reveal: with a fixed named cast, the reveal spoils the next run.

    Choices for the web game:
    *   keep fixed traits in `cast.json`, marked *new guess* (the reveal spoils replays);
    *   fixed names with seeded random traits (this reverses the Non-Goal).
*   ***Proposed Edit:***
    *   Location: Goal 6, files 40, 41, 44, 49, Non-Goals.
    *   Change:
        *   `triangle` = Sally and Rachel are type 2 and Hector is type 3; Hector prefers 2 and Sally prefers 3; Rachel prefers 3 with probability 0.5, otherwise 1. Sally and Hector are a couple with bond 7.0 in both directions. Crew 1 is [Sally, Hector, Rachel], and the rest are shuffled.
        *   All other traits come from `randomCast(seed)`.
        *   Criterion (a) runs with `--cast random`.
        *   Remove the "copied from the named cast in `spike_stage3.py`" claim.
        *   Web half: as decided.

### [A5] [`comprehension`, `design`, `implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** Goal 8 (L89–95), file 49, L1040
*   **Discrepancy Description:** `npm run check` has no pass/fail definitions. The Stage 1–2 targets are "record later". Criterion (c) has no thresholds, and is marked "not yet formally accepted".
*   **Rationale:** A gate with no number can't block a stage.
*   ***AI Suggestion:*** PROPOSE FIX (the gate table) + ESCALATE (accepting criterion c)
*   ***Justification:*** The gate table is valid. Whether (c) is a success criterion at all is your call. It has been "proposed" since the brainstorm.
*   ***Proposed Edit:***
    *   Location: file 49.
    *   Change: add a table with columns scenario | cast | player | seeds | metric formula | pass range, with ±5 pp everywhere. Criterion (c):
        *   static perish rate ≥ detective + 5 pp;
        *   moving Rachel on day 4 shifts at least one bucket by ≥ 10 pp.

        If you don't accept (c), move it to Open Questions, and Stage 3 gates on (a) only.

### [D5] [`design`] - Severity: Major
*   **Affected Scope:** Goal 5 (L75), file 18
*   **Discrepancy Description:** Showing leisure spots on workdays reveals who skipped.
*   **Rationale:** The brief rejected reporting skipped shifts.
*   ***AI Suggestion:*** CONTEST
*   ***Justification:*** This is deliberate and already in the document. Goal 5 says: "where each colonist is today… a leisure spot… when resting or skipping work. Nothing labels a skip as a skip." The brief's rejection covers *the digest*, which still doesn't report skips. One sentence is worth adding to the deviations list (A20), so a reader knows the leak is intentional.
*   ***Proposed Edit:***
    *   Location: the new "Intentional deviations" list (A20).
    *   Change: "Skips are observable through leisure spots (beach, woods, tent) but never labelled. This is a deliberate 'in between' clue."

## Blockers

### [A3 / D4] [`zoom-out`, `design`] - Severity: Blocker
*   **Affected Scope:** Goal 3 (L63–66), files 41, 45
*   **Discrepancy Description:** Python switches to emergency fishing below 48 food. It isn't clear whether that is an engine rule or player behaviour. The starting crews (5 fishers, 3 wood) aren't stated.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** In Python, it's the player loop that does it. Making it player behaviour keeps "three levers" true.
*   ***Proposed Edit:*** File 45: all three scripted players switch every site to fishing below 48 food. File 41: the `default` and `triangle` scenarios start with 5 fishers (crew 1: 3, crew 2: 2) and 3 woodcutters (crew 3: 2, crew 4: 1). Confirm the split against `run()`.

### [A4 / R1] [`zoom-out`, `design`, `implementation-readiness`] - Severity: Blocker
*   **Affected Scope:** L296; file 49
*   **Discrepancy Description:** The Stage 0 targets come from the full model. In the economy-only model at 120 food, rushing almost never fails, so the gate fails by design.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** This is correct (Analysis 12 versus Analysis 21).
*   ***Proposed Edit:*** Stage 0 targets: rerun `spike_econ_rationing.py` with `start=120, storm_max=2`, 400 seeds, and record the result in `targets.json` before Stage 0 starts. Move the Analysis 21 figures to Stage 3. The Stage 1–2 reruns give the exact calls, with `start=120` and `cast="random"`.

### [A6 / R4] [`implementation-readiness`, `codebase-details`] - Severity: Blocker
*   **Affected Scope:** files 33–35, 38
*   **Discrepancy Description:** Incident and attraction constants are missing or differ from Python:
    *   argue: 30%, −1 grievance in both directions, floored at the scar;
    *   fight: G = max(scar, G − 3), +1 strain;
    *   flirt: also when both are resting, and uses the flirter's morality;
    *   accept: +1 bond in both directions;
    *   reject: +1.0 / +0.5 grievance;
    *   harassment: +2.0, and the partner +1.0;
    *   a couple forms only from an accepted flirt;
    *   the affair formula;
    *   discovery: +5, scar 3.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** Rewrite files 34–35 with every constant from the R4 table. Mark any change *new guess* (none are proposed).

### [A7 / R9] [`implementation-readiness`, `codebase-details`, `style`] - Severity: Major (it blocks the Stage 0 gate)
*   **Affected Scope:** L282–285, file 45
*   **Discrepancy Description:** The scripted players don't match `run()`:
    *   emergency fishing;
    *   moving a colonist whose preference has been revealed;
    *   the detective's one-at-a-time swap with a 2-day cooldown;
    *   fixed rest days `(i+d)%7`;
    *   Rachel's move on the evening of day 4.

    "Rests strained colonists" reads hidden state.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** Port the players exactly. Rush = 1 fisher, reserve 0. Rest days are fixed for all players. Remove "rests Tired/Surly colonists". A "revealed preference" is read from the mood line (a strain line that names a job), so the players still use `playerView` only.

### [A8 / R7, R17] [`codebase-details`, `design`] - Severity: Blocker
*   **Affected Scope:** L226, L271, files 4, 10
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** `rand(seed: uint32, stream, day, ruleId, a, b, draw = 0)`. The hash input order is stream, ruleId, day, a, b, draw. `rng.ts` is exempt from the Math lint rule for `Math.imul` and bitwise operators, and applies `>>> 0` before dividing by 2³².

### [A9 / R8] [`codebase-details`] - Severity: Blocker
*   **Affected Scope:** files 1, 2
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Proposed Edit:*** tsconfig: `module: ESNext`, `moduleResolution: bundler`, `noEmit`, `isolatedModules`, `lib: [ES2022, DOM]`, `types: [node, vite/client]`. Scripts: `typecheck = tsc --noEmit`, `build = tsc --noEmit && vite build`.

## Major

### [A10 / R10] Hunger state machine - PROPOSE FIX
Rewrite from Python L178–185 in this order:
1.  2 days in a row with no food → disabled;
2.  normal → half after 2 short days;
3.  half → disabled after 7 short days in a row;
4.  disabled → half after 2 full days;
5.  half → normal after 2 full days, with the full streak reset.

Disabled colonists still get rations. Drop `starvingDays`. Surly = strain ≥ 4 + 2·grit. "Ends fed" = `happy` (short streak 0, status normal, not Surly).

### [A11 / R19, R20] Score and day cap - PROPOSE FIX
`score = max(0, 150 − 2·days) + 5·food/24 + 10·happy`. Perishing scores 0. A run ends at day 150, which caps the runner loop. The end check tests perish before barn, in one rule. Goal 1's wording is updated to match.

### [A12 / R12] Attendance and disobey - PROPOSE FIX
Precedence: rest > disabled > benched > skip > disobey. A colonist disobeys only if they dislike the current job. They then work their preferred job, their output counts, and they leave the crew. Benched counts as skipped for cover grievance. `prefers: JobId | null`. Each roll names its stream.

### [A13 / R11] Rationing and favours - PROPOSE FIX
Spell out the algorithm:
*   a greedy colonist takes 3 only if at least 3 food remain, otherwise 0;
*   colonists are taken in index order, including disabled ones;
*   the workers-first sort key is `(not working, status, id)`.

**Favours:** port Python's food-sharing in rationing. A giver with bond ≥ 6 − 2·warmth passes 1 food; the receiver gets +1 bond and −1 grievance toward the giver. Drop the "cover a skip" favour, which was an invention, not the tuned rule. ID-order tie-breaks stay. The colonist-order shuffle test does not apply to rationing's written order, which is stated as intended.

### [A14 / R13] Pressure rules - PROPOSE FIX
*   `grievance-hungry` targets every fed colonist. This *is* the rationing resentment you asked for: a hungry colonist resents everyone who ate, and more so if they're greedy. So `rationing-resentment` is deleted as a double count, and so is its Open Question.
*   Bond is asymmetric.
*   Add these:
    *   bond decay −0.05 a day when apart, floor 0;
    *   a bond cap of 10;
    *   +0.1 strain per grudging crew-mate;
    *   +1 strain per fight.
*   `bond-good-catch` applies to fishers, when the colony catch is ≥ 5 × the number of fishers.
*   `bond-shared-rest` excludes pairs who share a site.
*   Jealousy uses flirts from the whole run, or bond ≥ 4. The jealous colonist must share a site with one of the pair.
*   Fix the cross-reference "Decision 2 example".

### [A15 / R14, R15] Pair incidents - PROPOSE FIX
Incidents are evaluated once per unordered pair at the same site with both present, using max(G), and produce one event. Grievance is clamped per pair to the scar floor.

### [A16 / R3] Work output - PROPOSE FIX
One `work-output` rule per colonist:
*   `mult = hunger × surly × coldShoulder`, then `sr(base × mult)` on the fish stream;
*   the cold shoulder is ×0.9, at most once, when morning grievance toward a present crew-mate is ≥ 4 − 2·temper − 1.5·surly;
*   an argument costs 1 wood per arguing woodcutter;
*   `site-debuff` uses the unpenalized output, recorded alongside.

### [A17 / R24] Labeler - PROPOSE FIX
*   Define the `Event.type` enum (`cold`, `argue`, `fight`, `jealous`, `flirt_ok`, `rejected`, `harass`, `affair`, `couple`, `discovered`, `breakup`) and the rule that emits each type.
*   `label(events, roles)`, using Python's bucket strings.
*   State the precedence in one sentence.
*   Criterion (a) is unchanged. "3 named buckets above 10%" goes to Open Questions.

### [A19 / K16] Player view - PROPOSE FIX
*   Add hunger and disabled status to `playerView` (whereabouts is already there).
*   Templates receive only type, actors and job, never `cause`.
*   Trait-name test: case-insensitive, whole-word match against trait labels and pressure names.

### [A20 / D6] Constants policy - PROPOSE FIX
Add: "Any constant this document doesn't state is the `spike_stage3.py` value. `tuning.json` is the single source." Then add an "Intentional deviations from `spike_stage3.py`" list:
*   start food 120;
*   storm cap of 2 days;
*   leisure spots (D5);
*   the end-of-run reveal;
*   saves.

### [A21 / R21] Stage per file - PROPOSE FIX
Add a stage column (0–4) to each file entry and rule ID. `tuning.json` and `rules/index.ts` grow stage by stage.

### [A22 / R22, R27] Tests - PROPOSE FIX
*   Every rule file gets a test that triggers it and a test where it doesn't fire.
*   Add `tests/helpers/state.ts` and `tests/fixtures/bad-content/`.
*   RNG uniformity: 100k draws in 10 buckets, each 10% ± 1%.
*   Playtest pass condition: the tester names a pair in the top 2 by grievance.

### [A23 / R23, R25] Lint and wiring - PROPOSE FIX
*   Use `no-restricted-syntax` for the Math whitelist, and `**/web/**` import patterns.
*   Keep `State` out of components, with App.tsx exempt.
*   Add a `.d.ts` for `__DEV_TOOLS__`.
*   Use `defineConfig` from `vitest/config`.
*   Add a web scenario picker (default or triangle) and a seed field.
*   Pin the major versions.
*   `check` = `tsx src/runner/cli.ts check`.

### [A24] Goals numbering - PROPOSE FIX
Renumber the goals in order (goal 13 currently sits inside the product goals), and fix the references. Goal 11 becomes "traits and tuning are data; rules are code".

### [A25] Performance - PROPOSE FIX
Delete "1 ms per day", which contradicts the 10 s sweep (400 × 40 × 1 ms = 16 s). Keep the 10 s sweep target.

### [A26 / R26] Mood words - PROPOSE FIX
Add a table mapping (kind, sub-kind, Surly) to a word and template key.

### [A27] Duplicate draft - PROPOSE FIX
Delete `docs/designs/design_draft.md`.

## Nits

### [A28] Overclaims - PROPOSE FIX
Change "shows that" to "tests whether" (L43). Note that running vitest directly skips lint. Fix the listed lines.

### [A29] Consistency - PROPOSE FIX
Fix the `step` signature, the content file list, the `sweep` command, the "Decision 2 example" reference, and `mood-line` being listed twice.

### [A30] Define on first use - PROPOSE FIX
Define EGM, `sr()`, attraction type, "gentle cast", the storm start day, the digest priority order, the localStorage key, the default site spread, and the random stream for each rule.

### [A31] Deferrals - CONTEST (the "why" view) / DECLINE (the rest)
*   ***Justification:*** The developer "why" view is engineering goal 12, which you asked for in the brainstorm. Deferring it would drop a goal, so file 56 stays. The other deferrals are declined as suggested: the digest-only bot, a Risks section, trade-off links, section renames, prior-work links and wording.

### [A32] Cut list - DECLINE
The reviewer itself recommends against adding these.
