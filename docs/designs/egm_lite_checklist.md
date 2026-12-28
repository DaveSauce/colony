# EGM-lite checklist: all-day movement, stage 2 (meals)

**Task:** switch on breakfast and dinner for four rules: friction, the Surly-companion penalty, grudge strain and friendship. Use the contact model in [movement.md](movement.md). Work behaviour stays identical. Add a per-setting tally of grudge and friendship gains and two new design gates. Sweep the meal intensities against those gates and the camp gates.

**Review baseline:** commit `8575e36` on `claude/eloquent-hamilton-xvxv2c`, with a clean working tree. (The stage 1 checklist is in git history at `67b1a11`.)

**Result (2026-12-28):** meals off gives 0 fingerprint differences in 2,400 runs. All 10 design gates pass at the default intensity of 1, and 138 tests pass (143 after the diff-review fixes, gates unchanged). The sweep's first failure is at 4 (`move-meal-work-share` 59.9). Runaway baseline: 0.86%. Built from `3ae6f74`.

**Spec review:** one Goldfish round; all nine findings accepted and applied below.

**Chosen approach:** option A in [egm_lite_alternatives.md](egm_lite_alternatives.md).
- Work is the unit, and work rules are untouched.
- Meal contact for a pair = (meal hours ÷ work hours) × intensity ÷ (group size − 1).
- Meals shrink the size of each gain, not its chance of happening.

## Change targets

- [x] **Day schedule in tuning:** [src/content/tuning.json](../../src/content/tuning.json).
  - Add a global `schedule` block of hours: work 9, breakfast 0.5, dinner 1, night 2, rest 6.
  - Add `schedule` to `GLOBAL_BLOCKS` in [src/core/registry.ts](../../src/core/registry.ts) (line 5). The schedule is read by more than one step, like `heat` and `surly`.
  - Night and rest hours are stored but not read until stage 3. They are in the block now so the schedule is complete in one place.
- [x] **Meal intensities in tuning:** a `meal-contact` block with `friction`, `surly`, `bond` and `strainGrudge`, all 1 by default. The default is confirmed or changed by the sweep below.
  - One intensity per rule covers both meals; the schedule's hours already make dinner count twice as much as breakfast.
  - Only `meal-contact` is declared as a rule, in [pressures.ts](../../src/core/steps/pressures.ts). The registry requires a tuning block for every declared rule, so the draw names `friction-breakfast` and `friction-dinner` are passed straight to `snap.rand()` and not declared. Each meal rolls separately, and no work roll moves. *(Review fix 1.)*
- [x] **Contact helper:** a small pure function `mealContacts(snap, a, b)` in a new [src/core/contact.ts](../../src/core/contact.ts). It returns `{ setting, factor }` for each meal group in `today.meetings` that holds both a and b, where factor = (hours ÷ work hours) ÷ (group size − 1).
  - Pressures and strain both use it, so the formula lives in one place.
- [x] **Pressures step:** [src/core/steps/pressures.ts](../../src/core/steps/pressures.ts), the per-pair loop (lines 36–72).
  - **Friction:** for each meal setting the pair shares, roll `friction-<setting>` against `friction.chance`. On a hit, add `friction.amt × factor × meal-contact.friction` to the pair's gain.
  - **Surly-companion penalty:** if b is Surly, add `surly-crewmate.amt × factor × meal-contact.surly` for each shared meal.
  - Meal gains join the same sum as the work gains. They then go through the existing temper and bond scaling and the daily fade, so there is still one grievance write per pair.
  - **Friendship:** add `bond-crew.amt × (warmthBase + warmth) × factor × meal-contact.bond` per shared meal, on top of whichever existing branch applies. The fade branch still runs when the pair didn't work or rest together, so meals alone don't stop friendships fading. They slow the fade. Order: the existing branch (including the fade and its floor) runs first, then the meal gain is added, then the cap. *(Review fix 5.)*
  - **Exact work values:** meal gains are added after the existing work terms, so with meal intensities at 0 every sum is bit-for-bit the same as today.
  - **Tally:** return `today.gains`, holding grudge and friendship gained per setting, summed over pairs.
    - The grudge gain is recorded after temper and bond scaling and before the fade. Each setting's share is its raw gain × the scale.
    - The friendship gain is recorded before the cap.
    - Work holds the crew and good-catch terms, rest holds shared-rest, and each meal holds its own terms. Grudge from hunger and covering for someone isn't tied to a meeting, so it goes under a separate `other` key. That keeps it out of the 70% share.
    - Each pair's gains are collected first, then summed in sorted pair-key order, so the tally doesn't depend on processing order (the fairness test compares whole states). *(Review fix 2.)*
- [x] **Today type:** [src/core/types.ts](../../src/core/types.ts) gets `Today.gains: Record<SettingId | "other", { grudge: number; friendship: number }>`, and [step.ts](../../src/core/step.ts) `emptyToday()` sets every entry to zero.
- [x] **Grudge strain:** [src/core/steps/strain.ts](../../src/core/steps/strain.ts), lines 47–49.
  - Keep the work count as it is.
  - For each meal group, add `strain-grudge.amt × factor × meal-contact.strainGrudge` for each person present that i holds a grudge of at least `strain-grudge.threshold` against.
  - Work and meal grudge strain are added into one total first, and `gain("grudge", total)` is called once, only if the total is above 0. The helper sets rather than adds, and this also covers colonists with no work grudge (resting, working alone). With meals off, nothing new reaches the event data. *(Review fix 4.)*
- [x] **Run summary:** [src/runner/game.ts](../../src/runner/game.ts).
  - **Gains:** `RunSummary.gains` sums `today.gains` over the run.
  - **Refusal pairs:** `RunSummary.refusalPairs` is the percentage of all 56 ordered pairs with heat at or above `refuse.at`, measured when `state.day === 30` (after day 30's step). Disabled colonists still count, since their grudges persist. It is `null` for runs that end before then. Heat is read through a `Snapshot` of that state, so the formula isn't copied. *(Review fix 7.)*
- [x] **Gate metrics:** [src/runner/targets.ts](../../src/runner/targets.ts) `METRICS` and `metric()`.
  - `workGrudgeShare`: work grudge gains ÷ grudge gains from all settings except `other`, pooled over the runs, in percent. It returns 100 when there are no such gains. It covers pressures-step gains only (friction, the Surly penalty, crew and meal terms); grudge from flirting, jealousy and affairs isn't counted. *(Review fix 6.)*
  - `refusalPairsMean`: the mean of `refusalPairs` over the runs that reached day 30. The gate's detail line reports how many did.
- [x] **Gates:** [src/runner/targets.json](../../src/runner/targets.json), on 400 standard seeds (0–399) with the detective player, stage 3, kind design.
  - `move-meal-work-share`: `workGrudgeShare` at least 70.
  - `move-meal-runaway`: `refusalPairsMean` at most the baseline + 5 points. The baseline is measured first with every meal intensity at 0, and the value goes into the gate's note.
- [x] **Sweep report:** [src/runner/report.ts](../../src/runner/report.ts) adds the grudge and friendship shares by setting under the meetings line.
- [x] **Sweep script:** a new [experiments/meals.ts](../../experiments/meals.ts), in the same style as [experiments/camp.ts](../../experiments/camp.ts).
  - Scales all four meal intensities together over 0, 0.5, 1, 2, 4 and 8.
  - For each value, runs the full gate evaluator in [targets.ts](../../src/runner/targets.ts) over every target with `withOverrides`, and prints each gate's value and pass or fail. *(Review fix 3.)*
  - **Rule for the default:** keep 1 if every gate passes there. Otherwise use the largest grid value at which every gate passes. Report the headroom, meaning the first value that fails and which gate fails, to the author, or "no failure up to 8".
- [x] **Tests.**
  - **contact.ts:** factors for a table of 8 (breakfast 0.5 ÷ 9 ÷ 7, dinner 1 ÷ 9 ÷ 7) and a table of 2, and no contact for a disabled colonist.
  - **Pressures, with b Surly and a pair that only shares meals:**
    - the grievance gain equals the formula;
    - the gain is 0 when `meal-contact.surly` is 0;
    - the pair's friendship both fades and gains, giving the exact net value.
  - **Strain:** a grudge-holder present at dinner adds the formula's amount, and the `surly-turn` gains record it under `grudge`.
  - **Tally:** a hand-built day splits gains into work, breakfast, dinner, rest and `other` as expected.
  - **Metrics:** `workGrudgeShare` and `refusalPairsMean` on hand-built summaries.
  - **Work unchanged with meals on:** a pressures test for a pair who work together and also share meals, at default intensities. The grudge gain = (work terms + meal terms) × scale, and the work `friction` draw is the same value as with meals off. *(Review fix 8.)*
  - **Friendship order:** a meal-only pair starting at bond 0 ends at exactly the meal gain (fade floored at 0 first).
  - **Zero share:** `workGrudgeShare` returns 100 on summaries with no grudge gains.
  - **Order:** the fairness shuffle test in [tests/core/fairness.test.ts](../../tests/core/fairness.test.ts) still passes with meals on, unchanged.
  - **Existing tests** that assert exact work-only values and now fail because of meal contact are run with every meal intensity set to 0 through `withOverrides`, as `SPIKE1` does. Their asserted numbers are not changed or loosened.
- [x] **Unchanged-work check (one-off, not committed):** rerun the scratchpad script `fp_movement.ts` with every meal intensity at 0, on standard seeds 1–400 and triangle seeds 1–2,000. Compare against the stage 1 baseline `fp_before.json` in the same scratchpad folder. It must show 0 differences. *(Review fix 9.)*
- [x] **Design doc:** [docs/designs/movement.md](movement.md).
  - Fill in the breakfast and dinner cells for the four rules with their intensities.
  - Mark stage 2 done, with the sweep table, the chosen default, the headroom and both gate baselines.
  - Note that friendship fade still applies on days with only meals.
- [x] **Run everything:** `npx tsc --noEmit`, `npx eslint src tests experiments`, `npx vitest run`, and `npm run -s check -- --all`. The 8 existing gates and the 2 new ones must all pass at the chosen default.

## Diff review fixes (Goldfish round 1, all six accepted)

- [x] **Runaway gate with no data:** `refusalPairsMean` returns NaN when no run reached day 30, so the gate fails instead of passing at 0. Test it.
- [x] **Day-30 capture:** test a run that reaches day 30 and assert `summary.refusalPairs` equals `refusalPairShare` of the day-30 state. Keep a separate case for a run that ends sooner.
- [x] **Grudge strain total:** test a colonist who resents a crew-mate at work and someone at dinner; the Surly event's `grudge` equals work + meal.
- [x] **Separate meal draws:** assert the breakfast and dinner friction draws differ from the work draw, and test an in-between chance where they fall on opposite sides, with the work tally unchanged.
- [x] **Stale comment:** the `meetings()` docstring in [attendance.ts](../../src/core/steps/attendance.ts) says nothing reads the record; pressures and strain do from stage 2.
- [x] **Contact-factor test:** build meetings with the real `meetings()` builder and one colonist disabled; assert that colonist has no meal groups and a table-of-8 pair gets 0.5/9/7 and 1/9/7.

## Exclusions agreed before review

- **Work-only rules:** fights, arguments, flirting, jealousy and affair discovery. Their meal cells stay 0 until a later stage.
- **Night stays at 0:** night contact comes with shelters in stage 3.
- **No new player-facing text:** meal grudges show up only through existing effects (Surly turns, refusals, cold shoulders).
- **Old saves:** the event hashes change in this stage, so saves made before it replay under "The rules have changed". This is expected and needs no migration.
- **Friendship share:** no gate. Rest days already give a large share of friendship, so it is reported only.
- **Crew size:** work contact is not divided by crew size (option B in the alternatives was not chosen).

## Deferred empirical tests

- [⏳ ACK] **Starting hours are the author's guesses** (work 9, breakfast 0.5, dinner 1). The sweep scales intensity, not hours, so hours are only revisited if the sweep shows no workable intensity.
- [⏳ ACK] **The runaway margin of +5 points is a judgement call,** about two standard errors at 400 seeds. Its baseline is measured during exec, before any meal intensity is switched on.

---

### 🔍 Assumption Lifecycle Legend:
- `[⚠️ UNVERIFIED]`: Siloed external contract. Requires indisputable evidence to verify.
- `[⏳ ACK]`: Acknowledged assumption. Factual evidence unavailable; risk accepted and opaque-box empirical test strictly scheduled.
