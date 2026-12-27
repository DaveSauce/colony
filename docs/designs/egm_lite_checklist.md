# EGM-lite checklist: all-day movement, stage 1 (meeting record)

**Task:** record who met whom each day (work, breakfast, dinner, night, rest spots) without changing any behaviour. `sameSite` still means "worked together". Event hashes must be identical to today's on 400 standard and 2,000 triangle seeds. Also write the movement design doc and mark the barn-spike decisions it supersedes.

**Review baseline:** commit `8792a9d9f4a563fff5ce1e3c7c3609b93932b153` on `claude/eloquent-hamilton-xvxv2c`, with a clean working tree. Implementation started from `c4849b4` (clean tree), which adds only this checklist on top of that baseline, so the code is identical.

**Result (2026-12-27):** 0 fingerprint differences in 2,400 runs; `check --all` output identical to the baseline; 128 tests pass. The sweep shows work is 4% of raw pair-meetings, recorded in movement.md for stage 2.

**Chosen approach:** option A in [egm_lite_alternatives.md](egm_lite_alternatives.md). The attendance step writes `today.meetings`, next to `whereabouts`.

## Change targets

- [x] **Types:** [src/core/types.ts](../../src/core/types.ts) (the `Whereabouts` and `Today` blocks, about lines 91–118).
  - Add `SETTING_IDS = ["work", "breakfast", "dinner", "night", "rest"]` and the type `SettingId`.
  - Add `Today.meetings: Record<SettingId, Id[][]>`. Each entry is a group of colonists who were together in that setting, sorted by id.
  - Groups, not pairs: the record stays small, and contact can later be scaled by group size, as the brief's design review asked.
- [x] **The empty day:** [src/core/step.ts](../../src/core/step.ts) `emptyToday()` gives every setting an empty list. Days are rebuilt from `emptyToday()` before the steps run (line 104), so no new commit path is needed. Step results merge into `today` at line 91.
- [x] **Attendance writes the meetings:** [src/core/steps/attendance.ts](../../src/core/steps/attendance.ts), after `chooseSpots` (about line 74). It builds the groups from the whereabouts just settled and returns them in `today`.
  - **work:** one group per site, holding the colonists whose whereabouts is that site. Groups of one are dropped. "Alone" colonists working their own job meet nobody.
  - **breakfast and dinner:** one group of everyone who is not collapsed. Benched, resting, skipping and refusing colonists still eat with the colony.
  - **night:** one group of everyone who is not collapsed. Before any shelter exists that is the fire. Today's single shelter holds everyone, so it is still one group.
  - **rest:** one group per shared leisure spot (beach, woods) with two or more people. The tent stays private, matching `sharedSpot` in [pressures.ts](../../src/core/steps/pressures.ts).
  - **Stage switch:** no switch is needed. Nothing reads the record, so it doesn't change behaviour at any engine stage.
  - The function is pure. It uses no random draws, so it cannot shift any other rule's draws.
- [x] **Run summary tally:** [src/runner/game.ts](../../src/runner/game.ts) `RunSummary` and `playRun`.
  - Add `meetings: Record<SettingId, number>`: the number of pair-meetings per setting summed over the run. Each group of n colonists counts n × (n − 1) / 2.
  - This counts meetings only. With every weight at 0 it says nothing yet about how much grudge or friendship each setting adds. That share-of-change tally comes in stage 2, when meals first have an effect.
- [x] **Sweep report:** [src/runner/report.ts](../../src/runner/report.ts) `sweepReport` prints the average pair-meetings per run for each setting, and the work share, so the number can be seen without new tooling.
- [x] **Tests:** [tests/core/steps/attendance.test.ts](../../tests/core/steps/attendance.test.ts) gets new cases built on the existing `makeState` and `runStep` helpers. Each case asserts the exact groups:
  - crew-mates present at the same site form a work group; a crew with one person present forms none;
  - a colonist at a site is not grouped with a colonist working alone at the same job;
  - two colonists resting at the beach form a rest group; a colonist in the tent forms none;
  - a collapsed colonist is absent from breakfast, dinner and night; a benched or resting colonist is present at all three;
  - groups are sorted by id, and the result is the same when the colonists' processing order is shuffled. This extends the existing fairness property.
- [x] **Runner test:** a test that `playRun(...).summary.meetings` has all five settings, and that work equals the sum over days of n × (n − 1) / 2 for the work groups. One seed is enough.
- [x] **Unchanged-behaviour check (one-off, not committed):** a scratchpad script records the fingerprint (day, food, wood, events hash) of every run on the baseline commit, for 400 standard seeds and 2,000 triangle seeds, using the static player. It then records them again after the change and reports any difference. The expected result is 0 differences.
  - This is not a committed test, because stage 2 changes the hashes on purpose.
- [x] **Design doc:** create [docs/designs/movement.md](movement.md). It summarizes the brief and links to it, and holds:
  - the day's meeting points;
  - the rule-by-meeting-point table, with every rule listed and every setting other than work and rest marked "0 (stage 1)";
  - who attends each setting, as decided above;
  - the five build stages and their checks;
  - the record of superseded decisions.
- [x] **Superseded decisions in the spike doc:** [docs/designs/barn_spike.md](barn_spike.md).
  - Add a dated pointer section after "After the spike: camp and stakes", linking to movement.md.
  - Mark three items as superseded by movement.md, in place, without deleting their text: the Non-Goal "grudges that build off-shift (apart from shared rest days)" (about line 141), Alternative Q (about line 538), and Goal 3's "three levers, and only these".
- [x] **Run everything:** `npx tsc --noEmit`, `npx eslint src tests`, `npx vitest run`, and `npm run -s check -- --all`. Every gate must pass with unchanged numbers.

## Exclusions agreed before review

- **No weights in tuning.json in stage 1.** The meeting weights first enter tuning in stage 2, where meals first read them. Adding unread tuning blocks would also break the registry check that every tuning block has a declared rule. Until then the weights live in the design doc's table.
- **No new player-facing output.** The day report, the player's view and saves are unchanged in this stage.
- **Old saves are unaffected.** Event hashes don't change, so existing saves still replay as matching.

## Deferred empirical tests

- [⏳ ACK] The unchanged-behaviour check runs the static player only. The detective and oracle players read the player's view, which this stage does not change, so they cannot diverge. The full design gates (`check --all`) cover them anyway.

---

### 🔍 Assumption Lifecycle Legend:
- `[⚠️ UNVERIFIED]`: Siloed external contract. Requires indisputable evidence to verify.
- `[⏳ ACK]`: Acknowledged assumption. Factual evidence unavailable; risk accepted and opaque-box empirical test strictly scheduled.
