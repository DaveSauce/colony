# EGM-lite checklist: all-day movement, stage 3A (shelters: engine, players, gates)

**Task:** let the colony build more than one shelter and choose who sleeps where.
- Anyone at the fire gets wet when it rains.
- A shelter of more than 4 is crowded: dry, but with a little strain each night.
- Night meetings follow the shelters, and night contact switches on with the stage 2 formula.
- Every scripted player gets a shelter policy, and the camp gates are restated.
- Sweep the shelter costs and the crowding strain.

Stage 3B (plan panel, day report, CLI log, end-screen wording) gets its own checklist after this one is reviewed.

**Review baseline:** commit `fd516e6` on `claude/eloquent-hamilton-xvxv2c`, with a clean working tree. The stage 2 checklist is in git history at `6dd7bf2`.

**Spec review:** one Goldfish round; all seven findings accepted and applied below.

**Revision 2 (after exec stopped at the sweep):** the author's direction is that the barn is an arbitrary yardstick for the early stages, so shelters get their own suites. An **effect suite** checks that less crowding and sleeping apart lift morale, with the wood taken out. A **cost suite** checks that each shelter's price is right for its value. The two shelter barn gates become the cost suite's price bands. The design is option A and option C1 in [egm_lite_alternatives.md](egm_lite_alternatives.md); the storage alternatives are in git history at `fd516e6`. Revision 2's targets are listed under "Revision 2: shelter suites" below. This revision is not yet spec-reviewed.

**Chosen approach:** option A in [egm_lite_alternatives.md](egm_lite_alternatives.md). Each built shelter is a list of who sleeps there. A new shelter takes everyone at the fire.

## Change targets

- [x] **State and orders types:** [src/core/types.ts](../../src/core/types.ts).
  - `State.shelters: Id[][]`, one list per built shelter, starting empty in [init.ts](../../src/core/init.ts). Anyone in no list sleeps at the fire.
  - `Colonist.wetNights: number`, starting at 0.
  - `Orders.sleep?: Record<Id, number | null>`: move a colonist to a shelter (by index) or to the fire (null).
  - A new write path, `{ shelters: true }`, that replaces the whole list. Supported in [commit.ts](../../src/core/commit.ts) `pathKey`, `get` and `set`, like `structures`.
- [x] **Shelter built:** [src/core/snapshot.ts](../../src/core/snapshot.ts) `built("shelter")` returns true when at least one shelter stands. The rack stays in `structures`; shelters are no longer inserted there.
- [x] **Tuning:** [src/content/tuning.json](../../src/content/tuning.json).
  - `build.shelterAfter: 50`, the cost of each shelter after the first. `build.shelter` stays the first shelter's cost.
  - `strain-crowding: { amt: 0.1, room: 4 }`: each colonist in a shelter of n > room gains amt × (n − room) strain a night. n counts every listed member, disabled included, since they still take up room. Declared in [strain.ts](../../src/core/steps/strain.ts). *(Review fixes 1 and 4.)*
    - Why 0.1: the cast is 8, so one shelter holding everyone is crowded by 4. At 0.1 that is 0.4 strain a night, under the rain it saves (1.5 strain on about 40% of nights, about 0.6). At 0.2 it would cost more than it saves.
  - `night-contact: { friction: 1, surly: 1, bond: 1, strainGrudge: 1 }`, separate from `meal-contact` so the two can be tuned apart. Declared in [pressures.ts](../../src/core/steps/pressures.ts).
- [x] **Orders step:** [src/core/steps/orders.ts](../../src/core/steps/orders.ts).
  - **Validation:**
    - A shelter build may repeat, costing `build.shelter` for the first and `build.shelterAfter` after that. The rack can still be built only once.
    - `sleep` keys must be known colonists, and values must be `null` or the index of a shelter that exists after today's build.
  - **Applying it:** build first. A new shelter takes everyone at the fire, in id order. Then apply the `sleep` moves, each colonist leaving whatever list they were in. Write `shelters` once.
  - **Event:** the `built` event keeps `what: "shelter"`.
- [x] **Night meetings:** [src/core/steps/attendance.ts](../../src/core/steps/attendance.ts) `meetings()`.
  - One night group per shelter, plus one for the fire, each holding its colonists who are not disabled. Groups of one are dropped, and groups are sorted.
  - With no shelters, everyone not disabled is in the one fire group, as now.
  - Update the docstring and the movement.md attendance table.
- [x] **Contact helper:** [src/core/contact.ts](../../src/core/contact.ts).
  - Extend the meal helpers to the off-shift settings: breakfast, dinner and night.
  - Each setting's factor = (hours ÷ work hours) ÷ (group size − 1), where night is 2 hours.
  - Return the intensity block for each setting: `meal-contact` for the meals, `night-contact` for night.
  - Rename `mealGroups` and `mealContacts` to `contactGroups` and `contacts`, and update their callers and tests.
- [x] **Pressures:** [pressures.ts](../../src/core/steps/pressures.ts).
  - The loops over meal contacts now cover night too, reading each setting's own intensity block.
  - Night friction rolls on `friction-night`.
  - Night gains go to the tally's `night` entry.
- [x] **Strain:** [strain.ts](../../src/core/steps/strain.ts).
  - **Rain:** wet = rainy and the colonist is at the fire. `strain-rain` applies per colonist, and the colonist's `wetNights` goes up by 1. The colony's `wetNights` now counts rainy nights on which anyone slept at the fire.
  - **Crowding:** `gain("crowding", amt × (n − room))` for a colonist in a shelter of n > room, called only when the amount is above 0. With crowding at 0, no `crowding` key reaches the Surly event, so the unchanged-behaviour check stays valid. *(Review fix 2.)*
  - **Grudge strain:** includes night through the contact helper, still as one `gain("grudge", total)`.
  - **Text:** add `digest.surly.crowding` lines to [text.json](../../src/content/text.json). They describe a cramped shelter, never a trait or a hidden pressure. This is the only new player-facing text in 3A, and the views test checks it.
- [x] **Player view:** [src/core/playerView.ts](../../src/core/playerView.ts).
  - `shelters: { members: Id[] }[]` and `fire: Id[]`.
  - `nextShelterCost`: `build.shelter` if none stand, else `build.shelterAfter`.
  - `named: [Id, Id][]`: the pairs named by the fight and refusal lines actually shown in today's digest.
    - Export the digest's selection of shown events (the 6-line `picked` list in [digest.ts](../../src/core/digest.ts)) as a function. Both `digest()` and `named` call it, so they always match.
    - Each pair is stored lower id first and deduplicated. *(Review fix 5.)*
  - The `structures` entry for the shelter keeps `built: shelters.length > 0`, so the web plan panel is unchanged until 3B.
- [x] **Save format:** [src/core/save.ts](../../src/core/save.ts) `ordersSchema` accepts `sleep` (string keys, values an integer of at least 0 or null). Old saves still parse; they replay under "The rules have changed".
- [x] **Scripted players:** [src/runner/players.ts](../../src/runner/players.ts).
  - **Build plans:** `withBuilds` counts repeated `"shelter"` entries against `view.shelters.length`, using `view.nextShelterCost`.
    - idle: none.
    - static and rush: rack, then one shelter.
    - detective and oracle: rack, then two shelters.
  - **Static and rush** give no sleep orders: the first shelter takes everyone.
  - **Detective:** remembers every pair in `view.named`. When it has two or more shelters, it assigns everyone, disabled colonists included (they take up room), to a shelter on two occasions: *(Review fix 4.)* on the day after a new shelter is built, and on the day after it learns a new pair.
    - Colonists are placed in id order.
    - Each goes into the shelter with the fewest remembered enemies already in it.
    - Ties go to the shelter with fewer people, then the lower index, keeping each shelter at most ceil(n ÷ shelters).
  - **Oracle:** the same placement, scored by hidden heat and friendship, with the `together` score it already uses for crews. It improves the result with swap passes, keeping shelter sizes.
  - Policies only send `sleep` when it changes something.
- [x] **Gate runs:** [src/runner/targets.ts](../../src/runner/targets.ts) `runSchema.builds` accepts repeated `"shelter"`.
- [x] **Gates:** [src/runner/targets.json](../../src/runner/targets.json).
  - `camp-rack-pays` becomes **`camp-rack-improves`**: the default plan against `builds: []`, at least 15. Unchanged apart from the name, as the brief decided ("the rack and shelters against no buildings"). With the detective's new default plan it compares the rack and two shelters against nothing, so its note and movement.md say it covers all camp buildings. *(Review fix 6.)*
  - `camp-shelter-pays` becomes **`camp-first-shelter-improves`**: `builds: ["rack", "shelter"]` against `["rack"]`, at least 5.
  - New **`camp-second-shelter-improves`**: the detective's default plan (two shelters) against `["rack", "shelter"]`, compared as `pairedDiff`, at least 3.
  - Notes use the brief's wording ("The rack improves results", and so on).
  - The meal gates now count night through the tally.
- [x] **Sweep script, first version:** *(written and run; pass 1 hit the stop rule, see "Sweep pass 1" below; revision 2 replaces its choosing rule)* a new [experiments/shelters.ts](../../experiments/shelters.ts), running the full gate evaluator at each setting, like [experiments/meals.ts](../../experiments/meals.ts).
  - **Pass 1:** `strain-crowding.amt` with both shelter costs at 50.
  - **Pass 2:** first shelter at 30, 40 and 50, and later shelters at 20, 30, 40 and 50, at the chosen crowding value.
  - **Pass 1 values** are 0.025, 0.05, 0.1 and 0.2. *(Review fix 1.)*
  - **Rule for choosing** *(review fix 3)*:
    - Crowding: the lowest value at which `camp-second-shelter-improves` passes and every other gate passes too, so the strain stays "a little".
    - Costs: the highest first-shelter cost, then the highest later-shelter cost, at which every gate passes.
    - If no setting passes the second-shelter gate, or none passes the first-shelter gate, stop and report to the author rather than retune.
- [x] **Tests.**
  - **Orders:**
    - building the first shelter moves everyone at the fire into it;
    - a second build takes no one when no one is at the fire;
    - sleep moves are applied after the build;
    - invalid shelter indexes and unknown colonists are rejected;
    - the rack still can't be built twice;
    - the second shelter costs `shelterAfter`;
    - a sleep order may point at the shelter being built in the same orders. *(Review fix 7.)*
  - **Meetings:** night groups per shelter and the fire; disabled colonists left out; one fire group with no shelters.
  - **Strain:**
    - only colonists at the fire get wet, and their `wetNights` rises;
    - crowding strain at 5 and 6 in a shelter, none at 4, and a shelter of 5 with one disabled member still counts 5;
    - crowding at 0 adds no `crowding` key to a Surly event;
    - the colony's `wetNights` rises once per rainy night with anyone at the fire, not once per person. *(Review fix 7.)*
    - night grudge strain through the helper.
  - **Pressures:** a night-only pair gains night friction and friendship by the formula; `night-contact` at 0 gives none.
  - **Players:**
    - the detective separates a named pair across two shelters and keeps sizes within ceil(n ÷ shelters), counting a disabled colonist;
    - the oracle splits a pair with high hidden heat;
    - the static player sends no sleep orders.
  - **Player view:** `named` lists the pairs from shown fight and refusal lines only, lower id first; a fight ranked 7th on a busy day doesn't appear.
  - **Save:** a save with `sleep` orders round-trips.
  - **Fairness:** the shuffle test still passes.
- [x] **Test helpers and fixtures:** (none needed: every test state comes from `createRun` via `makeState`, so the new fields arrive by themselves) update any hand-built `State` or `Colonist` in [tests/helpers](../../tests/helpers) and [tests/fixtures](../../tests/fixtures) for `shelters` and `wetNights`. *(Review fix 7.)*
- [x] **Unchanged-behaviour check (one-off, not committed):**
  - Rerun the scratchpad `fp_movement.ts` for the static player with `night-contact` at 0 and `strain-crowding.amt` at 0, on standard seeds 1–400 and triangle seeds 1–2,000.
  - Compare against the stage 2 fingerprints in `fp_stage2_on.json`. There must be 0 differences.
  - The static player's single shelter holds everyone, so nobody is at the fire, as before.

## Revision 2: shelter suites

- [x] **Run options:** [src/runner/targets.ts](../../src/runner/targets.ts) `runSchema` and [src/runner/game.ts](../../src/runner/game.ts) `GameConfig`.
  - `tuning?: Record<string, number>`: per-run tuning overrides, applied with `withOverrides` before the runs. They are part of the run's cache key (`specKey` already hashes the whole spec). The effect arms use it to make shelters free; later items' suites can reuse it.
  - `sleep?: "clues" | "even"`: the detective's shelter policy. `clues` is today's policy and the default. `even` places everyone once, on the day after each new shelter, with every score 0, so the split depends only on ids and shelter sizes, never on clues. Any other player given `sleep` is an error.
- [x] **Even policy:** [src/runner/players.ts](../../src/runner/players.ts). `evenSleep` reuses `placeInShelters` and `sleepOrders`, so *even* and *clues* place people the same way until the detective learns its first pair. That keeps the two arms paired.
- [x] **Morale metric:** `earlySurlyShare` in `METRICS`.
  - [game.ts](../../src/runner/game.ts) `RunSummary.earlySurly: { surly: number; colonistDays: number }`, counted over days 0–29, or until the run ends if sooner. Every colonist counts each day, disabled ones included, with Surly judged as `surlyDays` already judges it.
  - Per run: 100 × surly ÷ colonistDays. Over runs: the mean of the per-run values, so `pairedDiff` works through `perRun`.
- [x] **Suites:** [targets.ts](../../src/runner/targets.ts) `targetSchema` gains `suite?: string`. [cli.ts](../../src/runner/cli.ts) `check --suite <name>` runs just that suite, and cannot be combined with `--stage`. `--all` still runs every gate.
- [x] **Effect suite** (`suite: "shelter-effect"`, stage 3, design) in [targets.json](../../src/runner/targets.json). Three arms, each the detective on standard seeds 0–399, with `tuning` setting `build.shelter` and `build.shelterAfter` to 0:

  | Arm | Builds | Sleep |
  |---|---|---|
  | one | shelter, rack | — |
  | even | shelter, shelter, rack | even |
  | clues | shelter, shelter, rack | clues |

  - **`shelter-less-crowding-lifts-morale`**: `pairedDiff` of one − even on `earlySurlyShare`, at least a margin to be set (see the deferred tests).
  - **`shelter-sleeping-apart-lifts-morale`**: `pairedDiff` of even − clues on `earlySurlyShare`, at least a margin to be set.
  - The shelters go up on days 0 and 1, and the rack follows when there is wood for it, in every arm.
- [x] **Cost suite** (`suite: "shelter-cost"`): the two shelter barn gates become price bands.
  - `camp-first-shelter-improves` becomes **`shelter-first-price`**: the same runs and `diff`, but `range: [-5, 10]` in place of `min: 5`.
  - `camp-second-shelter-improves` becomes **`shelter-second-price`**: the same runs and `pairedDiff`, with `range: [-5, 10]` in place of `min: 3`.
  - Notes: below the band nobody would build it; above it, building it is a must.
  - `camp-rack-improves` stays as it is: the rack has no suite yet.
- [ ] **Setting the effect margins:** *(step 1 run; crowding set to 2.5; sleeping apart hit the stop rule, see "Effect suite status" below)*
  1. Run `check --suite shelter-effect` at the defaults (crowding 0.1, both shelters at 50) and record both effects.
  2. Set each gate's `min` to half the measured effect, rounded down to 0.5 points.
  3. If either effect is under 1 point, or has the wrong sign, stop and report to the author rather than retune.
- [ ] **Sweep script** [experiments/shelters.ts](../../experiments/shelters.ts): report, don't choose.
  - Run both shelter suites at crowding 0.025, 0.05, 0.1 and 0.2, with both shelters at 50.
  - Then run the cost suite at first-shelter costs 30, 40 and 50 × later-shelter costs 20, 30, 40 and 50, with crowding at 0.1.
  - Print a table for each; no setting is chosen.
  - The defaults stay at crowding 0.1 and 50 wood for each shelter, unless a gate fails at the defaults: then stop and report.
- [ ] **Tests:**
  - `earlySurlyShare` on hand-built summaries, including a run that ends before day 30;
  - the run schema accepting `tuning` and `sleep`, and rejecting `sleep` for a player other than the detective;
  - `evenSleep` splitting 8 into 4 and 4 by id order, ignoring a named pair;
  - per-run `tuning` reaching the run: a free shelter built on day 0 in a one-run sweep;
  - the suite filter on `TARGETS`.
- [ ] **Design doc:** [docs/designs/movement.md](movement.md).
  - Night cells in the rule table.
  - Stage 3A results: the sweep-pass-1 table, the suites and why (the barn is a trend check), the measured effects and margins, the price-band values, the sweep tables, and work's share now that night counts.
  - Rename the gate rows in the stage 2 sweep table to the new IDs, with a note.
- [ ] **Run everything:** `npx tsc --noEmit`, `npx eslint src tests experiments`, `npx vitest run`, and `npm run -s check -- --all`. All 13 design gates must pass (the effect suite adds two gates, not one) at the defaults.

## Revision 3: a flat night penalty

The author chose a flat penalty over stronger night contact: grudges still grow at work, and the shelter decides whether a colonist can get away from them at night.

- [x] **Rule:** `strain-night-grudge: { amt }`, declared in [strain.ts](../../src/core/steps/strain.ts). Each night, a colonist gains amt strain for each person in their night group (their shelter, or the fire) whom they resent, at `strain-grudge.threshold` or more. It depends on neither the night's hours nor the group's size. It is added into the one `gain("grudge", …)` call, only when above 0.
- [x] **No double count:** night no longer feeds the contact-scaled grudge strain. `night-contact.strainGrudge` is removed from [tuning.json](../../src/content/tuning.json), and the strain step's contact loop skips night. Night friction, the Surly companion and friendship keep the contact formula.
- [x] **Feelings policy:** `sleep: "feelings" | "even"` for the oracle. `feelings` is its existing policy and the default; `even` is the same control the detective uses. `clues` stays detective-only, and `feelings` oracle-only.
- [ ] **Effect gates:**
  - `shelter-less-crowding-lifts-morale`: unchanged (detective, one − even, at least 2.5).
  - New **`shelter-sleeping-apart-works`**: the oracle, free shelters, `even` − `feelings` on `earlySurlyShare`, paired. It proves the mechanic, apart from the detective's skill.
  - `shelter-sleeping-apart-lifts-morale` (detective, `even` − `clues`): kept if its measured effect is at least 1 point. Otherwise it is removed, and the movement doc records it as stage 4's question (clues come too late).
- [ ] **Try several amounts:** *(run; no amount works, see "Night penalty status" below)* run both shelter suites with `strain-night-grudge.amt` at 0.05, 0.1, 0.2 and 0.4. Choose the lowest amount at which `shelter-sleeping-apart-works` is at least 1 point and every other gate passes. Set its margin to half the measured effect. If none passes, stop and report.
- [x] **Tests:** the flat penalty for one and two resented shelter-mates, the same at shelter sizes 2 and 6, none at 0, and none from night through the contact loop; the oracle's `even` policy; the schema rejecting `feelings` for the detective and `clues` for the oracle.

## Night line status: stopped for the author

The author chose a separate night line so players get the signal: `strain-night-grudge.threshold` is 2 (work's line stays 4), and the night penalty is its own Surly cause, `night grudge`, with its own digest lines.

| Night penalty | Less crowding (one − even) | Apart, detective | Apart, oracle | First price (−5 to 10) | Second price (−5 to 10) |
|---|---|---|---|---|---|
| 0 | 4.87 | 0.00 | 0.03 | 7.50 | −1.25 |
| 0.1 | 5.36 | 0.08 | 0.18 | 10.25 ✗ | 0.25 |
| 0.2 | 6.37 | −0.03 | 0.12 | 14.25 ✗ | 1.75 |
| 0.4 | 9.37 | 0.14 | 0.17 | 12.50 ✗ | 6.75 |
| 0.75 | 15.91 | 0.20 | 0.51 | 4.50 | 14.50 ✗ |

Probe, a split aimed straight at dislike (hidden grudge of 2 or more), against the even split: 0.11 at penalty 0.1, 0.31 at 0.2, 0.98 at 0.4. The penalty's value comes almost all from having fewer people in each shelter, which the even split already gets; choosing who sleeps where adds little, even with perfect knowledge.

## 60-day window status

The author chose a 60-day morale window (`MORALE_DAYS` in [game.ts](../../src/runner/game.ts)). Effect and cost suites, by night penalty:

| Night penalty | Less crowding | Apart, detective | Apart, oracle | First price | Second price |
|---|---|---|---|---|---|
| 0 | 4.87 | 0.00 | 0.03 | 7.50 | −1.25 |
| 0.1 | 4.88 | 0.05 | 0.03 | 8.00 | −1.00 |
| 0.4 | 5.48 | −0.02 | 0.03 | 8.75 | 1.50 |
| 0.75 | 6.31 | 0.20 | 0.10 | 10.50 ✗ | 2.75 |
| 1.5 | 8.26 | 0.65 | 0.23 | 9.50 | 5.50 |
| 3 | 9.62 | 1.10 | 0.40 | 3.00 | 8.75 |

Probe (oracle, penalty 0.4, days 0–59, 100 seeds): resented shelter-mates per 100 colonist-nights fall from 1.37 (even split) to 0.42 (split by feelings). The split works; resentment at a grudge of 4 is too rare for it to matter. The oracle's split also scores heat, not resentment, so its gate understates what a targeted split could do.

## Night penalty status (30-day window)

Every gate at night penalties 0.05, 0.1, 0.2 and 0.4 (all others pass at each):

| Gate | 0.05 | 0.1 | 0.2 | 0.4 |
|---|---|---|---|---|
| Sleeping apart works (oracle) | −0.1 | −0.1 | −0.0 | −0.0 |
| Sleeping apart, detective | 0.0 | 0.0 | 0.0 | 0.0 |
| Less crowding | 5.0 | 5.0 | 5.0 | 5.0 |
| Second shelter's price | −1.3 | −1.0 | −1.0 | 1.5 |

Cause: resentment at the threshold (a grudge of 4 or more) is rare in the first 30 days. The share of colonist-days resenting anyone is 0.1% in week 1, 1.8% in week 2, 6.2% in week 3, 10.2% in week 4, 12.8% in week 5 and 20.4% in weeks 7–8. The 30-day morale window ends as grudges begin.

Crowding table (shelter suites): less crowding gives 1.0, 2.1, 5.0 and 13.9 at crowding 0.025, 0.05, 0.1 and 0.2; first shelter's price 12.3, 11.3, 8.0, −8.0. Only 0.1 keeps both inside their gates.

Cost table: the first shelter's price is 11.0 at 30 wood, 10.5 at 40 and 8.0 at 50 (band −5 to +10). The second shelter's price runs from 4.8 (30/20) to −1.0 (50/50).

## Effect suite status: stopped for the author

Measured at the defaults (crowding 0.1, night contact 1), detective, standard seeds 0–399, paired:

| Gate | Effect (Surly share, points) | Result |
|---|---|---|
| Less crowding lifts morale (one − even) | 5.0 | margin set to 2.5 |
| Sleeping apart lifts morale (even − clues) | −0.0 | under 1 point: stop |

Probes:
- The detective's clues come late or never: in 269 of 400 runs it sees no fight or refusal at all, and where it does, the median first clue is on day 31. Only 76 of the 400 paired runs differ at all.
- Splitting by hidden feelings (the oracle's score) instead of clues gives 0.04 points. So the shelter mechanic itself barely moves morale: a night with a resented shelter-mate counts 2 hours ÷ 9 ÷ (n − 1) of a shift, about 0.07 at n = 4.
- Cost suite at the defaults: first shelter +7.3, second −1.5, both inside −5 to +10.

## Sweep pass 1: why the suites exist

Pass 1 (both shelters at 50 wood) found no crowding value that passes every gate:

| Crowding | First shelter (≥ 5) | Second shelter (≥ 3) | Work share (≥ 70) |
|---|---|---|---|
| 0.025 | 12.3 | −1.8 ✗ | 71.8 |
| 0.05 | 10.3 | −1.3 ✗ | 71.5 |
| 0.1 | 7.3 | −1.5 ✗ | 71.1 |
| 0.2 | −6.8 ✗ | 9.3 | 70.7 |

Probe at crowding 0.1: a free second shelter gives +5.0, with night contact off it gives 0.0, and crowding 0.4 makes the first shelter cost 51.3 points. The split helps; the 50 wood is what makes it a loss. Pass 2 (costs) was not run; revision 2 replaced it.

## Exclusions agreed before review

- **Stage 3B items:** the web plan panel's shelter building and assignment, "who slept where" in the day report and the CLI log, and the end-screen and CLI wording for per-colonist wet nights. Until 3B the web game behaves as now: it can build one shelter, which takes everyone.
- **Couple-apart at night:** stage 5.
- **Eating alone and sleeping out:** stage 4.
- **Night intensity is not swept;** it stays at 1. If a gate fails because of night contact, stop and report.
- **Old saves:** they replay under "The rules have changed".

## Deferred empirical tests

- [⏳ ACK] **The effect margins are set from one measurement.** Half the measured effect leaves room for noise and later tuning; paired seeds keep the noise small. If an effect is under 1 point, the author decides.
- [⏳ ACK] **The −5 to +10 price band is a judgement call** about what makes a build "worth considering". The sweep's cost table shows how far it sits from the edges.
- [⏳ ACK] **The Surly share over the first 30 days stands for morale.** It is what the player sees, but it misses strain below the Surly line. Mean strain could be added later as a second measure.
- [⏳ ACK] **The detective's split uses only the fight and refusal pairs shown in the digest.** The digest shows at most 6 lines a day, so some clues are cut on busy days. That is deliberate: it is what a player sees.

---

### 🔍 Assumption Lifecycle Legend:
- `[⚠️ UNVERIFIED]`: Siloed external contract. Requires indisputable evidence to verify.
- `[⏳ ACK]`: Acknowledged assumption. Factual evidence unavailable; risk accepted and opaque-box empirical test strictly scheduled.
