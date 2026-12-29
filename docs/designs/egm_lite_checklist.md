# EGM-lite checklist: all-day movement, stage 3A (shelters: engine, players, gates)

**Task:** let the colony build more than one shelter and choose who sleeps where.
- Anyone at the fire gets wet when it rains.
- A shelter of more than 4 is crowded: dry, but with a little strain each night.
- Night meetings follow the shelters, and night contact switches on with the stage 2 formula.
- Every scripted player gets a shelter policy, and the camp gates are restated.
- Sweep the shelter costs and the crowding strain.

Stage 3B (plan panel, day report, CLI log, end-screen wording) gets its own checklist after this one is reviewed.

**Review baseline:** commit `fd516e6` on `claude/eloquent-hamilton-xvxv2c`, with a clean working tree. The stage 2 checklist is in git history at `6dd7bf2`.

**Chosen approach:** option A in [egm_lite_alternatives.md](egm_lite_alternatives.md). Each built shelter is a list of who sleeps there. A new shelter takes everyone at the fire.

## Change targets

- [ ] **State and orders types:** [src/core/types.ts](../../src/core/types.ts).
  - `State.shelters: Id[][]`, one list per built shelter, starting empty in [init.ts](../../src/core/init.ts). Anyone in no list sleeps at the fire.
  - `Colonist.wetNights: number`, starting at 0.
  - `Orders.sleep?: Record<Id, number | null>`: move a colonist to a shelter (by index) or to the fire (null).
  - A new write path, `{ shelters: true }`, that replaces the whole list. Supported in [commit.ts](../../src/core/commit.ts) `pathKey`, `get` and `set`, like `structures`.
- [ ] **Shelter built:** [src/core/snapshot.ts](../../src/core/snapshot.ts) `built("shelter")` returns true when at least one shelter stands. The rack stays in `structures`; shelters are no longer inserted there.
- [ ] **Tuning:** [src/content/tuning.json](../../src/content/tuning.json).
  - `build.shelterAfter: 50`, the cost of each shelter after the first. `build.shelter` stays the first shelter's cost.
  - `strain-crowding: { amt: 0.2, room: 4 }`: each colonist in a shelter of n > room gains amt × (n − room) strain a night. Declared in [strain.ts](../../src/core/steps/strain.ts).
  - `night-contact: { friction: 1, surly: 1, bond: 1, strainGrudge: 1 }`, separate from `meal-contact` so the two can be tuned apart. Declared in [pressures.ts](../../src/core/steps/pressures.ts).
- [ ] **Orders step:** [src/core/steps/orders.ts](../../src/core/steps/orders.ts).
  - **Validation:**
    - A shelter build may repeat, costing `build.shelter` for the first and `build.shelterAfter` after that. The rack can still be built only once.
    - `sleep` keys must be known colonists, and values must be `null` or the index of a shelter that exists after today's build.
  - **Applying it:** build first. A new shelter takes everyone at the fire, in id order. Then apply the `sleep` moves, each colonist leaving whatever list they were in. Write `shelters` once.
  - **Event:** the `built` event keeps `what: "shelter"`.
- [ ] **Night meetings:** [src/core/steps/attendance.ts](../../src/core/steps/attendance.ts) `meetings()`.
  - One night group per shelter, plus one for the fire, each holding its colonists who are not disabled. Groups of one are dropped, and groups are sorted.
  - With no shelters, everyone not disabled is in the one fire group, as now.
  - Update the docstring and the movement.md attendance table.
- [ ] **Contact helper:** [src/core/contact.ts](../../src/core/contact.ts).
  - Extend the meal helpers to the off-shift settings: breakfast, dinner and night.
  - Each setting's factor = (hours ÷ work hours) ÷ (group size − 1), where night is 2 hours.
  - Return the intensity block for each setting: `meal-contact` for the meals, `night-contact` for night.
  - Rename `mealGroups` and `mealContacts` to `contactGroups` and `contacts`, and update their callers and tests.
- [ ] **Pressures:** [pressures.ts](../../src/core/steps/pressures.ts).
  - The loops over meal contacts now cover night too, reading each setting's own intensity block.
  - Night friction rolls on `friction-night`.
  - Night gains go to the tally's `night` entry.
- [ ] **Strain:** [strain.ts](../../src/core/steps/strain.ts).
  - **Rain:** wet = rainy and the colonist is at the fire. `strain-rain` applies per colonist, and the colonist's `wetNights` goes up by 1. The colony's `wetNights` now counts rainy nights on which anyone slept at the fire.
  - **Crowding:** `gain("crowding", amt × (n − room))` for a colonist in a shelter of n > room.
  - **Grudge strain:** includes night through the contact helper, still as one `gain("grudge", total)`.
  - **Text:** add `digest.surly.crowding` lines to [text.json](../../src/content/text.json). They describe a cramped shelter, never a trait or a hidden pressure. This is the only new player-facing text in 3A, and the views test checks it.
- [ ] **Player view:** [src/core/playerView.ts](../../src/core/playerView.ts).
  - `shelters: { members: Id[] }[]` and `fire: Id[]`.
  - `nextShelterCost`: `build.shelter` if none stand, else `build.shelterAfter`.
  - `named: [Id, Id][]`: the pairs named by the fight and refusal lines actually shown in today's digest.
    - Export the digest's event selection from [digest.ts](../../src/core/digest.ts), so the list matches what the player sees.
  - The `structures` entry for the shelter keeps `built: shelters.length > 0`, so the web plan panel is unchanged until 3B.
- [ ] **Save format:** [src/core/save.ts](../../src/core/save.ts) `ordersSchema` accepts `sleep` (string keys, values an integer of at least 0 or null). Old saves still parse; they replay under "The rules have changed".
- [ ] **Scripted players:** [src/runner/players.ts](../../src/runner/players.ts).
  - **Build plans:** `withBuilds` counts repeated `"shelter"` entries against `view.shelters.length`, using `view.nextShelterCost`.
    - idle: none.
    - static and rush: rack, then one shelter.
    - detective and oracle: rack, then two shelters.
  - **Static and rush** give no sleep orders: the first shelter takes everyone.
  - **Detective:** remembers every pair in `view.named`. When it has two or more shelters, it assigns everyone not disabled to a shelter on two occasions: on the day after a new shelter is built, and on the day after it learns a new pair.
    - Colonists are placed in id order.
    - Each goes into the shelter with the fewest remembered enemies already in it.
    - Ties go to the shelter with fewer people, then the lower index, keeping each shelter at most ceil(n ÷ shelters).
  - **Oracle:** the same placement, scored by hidden heat and friendship, with the `together` score it already uses for crews. It improves the result with swap passes, keeping shelter sizes.
  - Policies only send `sleep` when it changes something.
- [ ] **Gate runs:** [src/runner/targets.ts](../../src/runner/targets.ts) `runSchema.builds` accepts repeated `"shelter"`.
- [ ] **Gates:** [src/runner/targets.json](../../src/runner/targets.json).
  - `camp-rack-pays` becomes **`camp-rack-improves`**: the default plan against `builds: []`, at least 15. Unchanged apart from the name.
  - `camp-shelter-pays` becomes **`camp-first-shelter-improves`**: `builds: ["rack", "shelter"]` against `["rack"]`, at least 5.
  - New **`camp-second-shelter-improves`**: the detective's default plan (two shelters) against `["rack", "shelter"]`, compared as `pairedDiff`, at least 3.
  - Notes use the brief's wording ("The rack improves results", and so on).
  - The meal gates now count night through the tally.
- [ ] **Sweep script:** a new [experiments/shelters.ts](../../experiments/shelters.ts), running the full gate evaluator at each setting, like [experiments/meals.ts](../../experiments/meals.ts).
  - **Pass 1:** `strain-crowding.amt` at 0.1, 0.2 and 0.4, with both shelter costs at 50.
  - **Pass 2:** first shelter at 30, 40 and 50, and later shelters at 20, 30, 40 and 50, at the chosen crowding value.
  - **Rule for choosing:** take the setting where every gate passes with the largest `camp-second-shelter-improves` margin, breaking ties toward the higher cost. If no setting passes the second-shelter gate, stop and report to the author rather than retune.
- [ ] **Tests.**
  - **Orders:**
    - building the first shelter moves everyone at the fire into it;
    - a second build takes no one when no one is at the fire;
    - sleep moves are applied after the build;
    - invalid shelter indexes and unknown colonists are rejected;
    - the rack still can't be built twice;
    - the second shelter costs `shelterAfter`.
  - **Meetings:** night groups per shelter and the fire; disabled colonists left out; one fire group with no shelters.
  - **Strain:**
    - only colonists at the fire get wet, and their `wetNights` rises;
    - crowding strain at 5 and 6 in a shelter, none at 4;
    - night grudge strain through the helper.
  - **Pressures:** a night-only pair gains night friction and friendship by the formula; `night-contact` at 0 gives none.
  - **Players:**
    - the detective separates a named pair across two shelters and keeps sizes within ceil(n ÷ shelters);
    - the oracle splits a pair with high hidden heat;
    - the static player sends no sleep orders.
  - **Player view:** `named` lists the pairs from shown fight and refusal lines only.
  - **Save:** a save with `sleep` orders round-trips.
  - **Fairness:** the shuffle test still passes.
- [ ] **Unchanged-behaviour check (one-off, not committed):**
  - Rerun the scratchpad `fp_movement.ts` for the static player with `night-contact` at 0 and `strain-crowding.amt` at 0, on standard seeds 1–400 and triangle seeds 1–2,000.
  - Compare against the stage 2 fingerprints in `fp_stage2_on.json`. There must be 0 differences.
  - The static player's single shelter holds everyone, so nobody is at the fire, as before.
- [ ] **Design doc:** [docs/designs/movement.md](movement.md).
  - Night cells in the rule table.
  - Stage 3A results: the sweep tables, the chosen costs and crowding, the new gate values, and work's share now that night counts.
  - Rename the gate rows in the stage 2 sweep table to the new IDs, with a note.
- [ ] **Run everything:** `npx tsc --noEmit`, `npx eslint src tests experiments`, `npx vitest run`, and `npm run -s check -- --all`. All 11 design gates must pass at the chosen settings.

## Exclusions agreed before review

- **Stage 3B items:** the web plan panel's shelter building and assignment, "who slept where" in the day report and the CLI log, and the end-screen and CLI wording for per-colonist wet nights. Until 3B the web game behaves as now: it can build one shelter, which takes everyone.
- **Couple-apart at night:** stage 5.
- **Eating alone and sleeping out:** stage 4.
- **Night intensity is not swept;** it stays at 1. If a gate fails because of night contact, stop and report.
- **Old saves:** they replay under "The rules have changed".

## Deferred empirical tests

- [⏳ ACK] **The +3-point margin for the second shelter is a judgement call.** Paired seeds cut the noise below the ±2.5 points of unpaired runs, but the real gain may be small. The sweep shows whether any setting reaches it. If none does, the author decides.
- [⏳ ACK] **The detective's split uses only the fight and refusal pairs shown in the digest.** The digest shows at most 6 lines a day, so some clues are cut on busy days. That is deliberate: it is what a player sees.

---

### 🔍 Assumption Lifecycle Legend:
- `[⚠️ UNVERIFIED]`: Siloed external contract. Requires indisputable evidence to verify.
- `[⏳ ACK]`: Acknowledged assumption. Factual evidence unavailable; risk accepted and opaque-box empirical test strictly scheduled.
