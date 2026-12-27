# EGM-lite checklist: all-day movement, stage 2 (meals)

**Task:** switch on breakfast and dinner for four rules: friction, the Surly-companion penalty, grudge strain and friendship. Use the contact model in [movement.md](movement.md). Work behaviour stays identical. Add a per-setting tally of grudge and friendship gains and two new design gates. Sweep the meal intensities against those gates and the camp gates.

**Review baseline:** commit `8575e36` on `claude/eloquent-hamilton-xvxv2c`, with a clean working tree. (The stage 1 checklist is in git history at `67b1a11`.)

**Chosen approach:** option A in [egm_lite_alternatives.md](egm_lite_alternatives.md).
- Work is the unit, and work rules are untouched.
- Meal contact for a pair = (meal hours ÷ work hours) × intensity ÷ (group size − 1).
- Meals shrink the size of each gain, not its chance of happening.

## Change targets

- [ ] **Day schedule in tuning:** [src/content/tuning.json](../../src/content/tuning.json).
  - Add a global `schedule` block of hours: work 9, breakfast 0.5, dinner 1, night 2, rest 6.
  - Add `schedule` to `GLOBAL_BLOCKS` in [src/core/registry.ts](../../src/core/registry.ts) (line 5). The schedule is read by more than one step, like `heat` and `surly`.
  - Night and rest hours are stored but not read until stage 3. They are in the block now so the schedule is complete in one place.
- [ ] **Meal intensities in tuning:** a `meal-contact` block with `friction`, `surly`, `bond` and `strainGrudge`, all 1 by default. The default is confirmed or changed by the sweep below.
  - One intensity per rule covers both meals; the schedule's hours already make dinner count twice as much as breakfast.
  - `meal-contact` is declared as a rule in [pressures.ts](../../src/core/steps/pressures.ts), along with the draw IDs `friction-breakfast` and `friction-dinner`. Each meal rolls separately, and no work roll moves.
- [ ] **Contact helper:** a small pure function `mealContacts(snap, a, b)` in a new [src/core/contact.ts](../../src/core/contact.ts). It returns `{ setting, factor }` for each meal group in `today.meetings` that holds both a and b, where factor = (hours ÷ work hours) ÷ (group size − 1).
  - Pressures and strain both use it, so the formula lives in one place.
- [ ] **Pressures step:** [src/core/steps/pressures.ts](../../src/core/steps/pressures.ts), the per-pair loop (lines 36–72).
  - **Friction:** for each meal setting the pair shares, roll `friction-<setting>` against `friction.chance`. On a hit, add `friction.amt × factor × meal-contact.friction` to the pair's gain.
  - **Surly-companion penalty:** if b is Surly, add `surly-crewmate.amt × factor × meal-contact.surly` for each shared meal.
  - Meal gains join the same sum as the work gains. They then go through the existing temper and bond scaling and the daily fade, so there is still one grievance write per pair.
  - **Friendship:** add `bond-crew.amt × (warmthBase + warmth) × factor × meal-contact.bond` per shared meal, on top of whichever existing branch applies. The fade branch still runs when the pair didn't work or rest together, so meals alone don't stop friendships fading. They slow the fade.
  - **Tally:** return `today.gains`, holding grudge and friendship gained per setting, summed over pairs.
    - The grudge gain is recorded after temper and bond scaling and before the fade. Each setting's share is its raw gain × the scale.
    - The friendship gain is recorded before the cap.
    - Work holds the crew and good-catch terms, rest holds shared-rest, and each meal holds its own terms. Grudge from hunger and covering for someone isn't tied to a meeting, so it goes under a separate `other` key. That keeps it out of the 70% share.
- [ ] **Today type:** [src/core/types.ts](../../src/core/types.ts) gets `Today.gains: Record<SettingId | "other", { grudge: number; friendship: number }>`, and [step.ts](../../src/core/step.ts) `emptyToday()` sets every entry to zero.
- [ ] **Grudge strain:** [src/core/steps/strain.ts](../../src/core/steps/strain.ts), lines 47–49.
  - Keep the work count as it is.
  - For each meal group, add `strain-grudge.amt × factor × meal-contact.strainGrudge` for each person present that i holds a grudge of at least `strain-grudge.threshold` against.
  - The total goes into the existing `grudge` gain, so the Surly explanation still names grudges.
- [ ] **Run summary:** [src/runner/game.ts](../../src/runner/game.ts).
  - **Gains:** `RunSummary.gains` sums `today.gains` over the run.
  - **Refusal pairs:** `RunSummary.refusalPairs` is the percentage of ordered pairs with heat at or above `refuse.at`, measured on day 30, or on the last day if the run ends sooner. Heat is read through a `Snapshot` of that day's state, so the formula isn't copied.
- [ ] **Gate metrics:** [src/runner/targets.ts](../../src/runner/targets.ts) `METRICS` and `metric()`.
  - `workGrudgeShare`: work grudge gains ÷ grudge gains from all settings except `other`, pooled over the runs, in percent.
  - `refusalPairsMean`: the mean of `refusalPairs`.
- [ ] **Gates:** [src/runner/targets.json](../../src/runner/targets.json), on 400 standard seeds (0–399) with the detective player, stage 3, kind design.
  - `move-meal-work-share`: `workGrudgeShare` at least 70.
  - `move-meal-runaway`: `refusalPairsMean` at most the baseline + 5 points. The baseline is measured first with every meal intensity at 0, and the value goes into the gate's note.
- [ ] **Sweep report:** [src/runner/report.ts](../../src/runner/report.ts) adds the grudge and friendship shares by setting under the meetings line.
- [ ] **Sweep script:** a new [experiments/meals.ts](../../experiments/meals.ts), in the same style as [experiments/camp.ts](../../experiments/camp.ts).
  - Scales all four meal intensities together over 0, 0.5, 1, 2, 4 and 8.
  - For each value, prints the detective's barn rate, the oracle − detective gap, `workGrudgeShare`, `refusalPairsMean`, and the camp rack and shelter results.
  - **Rule for the default:** keep 1 if every gate passes there. Otherwise use the largest grid value at which every gate passes. Report the headroom, meaning the first value that fails and which gate fails, to the author.
- [ ] **Tests.**
  - **contact.ts:** factors for a table of 8 (breakfast 0.5 ÷ 9 ÷ 7, dinner 1 ÷ 9 ÷ 7) and a table of 2, and no contact for a disabled colonist.
  - **Pressures, with b Surly and a pair that only shares meals:**
    - the grievance gain equals the formula;
    - the gain is 0 when `meal-contact.surly` is 0;
    - the pair's friendship both fades and gains, giving the exact net value.
  - **Strain:** a grudge-holder present at dinner adds the formula's amount, and the `surly-turn` gains record it under `grudge`.
  - **Tally:** a hand-built day splits gains into work, breakfast, dinner, rest and `other` as expected.
  - **Metrics:** `workGrudgeShare` and `refusalPairsMean` on hand-built summaries.
  - **Order:** the fairness shuffle test in [tests/core/fairness.test.ts](../../tests/core/fairness.test.ts) still passes with meals on, unchanged.
  - **Existing tests** that assert exact work-only values and now fail because of meal contact are run with every meal intensity set to 0 through `withOverrides`, as `SPIKE1` does. Their asserted numbers are not changed or loosened.
- [ ] **Unchanged-work check (one-off, not committed):** rerun the stage 1 scratchpad fingerprint script with every meal intensity at 0, on 400 standard and 2,000 triangle seeds. It must show 0 differences from the stage 1 fingerprints.
- [ ] **Design doc:** [docs/designs/movement.md](movement.md).
  - Fill in the breakfast and dinner cells for the four rules with their intensities.
  - Mark stage 2 done, with the sweep table, the chosen default, the headroom and both gate baselines.
  - Note that friendship fade still applies on days with only meals.
- [ ] **Run everything:** `npx tsc --noEmit`, `npx eslint src tests experiments`, `npx vitest run`, and `npm run -s check -- --all`. The 8 existing gates and the 2 new ones must all pass at the chosen default.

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
