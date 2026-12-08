# Goldfish Annotated Review Report (round 2)

**Status: resolved (2026-12-08).** The author worked through the items one at a time. Items 1–3 and 5–21 were accepted and applied to `barn_spike.md`, with two additions: a "close" story bucket (item 3) and a full-game save plan (item 6), both in Future Improvements. Item 4 was skipped, so its edits were not applied. The 3 DECLINE items were left as they are. Counts: 20 accepted, 1 skipped, 3 declined, 0 contested, 0 escalated.

**Target:** `docs/designs/barn_spike.md` (full file, L1–1297, as of commit ec896f7)
**Findings list:** the action items in `consolidated_review_report.md` (R1–R17, N-a–N-h), which merge every raw finding from Stages 5–9. That report's traceability matrix maps each raw finding ID to an item here.
**Round 1:** see git history for the earlier report.

**Already resolved before this pass (author answers, 2026-12-08):**
- **R1** (heat sign): applied.
- **Decision 1** (port checks warn; design gates on 2,000 seeds): applied.
- **Decision 3** (no Risks table): recorded.
- **Decision 4** (real leisure spots, 0–7 rest days): applied.

These are not repeated below.

**Summary:** 1 Blocker and 15 Majors are PROPOSE FIX. Of the 8 Nit groups, 5 are PROPOSE FIX and 3 are DECLINE. No CONTEST or ESCALATE. One fix (R5) touches what the player sees, so it is flagged for your attention.

## Prioritized Findings & AI Suggestions

### [Issue 1] R2: the rule and effect contract can't carry out the steps [`egm-implementation-readiness`, `egm-codebase-details`, `egm-style`, `egm-zoom-out`, `egm-design`] - Severity: Blocker
*   **Affected Scope:** [Lines 182-256](barn_spike.md#L182-L256) (Decisions, Data flow, Fairness inside a step, Content and rules); [Lines 654-725](barn_spike.md#L654-L725) (files 10, 13–16); [Line 1230](barn_spike.md#L1230) (file 63).
*   **Discrepancy Description:**
    *   Several rules need results from earlier in the same step:
        *   rations → favours;
        *   flirt → response → harassment → couple;
        *   discovery → breakup;
        *   the updated `daysSinceRest` → strain-no-rest;
        *   new strain → job complaint;
        *   output → debuff.
    *   The frozen-input, independent-effects contract forbids all of these.
    *   "A second set throws" fires on legal states: a colonist in two fights, or two discovered affairs of one partner.
    *   `FieldRef` ends in "…" and can't address `affairs`, `crews` or `Today`.
    *   `Snapshot.rand` has no stream.
    *   The add sort key has no subject.
    *   `checkRegistry` demands functions for blocks that are only multipliers or sub-rules.
*   **Rationale:** an implementer would have to design the central apply model, which is the one thing the plan most needs to settle.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** All three Stage 9 reviewers and Stage 8 agree. The effect layer is left over from the rejected Alternative E. One function per step keeps Decision 1 (frozen input, applied together) and removes the class of bugs instead of patching it. Stage 8's ZO-3 shows the chain within one pair already lives in one rule, so no sub-steps are needed.
*   ***Proposed Edit:***
    *   **Location:** Decisions table, row 1 (L182).
        **Change:** "…Within a step, every colonist (or pair) is computed from the same frozen input. The step's own code chains its sub-rules (for example flirt → response → couple for one pair) and writes the results in canonical ID order."
    *   **Location:** Data flow (L194).
        **Change:** `steps/*.ts ──declareRules──► Rule index ──┤ load-time check: every rule ID has a tuning block, and vice versa`.
    *   **Location:** "Fairness inside a step" (L229–243).
        **Change:** replace the effects/adds/sets/clamping bullets with:
        *   Each step is one function, `run(snap, tune) → { writes, events }`. It computes every subject from the frozen snapshot. Within one subject it may chain its sub-rules in the written order using local values (listed per step file). A subject never reads another subject's same-step result.
        *   Fields that several subjects write are combined by a declared rule:
            *   `food`, `wood` and pressure gains: sum, in (rule, subject) order;
            *   `benchedOn`: same value, idempotent;
            *   `scar`: max;
            *   `partner = null`: idempotent.
            *   An affair stops being checked after its first discovery.
        *   One shared `clamp` then applies the ranges and the scar floor.
        *   Replace "nobody gains from being processed first or from having a low ID" with "nobody gains from processing order; remaining ID tie-breaks are deterministic and listed".
        *   Keep the exclusive-outcomes list and the fairness test.
    *   **Location:** "Content and rules" bullet (L256).
        **Change:** "Each step file calls `declareRules(step, ids[])`…"
    *   **Location:** file 10.
        **Change:**
        *   Delete `Effect`/`FieldRef`.
        *   Add `StepResult = { writes: Write[], events }`, where `Write` is `{ path, value, rule, subject, combine: "sum" | "same" | "max" }`. `path` is a typed union covering colony fields (food, wood, stormDaysLeft, starvation, ended), colonist fields, pair fields, `crews` and `affairs` (insert or remove).
        *   Steps write `today` directly.
    *   **Location:** file 13.
        **Change:**
        *   `declareRules(step, ids[])`.
        *   `checkRegistry` checks that the declared IDs and the tuning blocks match.
        *   Drop `kind` and `RULES_VERSION` (see Issue 7).
    *   **Location:** file 14.
        **Change:** `rand(stream, ruleId, a, b, draw)`.
    *   **Location:** file 15.
        **Change:** rename it `src/core/commit.ts`: `commit(state, writes, ranges)` groups by path, combines (`sum` sorted by (rule, subject); `same` throws only on different values; `max`), then clamps and applies the scar floor.
    *   **Location:** file 16.
        **Change:** step 2 becomes "for each step: freeze, call its `run`, commit, sort events by (type, actor IDs)". Add a test-only `opts.order` hook (see Issue 5).
    *   **Location:** steps 29–38.
        **Change:** add one "Local chain" line where a chain exists:
        *   rationing: rations → favours;
        *   pressures: summed gain → scale;
        *   flirting: per pair, flirt → response → rejection count → couple or affair;
        *   affairs: discovery → breakup;
        *   strain: `daysSinceRest` update → no-rest test → complaint;
        *   work: multipliers → output → debuff flag.
    *   **Location:** file 63.
        **Change:** `apply.test.ts` → `commit.test.ts`. Test that identical `same` writes pass, different ones throw, and `sum` order is stable.
    *   **Location:** "Intentional deviations", frozen-input bullet.
        **Change:** add "Pairs don't see other pairs' same-step results (for example, (b, a) doesn't see (a, b)'s +1 bond until tomorrow)."

### [Issue 2] R3: the remaining gate-table gaps [`egm-implementation-readiness`, `egm-codebase-details`, `egm-zoom-out`] - Severity: Major
*   **Affected Scope:** [Lines 1081-1106](barn_spike.md#L1081-L1106) (file 49).
*   **Discrepancy Description:** after decision 1, these gaps remain:
    *   `targets.json` has no schema or metric grammar, so it can't express the ratio, paired-difference and per-bucket rows;
    *   the metric formulas are undefined (Surly-days, fight runs, debuffed site-days, and whether a timeout counts as perishing);
    *   the stage 0 greedy count `g` can't be re-derived;
    *   the stage 0–1 rows still come from models with different mechanics.
*   **Rationale:** the gate file can't be written or checked as specified.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** these are omissions, not design disputes.
*   ***Proposed Edit:***
    *   **Location:** file 49.
        **Change:**
        *   Add a zod schema to `src/runner/`: `{ id, stage, kind, runs: Record<name, { scenario, cast, player, moveRachel?, seeds }>, metric: MetricId, compare?: { a, b, op: "diff" | "ratio" | "pairedDiff" }, pass: { range?: [lo, hi], min?, max?, ref?: number | Record<bucket, number>, tol? } }`.
        *   Add a metric list with formulas:
            *   `perishRate` (perished ÷ runs; a timeout is not perishing);
            *   `surlyDaysMean` (colonist-days Surly after the strain step, all colonists);
            *   `fightRunRate`;
            *   `debuffSiteDaysMean` (site-days with the debuff flag);
            *   `bucketShare`;
            *   `rachelDramaShare`;
            *   `criterionA`.
    *   **Location:** stage 0–1 rows.
        **Change:** add `stage` switches to `spike_stage3.py` (stage 0: no strain, social or romance; stage 1: no social or romance; stage 2: no romance). Re-measure the stage 0–2 rows at 2,000 seeds with `emergency_mode="move"`, and replace the `spike_econ_rationing`/`spike_strain` calls and the `g` derivation. I will run this while applying, and put the measured numbers in the table.

### [Issue 3] R4: the labeler counts events Python never recorded [`egm-zoom-out`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-style`] - Severity: Major
*   **Affected Scope:** [Lines 1127-1138](barn_spike.md#L1127-L1138) (file 51).
*   **Discrepancy Description:**
    *   "No event among the three" counts `favour`, `skip`, `complaint` and so on. Sally and Hector exchange favours often, so "content" and "friction" drain into "other".
    *   Events with one actor are undefined.
    *   The actor order for `discovered` and `breakup` is undefined.
*   **Rationale:** the bucket gates would fail with a faithful port.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Python's `label()` reads only `pe` (`spike_stage3.py`).
*   ***Proposed Edit:***
    *   **Location:** file 51, intro.
        **Change:** "The labeler reads only these event types: cold, argue, fight, flirt_ok, rejected, harass, couple, affair, discovered, breakup, jealous. An event is *among the three* when its first two actors are both in {Sally, Hector, Rachel}."
    *   **Location:** file 10, `Event`.
        **Change:** define the actor order: `[actor, target]` for directed types; `[p, x, y]` for `discovered`; `[p, x]` for `breakup`.
    *   **Location:** tests.
        **Change:** a run whose only events among the three are `favour` and `couple` is labelled "content".

### [Issue 4] R5: the clue layer loses information the detective needs [`egm-zoom-out`, `egm-inventive-catalyst`, `egm-design`, `egm-comprehension`, `egm-implementation-readiness`, `egm-codebase-details`] - Severity: Major
*   **Affected Scope:**
    *   [Line 265](barn_spike.md#L265), [Lines 283-291](barn_spike.md#L283-L291) (What the player sees);
    *   file 22 (L786–789), file 30 (debuff);
    *   [Lines 1108-1126](barn_spike.md#L1108-L1126) (file 50).
*   **Discrepancy Description:**
    *   `debuffPct` compares rounded outputs, so it reads 0 on many cold-shoulder days, and 0 ÷ 0 in storms. Python uses a flag.
    *   The strain line is the detective's only clue to complaints. It is lossy, and L283 and the file 20 table define it differently.
    *   The detective move omits Python's target filter and its "next complainer" fallback.
*   **Rationale:** the detective drives criterion (c), the 9.4 pp gap. A weaker clue moves that gate for reasons that have nothing to do with the rules.
*   ***AI Suggestion:*** PROPOSE FIX. **Flagged:** this changes what the player sees.
*   ***Justification:*** Stage 8 reduced seven overlapping fixes to two structural ones.
*   ***Proposed Edit:***
    *   **Location:** file 30, site-debuff.
        **Change:** the debuff is the number of present colonists at the site giving the cold shoulder today; the site is *debuffed* when that number is at least 1. The display shows "crew not pulling together". Drop the counterfactual output.
    *   **Location:** file 22 and Goal 5.
        **Change:** `sites[].debuffed: boolean` and `coldCount`.
    *   **Location:** file 22, `colonists[]`.
        **Change:** add `grumbledAbout: JobId[]`. It is filled the first time a colonist reveals a complaint (Surly on a disliked job, or disobeying), and never cleared. The profile shows "has grumbled about fishing". *This is visible information the mood line already gives, made persistent. It shows the job the colonist dislikes, not the trait behind it. If you'd rather keep it off screen, the alternative is a runner-only field, which would give the scripted detective information a human player doesn't have.*
    *   **Location:** L283.
        **Change:** match the file 20 table: name the job only while the colonist works the disliked job.
    *   **Location:** L291.
        **Change:** "The scripted players read `grumbledAbout`."
    *   **Location:** file 50, detective step 1.
        **Change:**
        1.  Go through colonists with a non-empty `grumbledAbout` in ID order.
        2.  The targets are colonists at a site whose job the complainer doesn't dislike, excluding anyone whose `grumbledAbout` contains the complainer's current job.
        3.  Take the minimum by (has grumbled, ID).
        4.  Make one swap, then stop. If a complainer has no target, try the next complainer.
    *   **Location:** file 50, detective step 2.
        **Change:** read `debuffed`.
    *   **Location:** file 48, `sim log`.
        **Change:** print each day's `playerView`.

### [Issue 5] R6: the runner loop and run parameters are unspecified [`egm-implementation-readiness`, `egm-codebase-details`, `egm-style`, `egm-comprehension`] - Severity: Major
*   **Affected Scope:** files 16–18, 24, 48, 50 (L716–741, L803–806, L1070–1126).
*   **Discrepancy Description:**
    *   **Players:** it's unspecified whether the player sees day 0 before the first step, when the loop stops, and which colonist is rush's fisher. Rush's fixed fisher rests 1 day in 7 (Python re-picks).
    *   **Parameters:** `State` has no seed, and `--cast` can't reach `createRun`, `replay` or saves.
    *   **Day indexing:** `moveRachel` and the score are off by one.
    *   **Tests:** the fairness test has no hook.
*   **Rationale:** the runner would be built differently from the model it is checked against.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** these are omissions.
*   ***Proposed Edit:***
    *   **Location:** file 48.
        **Change:** add the loop:
        *   `state = createRun(scenario, content, seed, cast)`; `events = []`; `memory = {}`;
        *   while `!state.ended`: `orders = player(playerView(state, events, content), memory, seed)`; `({ state, events } = step(state, orders, content, seed))`.
        *   The first call sees day 0, so rush's crews apply from day 0.
    *   **Location:** file 10, `State`.
        **Change:** add `seed`, `cast`.
    *   **Location:** files 17, 24 and 25.
        **Change:** `createRun(scenario, content, seed, cast = "random")`; `replay` and `SaveFile` gain `cast`.
    *   **Location:** file 17.
        **Change:** list the initial values: `day 0`, `wood 0`, `stormDaysLeft 0`, pairs 0 with `flirted false`, `partner null`, `level normal`, counters 0, `strain 0`. The food comes from `economy.startFood`.
    *   **Location:** file 19.
        **Change:** score = `max(0, 150 − 2·day) + …`, where `day` is read after `step` increments it (Python's `d + 1`).
    *   **Location:** file 50, `moveRachel(n)`.
        **Change:** acts in the evening when `state.day == n` (after the increment), before the low-food move.
    *   **Location:** file 50, rush.
        **Change:** "Rush's fisher is the lowest-ID colonist not resting today, re-picked each day, as in `spike_econ_rationing.py`."
    *   **Location:** file 16.
        **Change:** add `step(…, opts?: { order?: (ids) => ids })` for tests only.

### [Issue 6] R7: version stamps are kept by hand and can be forgotten [`egm-zoom-out`, `egm-inventive-catalyst`, `egm-design`, `egm-style`] - Severity: Major
*   **Affected Scope:** [Line 186](barn_spike.md#L186), [Lines 293-305](barn_spike.md#L293-L305), files 12, 13, 25, 59.
*   **Discrepancy Description:**
    *   `RULES_VERSION` is bumped by hand, so forgetting it makes an old save replay silently under new rules.
    *   `contentVersion` needs canonical JSON.
    *   A replay that throws or ends early isn't handled.
*   **Rationale:** a replay-only save is only as safe as its check.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** a replay takes milliseconds, so the exact check is to replay and compare. This fits your replay-only decision.
*   ***Proposed Edit:***
    *   **Location:** L186.
        **Change:** "A save is the seed, scenario, cast, daily orders and a fingerprint of the result."
    *   **Location:** L295–304.
        **Change:**
        *   The save is `{ format: 1, seed, scenario, cast, orders[], fingerprint }`, where `fingerprint` = `{ day, food, wood, eventsHash }` (FNV-1a of the event log).
        *   On load, replay the orders:
            *   if it matches, resume;
            *   if it differs or ends early, the existing *replay under the new rules / discard* prompt;
            *   if it throws, offer discard, with the error.
        *   `sim replay` prints a warning on a mismatch.
        *   Change "takes milliseconds" to "is expected to take milliseconds".
    *   **Location:** files 12, 13 and 25.
        **Change:** delete `contentVersion`, `RULES_VERSION` and `checkVersions`; add `fingerprint(state, events)` to file 24.
    *   **Location:** file 59 and the manual playtest.
        **Change:** "edit `tuning.json`, reload, and get the prompt" stays as it is (the fingerprint differs).

### [Issue 7] R8: there is no single source of truth [`egm-zoom-out`, `egm-comprehension`, `egm-implementation-readiness`, `egm-codebase-details`, `egm-style`] - Severity: Major
*   **Affected Scope:** [Line 344](barn_spike.md#L344), files 31, 33, 35, 36, 38, 43 (L1027–1038).
*   **Discrepancy Description:**
    *   **Duplicates:** `economy.need` and `ration.need`; the heat levels and `argue.level`/`fight.level`.
    *   **Hard-coded values:** `startFood`, the 1.5 in strain-no-rest, the grudge threshold 4, the `/24` in the score.
    *   **Drifts:** two prose drifts from Python:
        *   couple-apart uses "present", where Python uses `did`;
        *   jealousy counts rejections in both directions, where Python counts q→x only.
    *   **Precedence:** no rule says which wins when the prose and Python disagree.
*   **Rationale:** a `--set` sweep could change one copy of a constant and leave the other.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** this is Z-M3 option (a), which Stage 8 chose over cutting the prose.
*   ***Proposed Edit:***
    *   **Location:** L344.
        **Change:** "Where this document and `spike_stage3.py` disagree and the difference isn't listed here, the Python wins."
    *   **Location:** file 43.
        **Change:**
        *   One key per constant: drop `economy.need` (rationing reads `ration.need`); the clash levels live only in `heat`; `argue` and `fight` keep their other numbers.
        *   Add `economy.startFood = 120`, `strain-grudge.threshold = 4`, `strain-no-rest.gritBase = 1.5`.
        *   File 19 reads `ration.need × 8` for the 24.
    *   **Location:** file 36, couple-apart.
        **Change:** "both working (at a site or alone) and not at the same site".
    *   **Location:** file 10 `Pair.flirted` and file 36.
        **Change:** "set on (q, x) by an accepted flirt in either direction, or by a rejection of q's flirt at x".

### [Issue 8] R9: mood selection is ambiguous [`egm-implementation-readiness`, `egm-style`] - Severity: Major
*   **Affected Scope:** [Lines 281-289](barn_spike.md#L281-L289), file 20 (L750–769).
*   **Discrepancy Description:**
    *   The pressure values and how they are compared are undefined.
    *   The target of a strain line is undefined.
    *   "Significant" is undefined.
    *   The persistence rule and its test disagree.
*   **Rationale:** mood lines are the player's main clue to *who*.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** these are omissions.
*   ***Proposed Edit:***
    *   **Location:** L281.
        **Change:** add the definitions:
        *   grievance pressure = max over o of `g(i, o)`, aimed at the argmax;
        *   bond pressure = `bond(i, partner)` if partnered, otherwise the max over o;
        *   strain = `strain`.
        *   Compare the raw values among the pressures above their floors, and take the largest.
    *   **Location:** L289.
        **Change:** "the target of a strain line is its sub-kind (and the job)". One template key per row; variants are fixed by the key.
    *   **Location:** file 10, `EventType`.
        **Change:** mark which types are significant (the digest list), stated once.
    *   **Location:** file 65 mood test.
        **Change:** align with the persistence rule.

### [Issue 9] R10: the lint config may lint nothing, and it blocks `WhyView` [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Lines 578-589](barn_spike.md#L578-L589) (file 5), file 60.
*   **Discrepancy Description:**
    *   There is no typescript-eslint parser and no `files` glob, so ESLint 9 skips `.ts` and `.tsx` files.
    *   The `State` ban blocks `WhyView`.
    *   `crypto`, `performance` and `globalThis` aren't banned.
    *   Computed `Math` access (`Math["random"]`) slips past the rule.
*   **Rationale:** the guard rails would pass while checking nothing.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** this is how ESLint 9 flat config behaves.
*   ***Proposed Edit:***
    *   **Location:** file 5.
        **Change:**
        *   Use `tseslint.config(...tseslint.configs.recommended, { files: ["**/*.{ts,tsx}"] }, …)` with `ignores: ["dist", "runs"]`.
        *   Add `crypto`, `performance` and `globalThis` to the banned globals.
        *   Add the Node built-in module names to the import patterns.
        *   Add a selector for computed `Math` access.
        *   Exempt `src/web/dev/**` from the `State` import ban.
        *   Add `typescript-eslint` to the dev dependencies in file 1.

### [Issue 10] R11: the content schemas and reveal templates are open [`egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** files 23, 41, 46 (L795–801, L1007–1021, L1052–1062).
*   **Discrepancy Description:**
    *   `scenarios.json` has no schema, and it mixes code with data.
    *   `text.json` has no key tree.
    *   The reveal templates need causes and traits, which the placeholder rule forbids.
*   **Rationale:** these are design decisions an implementer would otherwise have to make.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** these are omissions.
*   ***Proposed Edit:***
    *   **Location:** file 41.
        **Change:** `scenarios.json` = `{ id, names?: Record<Id, string>, types?, likesType?, likesTypeRoll?: { id, p, yes, no }, partners?: [Id, Id, bond][], crewRule: "standard" | "triangle" }`. The crew algorithms live in `init.ts`.
    *   **Location:** file 46.
        **Change:** the key tree `digest.<EventType>[]`, `mood.<key>[]`, `quote.<trait>.<high|low>[]`, `reveal.<EventType>`, `reveal.trait.<trait>`, `ui.*`.
    *   **Location:** file 23.
        **Change:**
        *   Reveal templates may also use `{cause}` (rendered as "label value" pairs) and `{trait}`.
        *   Each rule's `cause` record holds the inputs it compared with its threshold.

### [Issue 11] R12: definitions are missing [`egm-style`, `egm-comprehension`, `egm-zoom-out`, `egm-codebase-details`, `egm-design`] - Severity: Major
*   **Affected Scope:** Overview (L9–28), L76, files 10, 20, 29, 31, 34, 45, 50.
*   **Discrepancy Description:**
    *   **Undefined terms in the FeatureRange:** Surly, cold shoulder, favour, benched, scar and short-day streak.
    *   **Null preference:** what a null job preference means.
    *   **Order rules:** condition precedence; event sort order.
    *   **Couples:** "mutual bond", including when a pair flirts in both directions.
    *   **Small keys:** the rejection `PairKey`; the cooldown boundary.
    *   **Names:** the triangle names can collide with random names.
*   **Rationale:** a reader of the FeatureRange can't judge CUJ 2 without them.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** these are comprehension gaps. Per the EGM rules, a comprehension gap is never contested.
*   ***Proposed Edit:***
    *   **Location:** the end of Overview.
        **Change:** a 6-term glossary:
        *   **Surly:** strain at or above 4 + 2·grit; output ×0.75.
        *   **Cold shoulder:** heat ≥ 4 toward a crew-mate; output ×0.9.
        *   **Favour:** a fed colonist gives 1 food to a short friend.
        *   **Benched:** off work the day after a fight.
        *   **Scar:** a floor that grievance never fades below.
        *   **Short-day streak:** consecutive days on less than a full ration.
    *   **Location:** L76.
        **Change:** "…or neither. A colonist with no preference dislikes no job, so never disobeys or complains."
    *   **Location:** file 22.
        **Change:** condition = disabled > weak > hungry > fine.
    *   **Location:** file 16.
        **Change:** events are sorted by (type in `EventType` order, actor IDs as a tuple).
    *   **Location:** file 34.
        **Change:**
        *   mutual bond = `min(bond(a, b), bond(b, a))`;
        *   a pair that qualifies in both directions is one candidate;
        *   rejections are stored on (flirter, target);
        *   the cooldown holds while `day − last < n`.
    *   **Location:** file 45.
        **Change:** the random draw excludes the three fixed triangle names, and `crew`/`present` carry `{ id, name }`.

### [Issue 12] R13: the "file N" references are wrong or opaque [`egm-comprehension`, `egm-structural`, `egm-style`, `egm-zoom-out`] - Severity: Major
*   **Affected Scope:** 15 occurrences, among them [L101](barn_spike.md#L101) (should be 51), [L318](barn_spike.md#L318) (should be 50), [L691](barn_spike.md#L691) (should be 43), and [L354](barn_spike.md#L354) (file 38 is correct).
*   **Discrepancy Description:** three references point to the wrong file, and the numbering scheme isn't introduced before its first use.
*   **Rationale:** the numbers have drifted three times already.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** a path can't drift the way a number can.
*   ***Proposed Edit:***
    *   **Location:** all 15.
        **Change:** replace "file N" with the file's path (for example `src/runner/labeler.ts`). Correct the three wrong targets in the process.

### [Issue 13] R14: the lever and leak checks are too weak or too broad [`egm-design`, `egm-zoom-out`] - Severity: Major
*   **Affected Scope:** [Line 271](barn_spike.md#L271), file 48, Open Questions (L139).
*   **Discrepancy Description:**
    *   The hungriest-first rule is never exercised, and it might cause a spiral.
    *   The whole-word leak test misses adjective forms ("jealous", "greedy").
*   **Rationale:** two of the three levers have no check that they matter.
*   ***AI Suggestion:*** PROPOSE FIX (narrowed by Stage 8)
*   ***Justification:*** these are small, high-value checks. The rest-day comparison is now a real lever, but there's no scripted policy for it yet, so it moves to Open Questions.
*   ***Proposed Edit:***
    *   **Location:** file 48.
        **Change:** `sweep --starvation hungriest-first`. The report prints workers-first versus hungriest-first perish rates (reported, not gated).
    *   **Location:** L271.
        **Change:** "A test scans the play-time sections of `text.json` for trait and pressure word stems (`grit`, `dilig`, `greed`, `temper`, `forgiv`, `warm`, `jealous`, `infidel`, `moral`, `strain`, `grievance`). This guards against leaks."
    *   **Location:** Open Questions.
        **Change:** add "What rest-day policy should a scripted player use to test that rest days matter?"

### [Issue 14] R15: verification gaps [`egm-style`, `egm-comprehension`, `egm-zoom-out`] - Severity: Major
*   **Affected Scope:** Goal 8 (L102), Verification Plan (L1282–1297).
*   **Discrepancy Description:**
    *   Criterion (b) doesn't point to its playtest protocol.
    *   The playtest seeds may have no conflict.
    *   The manual playtest has no pass criterion.
    *   "Streams independent" and "±1%" are vague.
    *   There is no early check that a human can follow the information layer.
*   **Rationale:** the riskiest claim, criterion (b), is tested last.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** these are omissions.
*   ***Proposed Edit:***
    *   **Location:** Goal 8.
        **Change:** "…checked by the criterion (b) playtest in the Verification Plan."
    *   **Location:** Verification.
        **Change:**
        *   The criterion (b) playtest uses 3 triangle seeds where the static player logs at least one fight.
        *   The manual playtest passes when every listed action completes without an error.
        *   From stage 1, at each stage, the author reads `sim log` (player view only) for 3 seeds, names the pairs in conflict, and checks against `--why`. Results are noted in the stage's commit.
    *   **Location:** file 65.
        **Change:** "changing a social tuning number leaves the weather stream's draws identical". Replace "±1%" with the exact comparison it means, and list every clamped field.

### [Issue 15] R16: wording errors [`egm-style`, `egm-structural`, `egm-design`] - Severity: Major
*   **Affected Scope:** [L94](barn_spike.md#L94), [L155](barn_spike.md#L155), [L301](barn_spike.md#L301).
*   **Discrepancy Description:**
    *   "Both women" contradicts "no genders".
    *   The CUJ 1 sentence is garbled.
    *   "Takes milliseconds" is an unverified claim.
*   **Rationale:** these are factual and readability errors.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** direct corrections.
*   ***Proposed Edit:***
    *   **Location:** L94.
        **Change:** "Hector is attracted to both Sally and Rachel."
    *   **Location:** L155.
        **Change:** "…moves woodcutters onto the fishing sites when food runs low, rearranges crews when a site shows a debuff, and advances day by day…"
    *   **Location:** L301.
        **Change:** covered by Issue 6.

### [Issue 16] R17: Alternatives rejections are unlinked [`egm-structural`] - Severity: Major
*   **Affected Scope:** [Lines 363-503](barn_spike.md#L363-L503).
*   **Discrepancy Description:**
    *   Sixteen alternatives say "Rejected by author" with no link.
    *   Alternatives I and K restate the decision instead of the trade-off.
*   **Rationale:** a reader can't check why an alternative was rejected.
*   ***AI Suggestion:*** PROPOSE FIX (narrowed by Stage 8)
*   ***Justification:*** link only where a record exists, and don't relabel all twenty.
*   ***Proposed Edit:***
    *   **Location:** the game-design alternatives J–S.
        **Change:** append "(see `concepts_brief.md`, Analysis N)" where an analysis covers the alternative.
    *   **Location:** Alternatives I and K.
        **Change:** state the trade-off:
        *   **I:** a snapshot survives rule changes, but can't rebuild the event log the reveal needs.
        *   **K:** time-built attraction is more organic, but makes the triangle depend on who happens to share a crew.

### [Issue 17] N-a, N-b, N-c: rule, randomness and detective details [`egm-codebase-details`, `egm-implementation-readiness`, `egm-design`] - Severity: Nit
*   **Affected Scope:** files 11, 14, 29–36, 50.
*   **Discrepancy Description:** small unstated details that change results. Among them:
    *   "working today" includes colonists working alone;
    *   `Today.skipped` includes benched colonists;
    *   an affair needs "not already";
    *   the greedy tie-break;
    *   `draw` 0 for `randInt` and 1 for `sr`, and wood uses the fish stream;
    *   the `randInt` formula;
    *   canonical (min, max) pair keys;
    *   the detective advances its pointer when the partner site is empty;
    *   swaps keep crew positions.
*   **Rationale:** each one changes results.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** these are cheap to state and remove guesswork when porting.
*   ***Proposed Edit:***
    *   **Location:** the respective rule bullets.
        **Change:** one clause each, as listed in `implementation_readiness_report.md` (Nit section) and `consolidated_review_report.md` N-a to N-c.

### [Issue 18] N-d: environment pins [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: Nit
*   **Affected Scope:** files 1, 2, 7.
*   **Discrepancy Description:** `engines.node`, the `@vitejs/plugin-react` and `@types/node` pins, `vite.config.ts` in the tsconfig, JSON imports under tsx, and `__pycache__/` in `.gitignore`.
*   **Rationale:** reproducible setup.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** a one-line fix each.
*   ***Proposed Edit:***
    *   **Location:** file 1.
        **Change:** add `engines: { node: ">=20" }`, `@vitejs/plugin-react@^4`, `@types/node@^20`.
    *   **Location:** file 2.
        **Change:** include `vite.config.ts`. JSON is imported with `with { type: "json" }`.
    *   **Location:** file 7.
        **Change:** add `__pycache__/`. Also untrack the `docs/designs/__pycache__/*.pyc` files that are committed today.

### [Issue 19] N-e: test gaps [`egm-implementation-readiness`] - Severity: Nit
*   **Affected Scope:** files 62–65.
*   **Discrepancy Description:**
    *   No tests for castgen and init, digest, the low-food move and return, or the day cap.
    *   Fixture names are unspecified.
    *   `views.test` at stage 0 tests the stage 1 mood table.
    *   Stage 0 has no social tuning number for the determinism check.
*   **Rationale:** gaps in the test list.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** short additions.
*   ***Proposed Edit:***
    *   **Location:** file 64.
        **Change:** add those cases.
    *   **Location:** file 62.
        **Change:** name the fixtures.
    *   **Location:** stage tags.
        **Change:** move the mood-table assertion to stage 1, and use `leisure-spot.avoidAt` for the stage 0 determinism check.

### [Issue 20] N-f: formats and numbers [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Nit
*   **Affected Scope:** files 48, 56, 59, and the gate table.
*   **Discrepancy Description:**
    *   The JSONL `--out` shape is undefined.
    *   The web move control is undefined.
    *   The localStorage order is undefined.
    *   The Rachel-drama total (39%) differs from the bucket sum because of rounding.
    *   The stage 0 rush figure differs from the brief.
*   **Rationale:** small gaps.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** short additions. The rush note becomes moot if Issue 2 re-measures stage 0.
*   ***Proposed Edit:***
    *   **Location:** file 48.
        **Change:** each `--out` line is `{ seed, ended, day, score, food, wood, bucket?, counts }`.
    *   **Location:** file 56.
        **Change:** a site `<select>` per colonist.
    *   **Location:** file 59.
        **Change:** autosave a key per run, most recent first.
    *   **Location:** the gate table.
        **Change:** a rounding note.

### [Issue 21] N-g: structure and polish [`egm-structural`, `egm-style`, `egm-comprehension`] - Severity: Nit
*   **Affected Scope:** Goals, Data flow fence, Open Questions placement, Additional Resources, Alternatives T.
*   **Discrepancy Description:**
    *   The Goals mix pseudo-headings and two numbering schemes.
    *   The data-flow fence has no language tag.
    *   Open Questions overlaps Future Improvements.
    *   Additional Resources doesn't list the review reports.
    *   The Ensemble Engine link is missing.
    *   The "content" bucket name collides with the content layer.
    *   "every engine" overclaims.
*   **Rationale:** readability only.
*   ***AI Suggestion:*** DECLINE, except three small fixes.
*   ***Justification:*** most of this is cosmetic, and Stage 8 recommended dropping it. Three items are kept because they're one-word fixes or fix a factual overclaim.
*   ***Proposed Edit:*** add the review reports to Additional Resources; change "every engine" to "every ECMAScript-conformant engine"; add `text` to the data-flow fence. The rest is not changed.

### [Issue 22] N-h: settle "other" as a bucket for criterion (a) [`egm-design`] - Severity: Nit
*   **Affected Scope:** Open Questions; Goal 7.
*   **Discrepancy Description:** criterion (a) passes partly because "other" (17%) counts as one of the 3 buckets above 10%.
*   **Rationale:** a catch-all bucket may not be a real story.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** it is already listed in Open Questions to settle before stage 3. It doesn't block stages 0–2.
*   ***Proposed Edit:*** none.

### [Issue 23] Z-N2: content files duplicate TypeScript unions [`egm-zoom-out`] - Severity: Nit
*   **Affected Scope:** file 44.
*   **Discrepancy Description:** `jobs.json`, `sites.json` and `places.json` repeat closed TypeScript unions.
*   **Rationale:** they could be TypeScript constants, with display names in `text.json`.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** the cost is small, and the files make adding display data easy later.
*   ***Proposed Edit:*** none.

### [Issue 24] Recommended against by Stage 8 [various] - Severity: Major and Nit
*   **Affected Scope:** these raw findings:
    *   D-M1's sub-steps;
    *   D-M3's Python rewrite;
    *   Z-M4's disjoint blocks;
    *   Z-M3(b);
    *   F3's stored diffs;
    *   F4's rotating tie-break;
    *   D-M4's alternative;
    *   Z-M7 items 2–3;
    *   St-M4;
    *   the rest of St-M3 and Sy-M6;
    *   most of Sy-N.
*   **Discrepancy Description:** see `consolidated_review_report.md`, "Recommended against".
*   **Rationale:** Stage 8 found these add process or scope without fixing a root problem.
*   ***AI Suggestion:*** DECLINE
*   ***Justification:*** the issues above cover each root cause.
*   ***Proposed Edit:*** none.
