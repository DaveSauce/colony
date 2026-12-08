# Colony: Proof-of-Concept Slice

* **Author:** DaveSauce
* **Date:** 2026-11-29 (last updated 2026-12-05)
* **Status:** Brainstorm complete pending author review. Seven Goldfish lenses reviewed the first version. The design was then refined with the author and checked with throwaway Python models (`docs/designs/spike_*.py`). Items marked *(proposed)* come from reviewers and are not yet accepted by the author.

## Overview

Colony is a colony sim where the resource game and a hidden soap opera are one system. The proof-of-concept slice is the smallest playable build that tests that claim. It runs in a web browser as black-and-white text and menus.

**The spike.** 8 colonists are shipwrecked with 120 food (5 days of rations). Their goal is to cut 100 wood and build a barn, which would unlock farming after the spike. There are four work sites: 2 fishing and 2 wood. Crews stay together until the player reorganizes them. Each colonist needs 3 food a day. Storms sometimes stop all fishing. Hunger cuts output, and colonists who go without food long enough are disabled. If every colonist is disabled, the colony perishes. A run ends when the barn is built or the colony perishes. It is scored on days taken, food left over, and how many colonists end fed and content.

**The player's levers.** The player has three:

- assigning colonists to work sites;
- scheduling each colonist's weekly rest day;
- a general starvation rule: feed the workers first, or feed the hungriest first.

The player never controls relationships directly.

**The hidden soap opera.** Each colonist has hidden traits and a hidden job preference. Three **pressures** build and fade:

- **strain**, within each colonist, from hunger, missed rest and a disliked job;
- **grievance**, between two colonists, from everyday friction, rationing resentment, covering for a crew-mate and jealousy;
- **bond**, between two colonists, from working, succeeding and resting together.

Traits set how fast each pressure builds and the **breaking points** where it turns into an incident. Incidents include Surly moods, skipped shifts, disobedience, cold shoulders, arguments, fights, favours, flirts, couples, affairs, harassment and breakups. Attraction is a fixed match between a colonist's type and another colonist's preferred type. A couple forms when attraction is mutual and the bond is strong.

**What the player sees.** The player sees:

- each site's productivity debuff, but not who causes it;
- a morning digest of significant events only (fights yes, skipped shifts no);
- each colonist's mood and a line in their own words, which can name a job or a person ("I'm sick of fishing!", "I can't stand working with Hector").

The player learns *who* is in conflict, never *why*.

**The test case** is a love triangle. Sally and Hector start as a couple on a fishing site, Rachel joins them, and Hector is attracted to both women. In the full game they would start as strangers.

**The slice succeeds if:**

- **(a)** seeded headless runs of the triangle produce a spread of stories: no story above 50% of runs, at least 3 stories above 10%, and "content" below 25%;
- **(b)** a player can tell *who* is in conflict and that it costs output, without being told which trait causes it;
- **(c)** *(proposed, supported by the models)* the player's levers change the outcome: moving people shifts the story mix, and good management lowers the death rate.

## Analysis

> **Note (2026-12-08):** the fight and argument rule in `spike_grievance.py`, `spike_sites.py` and `spike_stage3.py` had a sign bug: a quicker temper made a colonist *less* likely to fight. It has been fixed, and the cast once called "hot-headed" is now called "quick-tempered". The tables below were measured before the fix and are kept as a record; fight counts in particular are now higher. Current numbers are in `barn_spike.md` (file 49).

How to read this section:

- **Sections 1–9** are the original Goldfish review (2026-11-29) of the first version of the concept. Several of their objections were later resolved. See Key Decisions.
- **Sections 10–21** record the design work and model results that followed (2026-12-04 to 2026-12-05).

Seven Goldfish lenses reviewed the concept independently: design, codebase details, zoom-out, comprehension, implementation readiness, structural, and inventive catalyst. Their findings overlap heavily. Merged and ranked:

### 1. Success criterion (a) cannot be measured yet (Blocker; raised by all seven)

"A spread of outcomes" is a set of story labels. The simulator produces numbers. Nothing yet converts a finished run into a label. Three pieces are missing:

- **A structured incident log.** Every incident is recorded as data: day, incident type, who took part, the values before and after, and the causes (each factor's share of the odds, and the random roll). The digest text is generated from this log. The log is the record of truth; the text is not.
- **An outcome labeler.** Written rules assign each finished run to exactly one bucket. Example: "affair" means at least one romance incident between a partnered colonist and someone other than their partner. Add an "other" bucket and a "nothing happened" bucket, because runs that fit neither the named outcomes nor a clear story are a signal too.
- **Numeric targets.** Reviewers suggested numbers in this range: over 200–1,000 seeds, no bucket above 40–50% of runs, at least 4 of the 5 named outcomes above 5%, and "nothing happened" below roughly 15%.

The labels also assumed a starting state the concept never defined. **Resolved by the author (2026-12-04):** in the isolated test, Sally and Hector start as a couple. They start as strangers only in the full game.

**Two layers of outcome.** The author defined bad outcomes by what the player can see: an output drop, a negative digest entry, or a colonist skipping their assigned job. That gives the labeler two separate things to record for every run:

- the **story outcome**, which is hidden and used to measure the spread for criterion (a);
- the **visible symptoms**, which the player sees and which are used to check criterion (b).

A run with a dramatic hidden story and no visible symptoms is a failure of (b), even if it counts toward the spread in (a).

**Risk in the author's symptom list.** An output drop on its own is easy to miss, and that ambiguity is intended. But if it is the *only* symptom in a run, the player has nothing to trace the problem to. Proposed rule: every bad story outcome produces at least one symptom that names a person (a digest entry or a skipped job) within a set number of days.

### 2. The player may not be able to tell whether a move helped (Blocker from comprehension; Major from three others)

Criterion (b) checks that the player can see *who* is in conflict. It does not check that the player can see what *their own move* did. Days pass one at a time, incidents are random, relationships heal, and hunger adds noise. A player who moves Rachel off fishing may see nothing clear for days.

Reviewers proposed:

- **A next-morning reaction line for every crew move.** For example: "Hector went quiet when Rachel joined the boat." It gives fast feedback about who without revealing why. The inventive catalyst framed it as turning a bad placement into a clue instead of wasted days.
- **Crew trend lines in the digest.** For example: "Fishing: 6 of 8, up from 3 since Rachel left."
- **A third success criterion *(proposed)*: the lever works.** Run the same seeds under different scripted placement rules ("never move anyone", "move Rachel on day 5", "move Hector"). The outcome distribution should shift in ways you could predict. If moving people barely changes the outcome, the player's only control does nothing.
- **A stated goal and an end-of-run screen.** With no failure state, a new player does not know what to aim for. A goal such as "keep the colony fed for 30 days" helps, and so does an end screen that finally reveals traits, compatibility and the incidents that mattered. That turns "who but not why" into a puzzle the player can check afterwards and learn from for the next run.
- **A visibility table.** Write down what is always visible (crew goals, crew output, crew difficulty, known couples), what is hinted (profile quotes, digest lines) and what stays hidden (compatibility, trait values, per-relationship modifiers). Any rule that raises the odds of a bad incident, such as a colonist hating their job, needs at least one visible sign. Otherwise the player is punished for something they had no way to see.
- **A digest-only bot in the simulator *(proposed)*.** A simple heuristic reads only the digest text and guesses which pairs are in conflict. Compare its guesses with the hidden state. Low accuracy means the digest is too noisy. If the bot can name traits, the why is leaking.

### 3. A large trait list needs a fixed path to affect anything (Blocker from inventive catalyst; Major from four others)

The author wants a large trait list and will accept the tuning work. Reviewers did not argue against the size. Their concern is the *wiring*. If each incident reads trait fields directly, adding one trait means editing many incidents, and the number of possible interactions grows with traits × incidents × pairs. Proposals:

- **Traits are data, not code.** A trait registry records each trait's ID, range, default value, drift rule and profile-quote hint. Incidents are also data. Each incident lists its preconditions, how its odds are calculated, which traits it reads, and what it changes. The simulation engine never names a specific trait. Adding a trait means adding a data row.
- **Traits feed a few "pressures" *(proposed by inventive catalyst)*.** Each trait contributes to 4–6 shared pressures, such as attraction, grievance, trust, stress and restraint. Incidents check pressures, not traits. Tuning cost then grows with the number of pressures, not with traits × incidents. The trade-off: two traits with the same pressure weights behave identically, so some traits need incidents of their own to feel distinct.
- **One model for character change, not two *(proposed by zoom-out and structural)*.** The concept has three overlapping layers: global trait drift ("Hector becomes less unfaithful"), per-relationship modifiers ("Rachel's morality toward Sally"), and fixed compatibility. Reviewers proposed one directed record per pair, holding compatibility, affinity, attraction, and a list of **memories** (tagged, with a strength and a decay rate). A colonist's effective trait toward someone is their base trait plus modifiers from their memories of that person. "Feud-worthy" becomes a memory that never decays, instead of a separate system.
- **A data check (lint).** Fail if a trait is never read by any incident, if an incident refers to a trait that doesn't exist, or if trait names appear in player-facing text.

### 4. The food and morale loop feeds itself in both directions (Major; design, inventive catalyst, zoom-out, structural)

Low morale lowers output, which causes a shortfall, which causes hunger and blame, which lowers morale further. That spirals down. The comfortable farming crew does the opposite: it hits its goal, bonds, raises morale and keeps hitting its goal. That settles into calm. Healing over time is the only brake mentioned. With no failure state, a run that spirals just stays at the bottom until the last day. Proposals:

- **Hard limits:** every value has a declared range and a cap on how much it can change per day. Effects use curves that level off instead of growing without limit.
- **Pull toward a baseline:** traits and relationships drift back toward each colonist's starting values. A feud flag turns that pull off for one pair.
- **A food store buffer**, so one bad day does not turn straight into hunger.
- **Counterweights *(proposed)*:** long comfort slowly raises restlessness, which increases flirting and attraction incidents. A deep shortfall slowly raises the chance of rallying or mutual-aid incidents. Too much of either feels like the game is cheating.
- **Build the loops in stages, all still in the slice *(proposed by zoom-out)*:** (1) relationships alone, with crews as the only input, until (a) passes; (2) add morale scaling output; (3) add hunger and blame. The simulator can switch each loop off so you can see which one causes a spiral.

### 5. The crew puzzle may get solved once and then go quiet (Major; zoom-out, inventive catalyst, comprehension)

The author's answer, that technology changes colony needs, applies to the full game, not the slice. With fixed compatibility, no stressors and no failure state, a player who finds a calm arrangement never needs to move anyone again. There is also nothing stopping the player from putting everyone on farming. Proposals:

- Crew size limits and skill requirements, so the most harmonious arrangement and the most productive one rarely match.
- A food target that fishing must be staffed to meet.
- Arrangements that slowly wear out: comfort lowers people's guard, and time apart raises longing.
- A small chance of interaction off shift (shared meals, tents), so no pair is completely separated.
- A small cost for moving someone (a settling-in day of lower output, or a short cooldown), so shuffling every day is not the best strategy.

### 6. Seeded runs must reproduce exactly (Blocker from structural; Major from four others)

Criterion (a) only means something if the same seed always produces the same run. Code written with AI help easily brings in `Math.random`, `Date.now`, or loops whose order depends on insertion order. Requirements raised:

- The core is a pure function: `step(state, commands, rng) -> { state, events }`. It imports nothing from React, the browser (DOM) or Node.
- One seeded random number generator is passed into the core. Each subsystem gets its own stream derived from the seed (for example seed + day + pair + incident type), so adding one trait does not reshuffle every other roll. A lint rule bans `Math.random` and `Date` in the core.
- Every trait, incident and colonist has a stable string ID. Colonists and pairs are always processed sorted by ID.
- Each day runs in a fixed, written order of phases: apply crew changes, then work and output, food and hunger, roll incidents, apply changes, drift and decay, and finally write events. All incidents read the state as it stood at the start of the day, and their changes are applied together at the end. This stops the order in which pairs are processed from biasing results.
- Player crew changes are queued commands that take effect at the next morning. A run is then fully defined by seed + content version + list of commands. The headless runner uses the same command format for its scripted strategies.
- Every run log is stamped with the seed, a hash of the content files and the engine version. Seeds are only compared within the same content version. When rules change, the stored reference results need re-recording; that is expected, not a bug.
- Tests: the same seed run twice must produce identical event logs. Property tests (fast-check) check that values stay in range and are never NaN.
- If seeds should reproduce on React Native later as well as on the web, avoid `Math.exp`, `Math.pow` and similar functions in the odds calculations. Different JavaScript engines can return slightly different results for them.

### 7. Keep the hidden information hidden in the code itself (Major; structural, implementation readiness, inventive catalyst, design)

"Never tell the trait" is a design promise. If the digest and profile code can read the full hidden state, a template will eventually print a cause. Separate three layers: **hidden state** → **an event log of things an advisor could observe** → **presentation** (digest, profiles). The digest reads only the observable events. Profile quotes come from one function that returns hint keys, never values. The UI reads a separate player-view of the state. The full state is available only to the core, the headless runner, and a developer "why" view that is left out of player builds.

### 8. The digest needs a length budget and text variety (Major; comprehension, structural, codebase details)

Eight colonists, daily incidents and many traits will produce either a wall of text or the same line every day. Proposals:

- A budget: one food line plus at most three social lines, ranked by effect on output and by how new they are.
- Repeats are merged into trend lines: "Sally has avoided Hector for 5 days."
- Endings are reported: "Sally and Hector worked side by side again." An ending is the reward for a good move.
- Shortfalls name who is blamed: "Fishing came up short; Hector blames Rachel."
- Text variety comes from Tracery grammars, or from fragments keyed by setting and relationship stage, kept in content files separate from incident rules.
- If an LLM is used at all, it is used offline while writing content to produce template variants. At runtime it would break reproducibility, cost money per player, and risk revealing the why.

### 9. Debugging needs a record of causes (Blocker from codebase details; Major from comprehension)

The player never sees why. The author must. Each incident should record the candidate incidents, each factor's contribution to the odds, the random roll and the result. Build an `explain <seed> <day>` command for the command line, plus a developer-only "why" panel in the UI. Each headless run also writes one row per day: food per crew against its goal, morale, relationship values, trait values, incident counts by type, and how many values are stuck at a limit. The runner then reports how much values change in the second half of a run (near zero means the run went flat) and how often values hit their limits (a spiral). Plot the output with an existing tool; don't build charts.

### 10. Spike economy (author proposal, 2026-12-04) and a first check

**Proposed rules:**

- **Fishing:** each fisher brings in 0–10 food per day.
- **Wood:** each woodcutter brings in 2 wood per day. The author's notes call this "Forest" or foraging; it needs one name, because "foraging" earlier meant food.
- **Spike goal:** collect 100 wood to build a barn, which sets up the farm. Farming, which gives steadier food, comes after the spike.
- **Food need:** each colonist needs 3 food per day to stay fully active. After 3 short days in a row, a colonist produces half as much, rounded down. They need 3 fully fed days in a row to recover.
- **Rest:** each colonist needs 1 rest day per week. Without it they become **Surly**, which makes their reactions to incidents worse (roughly +1). The exact mechanism is not yet defined.

**First check.** A throwaway Python script ran 500 runs per setting. It had 8 colonists, rest days rotating through the week, and no relationships or drama. Food was split evenly.

| Fishers per day | Barn built | Average day | Runs ending with most colonists on half output (no food carried over / food carried over / carried over plus 30 starting food) |
| --- | --- | --- | --- |
| 3 | 100% | ~23 | 100% / 100% / 100% |
| 4 | 100% | ~29 | 99% / 94% / 76% |
| 5 | 100% | ~32 | 71% / 26% / 3% |
| 6 | 100% | ~60 | 30% / 2% / 0% |

**What it shows:**

1. **Starving everyone is the fastest way to win.** Hunger only halves output. Wood rounds down from 2 to 1 but never reaches 0. So putting nearly everyone on wood and letting them starve builds the barn sooner than feeding them does. As written, the goal punishes looking after the colony.

   Hunger has to block the goal. Options:
   - starving colonists refuse work, which feeds directly into the disobedience mechanic;
   - the barn needs fed builders;
   - hunger makes colonists Surly.

   Tying hunger to disobedience and Surly is the option that makes the economy and the drama one system.
2. **Five fishers is a knife-edge.** The average catch (25 food) barely covers the need (24). Whether leftover food carries over to the next day changes the spiral rate from 71% to 26%. A starting food stock of 30 changes it to 3%. Carry-over, spoilage and starting stock need decisions.
3. **The recovery rule locks in spirals.** Once several colonists are on half output, food can't reach 3 full days in a row, so they never recover.
4. **Random fishing hides the drama.** At 0–10 per fisher, one day's catch varies far more than the loss from one skipped shift. The player can't tell drama from luck, which runs against criterion (b). A narrower range (for example 3–7), or catches based on skill, would let a disobedient colonist show up in the numbers.
5. **There is no farm during the spike.** "Sally goes to the farm" can't happen until the barn exists. In the spike she would go to the woods or stay idle.
6. **Who schedules rest?** If the player does, rest is a second lever, which goes against the proposed non-goal. If it happens automatically, the player has nothing to decide about it.

### 11. Spike economy, revision 2 (author changes, 2026-12-04)

**The author changed these rules:**

- **Rest days:** the player schedules them.
- **Catch:** each fisher brings in 3–7 food per day.
- **Storms:** random weather can stop all fishing. The model used a 10% chance per day, with each storm lasting 1–3 days.
- **Surly:** starving colonists also become Surly. That stacks with the Surly from missing a rest day.
- **Half output:** starts after 2 short days in a row. Ends after 2 full days in a row.
- **Disabled:** after 7 starving days a colonist produces nothing. 2 full days bring them back to half output, and 2 more bring them back to normal.

The model is saved as `docs/designs/spike_econ_sketch.py`.

**Results:**

1. **The disabled rule closes the starvation exploit.** Putting nobody on fishing now never finishes the barn.
2. **With no starting food, the colony is short by design.** At most 7 colonists work on any day, because one rests. If all 7 fish, they average about 35 food on a calm day, or about 29 a day once storms are counted. The colony needs 24, so almost nobody is free to cut wood. Even the best strategy tested only builds the barn in about half of runs, and the colony is hungry for most of the run. A strategy that keeps a food reserve, with everyone fishing when stocks run low, does better than any fixed split. Once a spiral starts it never recovers, so the first long storm usually decides the run. That's a cliff, not tension.
3. **With a starting stock of 120 food, the colony can eat its way to the barn.** One fisher plus six woodcutters spend the stock and finish the barn by about day 10, before hunger bites. Raising the catch, cutting the food need or making the barn cheaper only makes that rush easier.

**What this means:** the spike's goal can't just be "build the barn". Any goal that ends the moment the barn exists rewards spending everything to get there. The goal needs to measure the colony's condition *after* the barn as well. Options:

- a fixed season length, with the colony scored at the end;
- the barn also requires a food store for winter;
- the spike keeps running after the barn until the farm starts producing.

Until the goal is set, tuning the numbers can't tell an interesting setting from one that is merely exploitable.

### 12. Run score and starting food (author decisions, 2026-12-04)

**Decisions:**

- **Run score.** Each run is scored on three things: how many days the barn took, the food left in the store, and how many colonists are happy and fed when the barn is finished. A collapse at barn time is a bad outcome, because the barn does not arrive full of food.
- **Spike scope.** The spike still ends when the barn is built.
- **Starting food.** Colonists start with a modest food store.

**Model:** `docs/designs/spike_econ_score.py`. The weights are guesses:

| Item | Points |
| --- | --- |
| Each day taken | −2 |
| Each day of rations left (24 food) | +5 |
| Each colonist who ends fed, at full output and not Surly | +10 |
| No barn by day 150 | run scores 0 |

**Results (400 seeds per policy):**

| Starting food | Best policy | Best fixed split | Rush (1 fisher, eat the stock) |
| --- | --- | --- | --- |
| 0 | 67 (barn 52%) | 48 | 0 (never builds) |
| 48 (2 days) | 104 (barn 70%) | 86 | 0 |
| 72 (3 days) | 115 (barn 74%) | 102 | 0 |
| 96 (4 days) | 133 (barn 78%) | 119 | 53 (barn 41%) |
| 120 (5 days) | 151 (barn 80%) | 141 | 129, nearly risk-free |

**What it shows:**

1. **A store of 72–96 food (3–4 days) is the useful range.** Rushing fails or scores poorly there, and a player who keeps a food reserve beats any fixed split by 13–15 points. At 120, rushing scores almost as well as careful play and almost never fails, so a cautious player would rush.
2. **The weight on days sets the play style.** At −2 per day, quick and risky play wins. At −1 per day, the best policy becomes 6 fishers with a large reserve: slow and safe. With a store of 96, the score at −1 per day was 167 for the best policy and 57 for the rush. Choosing the weights means choosing which style the spike rewards.
3. **Good play still loses about 20–25% of runs.** Scores are spread widely (about ±70 points), almost entirely because of runs that score 0. The cause is the spiral: a long storm pushes colonists to half output, the colony can't produce 2 full days of food in a row, and it never climbs out. Drama will add more pressure later, so the baseline's failure rate needs to be set on purpose, not left as a side effect.
4. **The "happy and fed" term barely separates strategies yet.** Every policy that builds the barn ends with nearly all colonists fed. It will matter once Surly comes from relationships too, not only from hunger.

### 13. Recovery and storms (2026-12-04)

**Author's concern:** storms are random and disastrous. They should add pressure, not create an obstacle the colony can't get past.

**Question tested:** can a starving colony recover if everyone fishes? Model: `docs/designs/spike_econ_recovery.py`. Every colonist starts on half output with an empty store, and all working colonists fish.

**Result:** with food split evenly, the colony **never** recovers, even with no storms at all.

The reason is arithmetic, not bad luck:

- the best possible half-output catch is 3 food per fisher (7, halved and rounded down);
- 7 fishers × 3 food = 21 food;
- the colony needs 24 food a day.

An even split therefore never gives anyone 2 full days in a row, so nobody ever leaves half output. Storms only push the colony over that edge; they don't create the trap.

**Fix tested: rationing by whole portions.** Hand out full 3-food portions to as many colonists as the store allows, healthiest first, and give the rest nothing that day. Those colonists recover after 2 days and catch more, and the colony climbs out. Results:

- Recovery in 99% of runs, in a median of 4 days, even with the current harsh storms.

In the full scored model:

| Feeding | Storms | Barn built (well-played) | Score spread | Does a food reserve beat a fixed split? |
| --- | --- | --- | --- | --- |
| Even split | Harsh (10%/day, 1–3 days, no fishing) | 66–80% | ±75 | yes, by 6–15 points |
| Rationing | Harsh | 99–100% | ±20–30 | yes, by about 10 points with 72–96 starting food |
| Rationing | Mild (5%/day, 1–2 days, half catch) | 100% | ±6 | no: 5 fishers, no reserve, every time |

**What it shows:**

1. **The real cliff was the even split, not the storms.** With rationing, the current storms add pressure without wiping out the colony.
2. **Rationing plus mild storms is too easy.** One fixed split wins every run, so the player has no decisions to make. If storms get milder, something else has to supply the pressure. Drama is meant to do that later, but the economy-only baseline then tests nothing.
3. **Rationing is a natural hook for drama.** Whoever goes without food that day is a ready-made source of resentment once personalities exist.
4. **Open question: who decides the rationing?** It could be an automatic rule (healthiest first, as modelled) or a player choice. A player choice is a new lever beyond crew assignment and rest days.

### 14. Who eats: character-driven rationing (author decisions, 2026-12-04)

**Decisions:**

- **Characters decide who eats,** based on a Greed or Aggression score.
- **The player sets a general "starvation rule":** feed the workers first, or feed the hungriest first.
- **Starving characters must get at least 1 food a day,** or they become disabled.

**Model:** `docs/designs/spike_econ_rationing.py`. Greed is a placeholder until traits exist: 0–3 randomly chosen colonists are "greedy". Each day runs in this order:

1. Greedy colonists take a full portion first, ignoring the player's rule.
2. Everyone else gets 1 food.
3. Leftover food tops up portions to full, in the order the player's rule sets.

**Results (current storms):**

| Version of the zero-food rule | Recovery test: recovered | Full spike with 96 starting food: failed |
| --- | --- | --- |
| Applies to everyone | ~52% | ~25–29% |
| Applies only to colonists already on half output | ~54% (workers first) / ~30% (hungriest first, no greed) | ~13–19% |

**What it shows:**

1. **A new cliff: a colony that is entirely disabled can never recover.** One storm while the store is empty and everyone is starving gives everyone 0 food, which disables the whole colony. Disabled colonists catch nothing, and fishing is the only source of food, so the run is stuck forever.

   The slice has no failure state, so this is a hidden one: the colony stalls instead of ending.

   Options:
   - a small food source that doesn't depend on fishing, such as scavenging shellfish on the beach for 1 food, open even to disabled colonists;
   - disable a colonist only after 2 days in a row with no food;
   - let disabled colonists recover on minimum rations rather than full ones.
2. **"Feed the hungriest" is the kinder-sounding rule and does worse in a crisis.** It sends food to the colonists who catch the least. With no greed, 30% of colonies recovered under it, against 54% under "workers first". That makes the player's rule a real moral trade-off, which fits the project's ethics theme and creates drama.
3. **Greed slightly *helps* survival in a crisis.** Greedy colonists stay fed and keep fishing. Selfish colonists carrying the colony is a good source of resentment. The cost should show up through relationships once traits exist.
4. **Greed overrides the player's rule.** That is disobedience, like Sally working on the farm, so it should probably produce the same kind of visible symptom in the digest.

### 15. Zero-food rule, colony death, and storm length (author decisions, 2026-12-04)

**Decisions:**

- **Zero-food rule:** any colonist who gets no food for 2 days in a row becomes disabled.
- **Colony death:** a colony where every colonist is disabled perishes. **This adds a failure state to the slice.** It replaces "no failure state". A run now ends when the barn is built, or when the colony perishes, which scores 0.
- **Resentment from rationing:** hungry and starving colonists resent the ones getting food. That applies to greedy colonists, and equally to workers fed first under the "feed the workers" rule. **This is deferred until relationships are added. It is not part of the economy spike.**

**Results** (`docs/designs/spike_econ_rationing.py`, 96 starting food, "workers first", 1 greedy colonist, 300 seeds per policy):

| Storms | Best-scoring policy: score / perished | Safest policy: score / perished |
| --- | --- | --- |
| 10%/day, 1–3 days, no fishing (current) | 147 / 16% | 134 / 9% |
| **10%/day, 1–2 days** | **171 / 6%** | **149 / 1%** |
| 5%/day, 1–3 days | 183 / 2% | 177 / 0.3% |
| 5%/day, 1–2 days | 192 / 0.7% | 189 / 0% |

**What it shows:** a 3-day storm with a thin food store is what kills colonies. It means 2 days in a row with no food for everyone, so the whole colony is disabled. Capping storms at 2 days, as frequent as now, leaves a real choice:

- the fastest play scores about 171 and perishes in about 6% of runs;
- careful play scores about 149 and perishes in about 1%.

That matches the author's wish for storms that add pressure without being impossible to survive, and it is inside the 5–10% failure target for a well-played colony. Rarer storms make the choice disappear, because the fastest play is barely riskier than careful play.

**Economy baseline for the spike (accepted by the author, 2026-12-04):**

- **Jobs:** fishing at 3–7 food per fisher per day; wood at 2 per woodcutter per day; barn at 100 wood.
- **Food:** 3 food per colonist per day; starting store of 96 (4 days of rations).
- **Storms:** 10% chance per day, lasting 1–2 days, no fishing while they last.
- **Hunger:** half output after 2 short days in a row; recovery after 2 full days in a row. Disabled after 7 starving days, or after 2 days in a row with no food. The colony perishes when every colonist is disabled.
- **Rationing:** greedy colonists take a full portion first. Everyone else gets 1 food. Leftovers top up to full portions under the player's rule (workers first, or hungriest first).
- **Rest:** 1 rest day per colonist per week, scheduled by the player.
- **Score:** −2 per day taken, +5 per day of rations left, +10 per colonist who ends fed and not Surly.

### 16. Personalities for the barn spike: pressures and traits (proposal, 2026-12-04)

**Author decisions:**

- **Model:** relationships run on **pressures**. Traits set how fast each pressure builds (**speed**) and how much pressure it takes before something happens (**breaking point**).
- **Community items:** external items such as better shelter or beds can change speeds and breaking points for the whole colony.

**How a pressure works.** Each pressure is a number that builds from causes and fades back toward a baseline over time. Fading is the "relationships heal" rule. Each pressure has a ladder of **breaking points**. Crossing one fires an **incident**. The incident is what the digest can report, and it can also change output, food, pressures or traits. A small set of **scars** (an affair found out, a fight) leave a lasting mark that doesn't fade. Scars are the "feud-worthy" rule.

#### Attraction is a type match, not a pressure (author decision, 2026-12-04)

A pressure model would make everyone who works together slowly become attracted to each other. Instead:

- Each colonist has a **type** (1–4) and a **preferred type** (1–4).
- A is attracted to B if B's type is A's preferred type. That's a 25% chance in each direction, and attraction is fixed and does not build.
- There are no genders for now.
- **A relationship exists when two colonists are attracted to each other and their bond has crossed the relationship threshold.**

What this means in numbers, for 8 colonists (28 pairs):

| Kind of pair | Share of pairs | Expected number |
| --- | --- | --- |
| Mutual attraction (a possible couple) | 1 in 16 | about 1.75 per colony |
| One-sided attraction (where rejected flirts and harassment come from) | about 37% | about 10.5 per colony |
| No attraction either way | the rest | |

About 16% of random colonies have **no** possible couple. That doesn't matter for the authored triangle, but it will matter for random casts later.

**Triangles come from shared types.** If Sally and Rachel are the same type, and that's Hector's preferred type, Hector is attracted to both.

**Hidden compatibility is proposed for removal in the spike.** Type now covers attraction, and bond is driven by circumstances and Warmth. That's one less hidden number to tune.

#### Pressures (3)

| Pressure | Held by | Builds from | Fades when |
| --- | --- | --- | --- |
| **Grievance** (A toward B) | each direction of each pair | B eats while A goes hungry (rationing); B near A's partner while A is jealous; B skips work and A covers; being blamed for a shortfall; insults, fights | time, faster with high forgiveness; favours from B |
| **Bond** (A toward B) | each direction of each pair | shared success (crew meets its target); favours; a rescue; resting on the same day | grievance incidents; long separation |
| **Strain** (A) | each colonist | hunger; missed rest day; a job they dislike; a crew full of grievance | full rations, rest, a liked job; community items |

Strain is how the economy feeds into relationships. Grievance from rationing is the resentment the author asked for: hungry colonists resent the ones getting food, whether through greed or the "workers first" rule. It is now in the spike, because relationships are being added.

#### Breaking-point ladders (incidents)

| Pressure | Low | Middle | High |
| --- | --- | --- | --- |
| Grievance | **cold shoulder** (the pair's crew output −10%, digest: "worked in silence") | **argument** (both lose half a day's output) | **fight** (both skip the next day; leaves a scar) |
| Bond | **favour** (shares food, or covers a task) | **flirt**, only if A is attracted to B. A one-sided flirt is rejected, which adds grievance. If the flirter's morality is low, a rejected flirt becomes **harassment**. | **relationship**, if the attraction is mutual. If either is already partnered, this becomes a secret **affair** instead, gated by infidelity and morality, with a daily chance the partner finds out (higher on the same crew). |
| Strain | **Surly** (all of that colonist's breaking points one step lower: the author's "+1 to reactions") | **skips work** (calls in sick) | **disobeys** (works a job they prefer; output still counts) |

Other incidents:

- **Affair discovered:** big grievance from the partner toward both people; a breakup check against forgiveness; leaves a scar.
- **Breakup:** the couple is no longer partnered.

#### Traits for the spike, mapped to pressures and build stage

The build order agreed with the author (2026-12-04) is **strain first, then grievance and bond, then attraction and relationships**. Each trait only changes speeds and breaking points; none has its own code path.

| Trait | Strain | Grievance | Bond | Attraction-gated incidents | Stage |
| --- | --- | --- | --- | --- | --- |
| **Grit** | slower build from hunger and missed rest; Surly later | | | | 1 |
| **Diligence** | slower build from a disliked job; skipping and disobeying later | | | | 1 |
| **Greed** | | others' grievance toward them builds faster when food is short | | | 1 (takes food first) and 2 (resentment) |
| **Temper** (covers "Aggression") | | builds faster; argument and fight sooner | | | 2 |
| **Forgiveness** | | fades faster | | breakup after a discovered affair is less likely | 2 (and 3) |
| **Warmth** | | | builds faster; favours sooner | | 2 |
| **Jealousy** | | builds faster toward anyone close to your partner | | | 3 (needs relationships) |
| **Infidelity** | | | | affair more likely while partnered | 3 |
| **Morality** | | | | affair with a partnered person and harassment less likely | 3 |

Each colonist also has:

- a **type** and a **preferred type**, used for attraction (stage 3);
- a **job preference** (likes or dislikes fishing or wood), which is a source of strain (stage 1).

**Candidates to cut or merge (author to decide):**

- **Grit and Diligence** both protect against strain. Merging them gives one "resilience" trait, at the cost of losing "tough but lazy" characters.
- **Infidelity and Morality** both guard the affair. They cover the two sides of it (the cheater and the third person), and the author used both in the triangle, so the proposal is to keep both.
- **Greed and Temper** both feed grievance, from opposite sides: greed makes others angry, temper makes you angry. Keep both, and check in the simulator that they produce different stories.

#### Community modifiers

Colony-wide settings that change speeds or breaking points for everyone, such as tents (the spike's baseline), better shelter, beds, a fire pit or shared meals. **For the spike:** the data model supports them, and only "tents" exists. Building items is after the barn.

#### Reviewer-style objections to this proposal

1. **Nine traits and three pressures plus a type match is still a lot to tune.** Build in the agreed stages (strain, then grievance and bond, then attraction), and check each stage in the simulator before adding the next.
2. **Temper and Greed both speed up grievance, from opposite sides.** That's intended: greed makes others angry, temper makes you angry. Check in the simulator that they lead to different outcomes.
3. **Affair discovery is the only incident that depends on someone noticing.** Keep it to a simple daily chance for the spike. Witnesses and gossip are out of scope.
4. **Pairing up needs a "partnered" flag on the relationship.** That's one more piece of state, but the affair and breakup outcomes need it.
5. **The triangle tests start with Sally and Hector partnered,** and vary trait values across setup configurations.

### 17. Stage 1: strain (2026-12-04)

**Author decisions:**

- Drop hidden compatibility.
- Keep Grit and Diligence as separate traits.

**Model:** `docs/designs/spike_strain.py`. It adds strain to the accepted economy baseline. Every number below is a first guess.

- **Strain** runs from 0 to 10.
- **Strain builds:**
  - short rations: +2 × (1.5 − Grit) per day;
  - more than 6 days without rest: +1.5 × (1.5 − Grit) per day;
  - a disliked job: +1.0 × (1.5 − Diligence) per day.
- **Strain falls:** −0.5 on a fed day, and −2 on a rest day.
- **Surly:** at strain 4 + 2 × Grit. The colonist's output drops to 75%.
- **Skips work:** at strain 6 + 2 × Diligence, with a 30% chance each day.
- **Disobeys:** at strain 8 + 2 × Diligence. A colonist in a disliked job switches to the job they like, and that output still counts.
- **Traits:** Grit, Diligence and Greed are random from 0 to 1. Greed above 0.7 takes food first.
- **Job preference:** each colonist likes fishing, likes wood, or doesn't care, with a one-in-three chance of each.

**Results** (best policy per case, 200–300 seeds each):

| Case | Score | Perished |
| --- | --- | --- |
| Economy only, rest days scheduled | 171 | 9% |
| Economy only, **no rest days** | 213 | 0% |
| Strain on, rest days, crews **ignore** preferences | 147 | 17% |
| Strain on, rest days, crews **follow** preferences | 164 | 10% |
| Strain on, tough cast (high Grit and Diligence) | 170 | 9% |
| Strain on, fragile cast, crews ignore preferences | 103 | 32% |
| Strain on, fragile cast, crews follow preferences | 142 | 23% |
| Strain on, **no rest days** | 68 | 46% |

**What it shows:**

1. **Without strain, rest days were pure cost.** Skipping them scored 213 against 171. Strain makes rest matter: without rest days the colony scores 68 and perishes 46% of the time.
2. **The first guess at strain did nothing.** With strain falling by 1 per fed day and a disliked job adding 0.5 per day, strain never built up in a well-run colony. Tough and fragile casts scored the same (172 and 170). The numbers in the table come from the tuned setting: strain falls 0.5 per fed day, and a disliked job adds 1.0 per day.
3. **With the tuned setting, personality and the player's choices both count.**
   - Cast alone moves the score from about 103 (fragile) to about 170 (tough).
   - Putting colonists in jobs they like is worth about 17 points with a random cast and about 39 points with a fragile one.
   - Disobedience and skipped shifts now happen often enough to be visible: a fragile cast in the wrong jobs averages about 11 disobedient days and 8 skipped shifts per run.
4. **Open: should job preferences be visible to the player?** If they are, sorting colonists into the jobs they like is an obvious solved step. If they are hidden, the player has to work them out, and disobedience is the clue: Sally walking off to the farm tells the player what Sally prefers. That fits "the digest reports what, not why".

### 18. Stage 2: grievance and bond (2026-12-04)

**Author decisions:**

- **Job preferences are hidden.**
- **The digest reports only significant events.** A fight is reported. A colonist missing work is not.
- **Clicking a colonist shows their mood and a line in their own words,** such as "I'm sick of fishing!". This is how the player learns a preference. In the model, the player learns a colonist's preference only after that colonist complains (is Surly in a disliked job) or walks off the job.

**Model:** `docs/designs/spike_grievance.py`. It adds stage 2 to stage 1. Rules (first guesses):

- **Grievance from rationing:** a hungry colonist gains grievance toward each colonist who ate a full meal, faster toward greedy colonists.
- **Grievance from covering:** a colonist gains grievance toward a crew-mate who skipped.
- **Everyday friction:** each pair in the same group has a 25% chance per day of a small annoyance. A Surly crew-mate annoys everyone in the group.
- **Temper** speeds up grievance and lowers its breaking points. **Bond** slows grievance down. **Forgiveness** speeds up fading.
- **Breaking points:**
  - cold shoulder: −10% output, not in the digest;
  - argument: lost output;
  - fight: both skip the next day, a scar is left, and it is reported in the digest.
- **Bond** builds from working in the same group, a good catch, and resting on the same day. Warmth speeds it up. At a high bond, a fed colonist gives 1 food to a hungry friend.

**Results** (fixed policy: 5 fishers, reserve 48; 150 seeds each):

1. **Without everyday friction, grudges never formed.** Rationing and skipped shifts only happen in a crisis, and fading outpaced them, so no run had a fight. Dropping hidden compatibility removed the everyday source of friction. The friction rule replaces it.
2. **Personality decides a great deal.** With crews of a whole job:

   | Cast | Score | Runs with a fight | Perished |
   | --- | --- | --- | --- |
   | Gentle | 163 | 0% | — |
   | Random | 150 | 13% | — |
   | Hot-headed | 98 | 51% | 39% |

3. **The player's lever only works under two conditions.**

   | Setup | Random cast | Hot-headed cast |
   | --- | --- | --- |
   | Whole-job crews, separate after fights | 150 | 98 |
   | Whole-job crews, separate at the first cold shoulder | 147 | 108 |
   | Groups of ≤3, no separating | 149 | 142 |
   | Groups of ≤3, separate after fights | 150 | 146 |
   | **Groups of ≤3, separate at the first cold shoulder** | **160** (perished 9%) | **157** (perished 11%) |

   - **Small groups.** With only two whole-job crews, moving someone onto the other crew still leaves them with half the colony. Splitting crews into groups of at most 3 (two fishing boats, small wood gangs) makes separating two people possible.
   - **Early warning.** Fights are rare, and most of the cost comes from cold shoulders, which are not in the digest. Separating a pair only after a fight is too late. Separating them at the first cold shoulder, which a player could read from mood lines like "I can't stand working with Hector", is worth 10–16 points and cuts colony deaths.
4. **Feeding rule:** "hungriest first" scored about the same as "workers first" here (148–151 against 149–150). In a well-run colony, food is rarely short enough for the rule to matter.
5. **Learning preferences from complaints** is worth about 22 points (166 against 144 for a player who never learns them).

**Implications:**

- Crews of at most 3 should be part of the spike, pending the author's decision.
- Mood lines should name people ("I can't stand working with Hector") as well as jobs. That tells the player *who*, not *why*, which keeps to the "who but not why" principle.

### 19. Work sites and persistent crews (author decisions, 2026-12-04)

**Author decisions:**

- **Four work sites:** 2 fishing sites and 2 wood sites.
- **Crews persist.** A crew stays together until the player reorganizes it.
- **Each site's productivity debuff is visible to the player,** but the person causing it is not. The player finds the cause by moving people. For example: take Hector off fishing and see whether the debuff goes away.

**Model:** `docs/designs/spike_sites.py`. It contains everything from stages 1 and 2, with these additions:

- The 8 colonists start split across the 4 sites, with 5 on fishing.
- In a food emergency, the wood crews fish as a whole crew.
- Friction and cold shoulders only happen within a site's crew.

Four kinds of player were tested. Every kind except the first also moves a colonist to their preferred job once it has been revealed.

1. **Static:** never reorganizes.
2. **Detective:** when a site shows the debuff, swaps out one member at a time, with the other site of the same job, until the debuff clears.
3. **Detective with moods:** the same, but starts with a colonist whose mood line names a crew-mate.
4. **Omniscient:** knows who holds a grudge against whom. This is a rough heuristic, so it is not a clean upper bound.

**Results** (200 seeds; 5 fishers, reserve 48):

| Cast | Static | Detective | Detective with moods | Omniscient |
| --- | --- | --- | --- | --- |
| Gentle | 149 | 158 | 158 | 159 |
| Random | 132 (perished 17%) | 141 | 148 (perished 14%) | 151 |
| Hot-headed | 115 (perished 26%) | 156 (perished 11%) | 156 | 146 |

**What it shows:**

1. **The visible site debuff makes the crew lever work.** A detective player gains 10–17 points with a random cast and about 42 points with a hot-headed cast. That takes about 6–13 swaps per run, which is a manageable amount of play. Mood lines that name a person add about 7 points with a random cast, and nothing with a hot-headed one, where any swap helps.
2. **New risk: a good player removes the visible drama.** Under any player who reorganizes, fights almost disappear. Per run they fall from 0.3–1.2 to about 0. Fights are the main thing the digest reports, so a skilled player's digest goes quiet. The game turns into a puzzle about debuffs and swaps, not a soap opera. Stage 3 (romance, jealousy, affairs) adds drama that moving people cannot fully prevent, but the problem should be decided on purpose. Options:
   - grudges also build off-shift, at camp and meals;
   - scars and reputations follow people from site to site;
   - accept that good management means a calmer colony.
3. **Death rates are above the 5–10% target** for random and hot-headed casts (11–20%), even with good play. Personality adds pressure on top of the economy baseline, as intended. The economy may need loosening once all stages are in, judged with the full model rather than the economy-only one.

### 20. Stage 3: attraction, couples and the triangle (2026-12-04)

**Author decisions:**

- **Calm, productive workers are the reward for good management.** A quiet digest for a skilled player is acceptable.
- **Traits are fixed for a run.** They are drawn once when the colony is created.

**Fixing the experiment.** The models used one random-number stream for everything. As soon as two players made different moves, they also faced different storms and catches, so comparisons between players were noisy. `spike_sites.py` and `spike_stage3.py` now use separate streams for cast, weather, fish, social events and the player. The same seed now gives the same colony, weather and catches whatever the player does.

With 400 seeds, the earlier oddity (a random cast scoring below a hot-headed cast under the detective player) disappears:

| Cast | Static player | Detective player |
| --- | --- | --- |
| Gentle | 141 ±3 | 155 ±3 |
| Random | 130 ±4 | 156 ±3 |
| Hot-headed | 105 ±4 (perished 33%) | 152 ±3 (perished 14%) |

Under the detective player, cast barely matters. Under the static player, it matters a lot.

**Stage 3 model:** `docs/designs/spike_stage3.py`. Rules (first guesses):

- **Attraction:** each colonist has a type and a preferred type, plus Infidelity, Morality and Jealousy.
- **Flirting:** a colonist may flirt with someone they are attracted to once bond reaches 4 and they are together (same site, or resting on the same day). The chance is 20% per day, multiplied by Infidelity if the flirter is partnered, and by (1 − Morality) if the target is partnered.
- **Accepted flirt:** if the target is attracted back, the flirt is accepted and both bonds rise.
  - Two unpartnered colonists become a couple once both bonds reach 6.
  - If either is partnered, an affair may start instead, gated by Infidelity and Morality.
- **Rejected flirt:** if the target is not attracted back, the flirt is rejected and the target's grievance toward the flirter rises. A second rejection from a flirter with low Morality counts as harassment.
- **Affair discovery:** the partner has a daily chance of finding out: 5%, or 20% if they share a site with one of the pair. Discovery adds a large grievance and a scar, then a breakup check against Forgiveness.
- **Jealousy:** builds only when there is something to see. The partner must have a strong bond with the other person, or have flirted with them, at a site the jealous colonist shares. A first version without this rule made "jealousy" two-thirds of all runs.
- **Couples on different sites:** each partner gains strain.

**Triangle scenario.** Sally and Hector start as a couple on fishing site 1, and Rachel joins them. Sally and Rachel share Hector's preferred type. Rachel is attracted to Hector in 50% of setups. Each run is sorted into one story bucket. "Everyday friction" was added after it turned out to be most of "other".

**Results** (400 seeds, % of runs per story):

| Setup | Content | Everyday friction | Jealousy | Affair | Harassment | Rejected flirt → fight/breakup | Other | Score |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Static player, random cast | 6 | 23 | 36 | 13 | 2 | 1 | 19 | 132 |
| … Rachel always attracted to Hector | 5 | 22 | 37 | 18 | 0 | 0 | 20 | 132 |
| … Rachel never attracted to Hector | 6 | 26 | 38 | 0 | 5 | 4 | 20 | 132 |
| … hot-headed cast | 0 | 60 | 30 | 4 | 2 | 3 | 1 | 111 |
| … gentle cast | 8 | 2 | 6 | 13 | 2 | 0 | 69 | 141 |
| Player moves Rachel away on day 5 | 60 | 39 | 0 | 0 | 0 | 0 | 0 | 134 |
| Detective player | 31 | 51 | 2 | 2 | 0 | 0 | 14 | 152 |

**What it shows:**

1. **Criterion (a) passes for a random cast with a static player,** against the starting pass lines. No bucket is above 50%. Four buckets are above 10%. "Content" is at 6%, under the 25% cap.
2. **The outcomes shift when the setup changes.**
   - Whether Rachel is attracted to Hector moves affairs between 0% and 18%. When she never is, harassment and rejected flirts appear instead.
   - The cast type reshapes the whole chart.
   - Moving Rachel away on day 5 turns 60% of runs into "content" and removes affairs entirely.
3. **Weak points:**
   - Harassment and rejected flirts are rare (0–5%).
   - The gentle cast's "other" (69%) is mostly flirting that never turned into anything. That is a missing bucket, "flirtation", not a failure.
   - Everyday friction dominates hot-headed casts (60%) and detective players (51%).
   - Stories are short. Runs end when the barn is built, about 30–40 days in, which limits multi-step arcs like affair, then discovery, then breakup.
4. **Death rates are 15–29%,** above the 5–10% target. The economy still needs loosening now that all three stages add pressure.

### 21. Economy tuned against the full model (2026-12-05)

**Goal (author):** tune the economy so a well-played colony perishes in the 5–10% target range, now that all three personality stages add pressure.

**Model:** `docs/designs/spike_tune.py`, plus direct runs of `spike_stage3.py`. Each player uses their best policy: 4 or 5 fishers, with a reserve of 48. Results are from 300 seeds.

| Starting food | Cast | Detective player: score / perished | Static player: score / perished |
| --- | --- | --- | --- |
| 96 | Gentle | 161 / 10% | 146 / 15% |
| 96 | Random | 159 / 11% | 138 / 17% |
| 96 | Hot-headed | 155 / 13% | 117 / 25% |
| **120** | Gentle | **171 / 8%** | 163 / 10% |
| **120** | Random | **171 / 8%** | 154 / 14% |
| **120** | Hot-headed | **168 / 9%** | 137 / 20% |

A 150-seed scan also tried more food and fewer storms. All of them make the colony almost unkillable and shrink the gap between good and bad play:

| Setting | Detective: perished | Static: perished |
| --- | --- | --- |
| 144 food | 2.7% | 4% |
| 192 food | 0.7% | 0.7% |
| Storms 7% per day | 2% | 7% |

**Checks at 120 food:**

- **Rushing fails.** Eating the stock with 1 fisher now kills the colony 78% of the time, because strain and grudges punish hunger. In the economy-only model, rushing at 120 food was nearly as good as careful play.
- **The triangle still passes (a)** with a static player:

  | Story | Content | Everyday friction | Jealousy | Affair | Harassment | Rejected flirt | Other |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | Share of runs | 8% | 30% | 30% | 9% | 0% | 1% | 22% |

  No bucket is above 50%, 3 are above 10%, and "content" is below 25%. Affairs fell just under 10%, from 13% at 96 food.
- **With the detective player,** "content" rises to 36% and everyday friction to 50%. That is the "calm is the reward" result the author accepted.

**Decision:** raise starting food from 96 to 120. Storms stay at 10% per day, lasting 1–2 days.

### Ideal Final Result

The inventive catalyst described the end state like this:

- One reproducible simulation core with no React in it.
- Traits are data rows.
- Every run is defined by seed + cast + list of crew moves, and recorded as an incident log.
- The digest, the outcome labeler, the digest-only bot, the regression tests and the developer "why" view all read that one log. The digest simply leaves out the cause fields.
- Adding a trait means writing a data row and a profile quote, then running something like `sim --seeds 500 --scenario rachel-joins-fishing` to get an outcome histogram, the rates of spirals and flat runs, and the bot's accuracy.
- No arrangement of crews stays best for long, and what shifts the best arrangement is the hidden drama.

### Reuse instead of building

- **Seeded random numbers:** pure-rand (it can split one seed into independent streams), seedrandom, or a 10-line sfc32 or mulberry32 function.
- **Data validation:** zod or valibot.
- **Tests:** vitest and fast-check.
- **Headless runner:** a Node script run with tsx, with flags `--seed`, `--seeds`, `--days`, `--scenario` and `--out`, writing JSON lines. Use worker_threads for large sweeps, and random or Latin-hypercube sampling rather than a full grid.
- **Text:** Tracery, or inkjs if incidents grow into branching scenes.
- **Not needed:** an ECS library, a rules engine, a state library, a router, or React Native for Web.
- **Prior work to study:**
  - Storylets: Emily Short's writing, and Failbetter's quality-based narrative.
  - Prom Week and its "Comme il Faut" engine, and Ensemble Engine, its JavaScript successor (check whether it is still maintained before depending on it).
  - Versu.
  - Talk of the Town and Bad News, which are close to the "who but not why" idea.
  - RimWorld: opinions, social fights, its storyteller that paces events, and mood scaling work speed.
  - Crusader Kings II and III: large trait lists, opinion changes that fade over time, secrets, stress. This is the closest match to the trait-drift and per-relationship design.
  - Dwarf Fortress: grudges.

## Goals vs. Non-Goals

* **In-Scope Goals:**
  - 8 hand-written colonists, each with a type and preferred type (attraction), a hidden job preference, and nine traits:
    - Grit, Diligence, Greed;
    - Temper, Forgiveness, Warmth;
    - Jealousy, Infidelity, Morality.
  - The economy baseline in Analysis 15, with the starting food raised to 120 (Analysis 21).
  - Four work sites (2 fishing, 2 wood) with persistent crews, a 1–2 day storm rule, and weekly rest days scheduled by the player.
  - Character-driven rationing: greedy colonists eat first, everyone gets at least 1 food, and the player's general starvation rule decides who gets topped up to a full ration.
  - Hunger states:
    - half output after 2 short days in a row;
    - disabled after 7 starving days, or after 2 days in a row with no food;
    - the colony perishes when every colonist is disabled.
  - The pressures strain, grievance and bond; their breaking-point ladders; and scars (from a fight or a discovered affair) that do not fade.
  - Attraction as a type match. Couples, flirts, affairs, harassment, jealousy and breakups, as in Analyses 16 and 20.
  - Disobedience: a colonist under heavy strain works the job they prefer, and that output counts. The player cannot override it.
  - Visible to the player:
    - each site's productivity debuff;
    - a digest of significant events (fights, harassment, discovered affairs, breakups, new couples);
    - mood lines naming jobs and people.
  - Hidden from the player: traits, job preferences, attraction, and pressure values.
  - Run score: −2 per day taken, +5 per day of rations left over, +10 per colonist who ends fed and not Surly.
  - A simulation core with no React in it, shared by the web UI and a seeded headless runner. Random numbers come from separate streams (cast, weather, fish, social, player). The headless runner labels each triangle run with a story bucket.
  - Success criteria (a) and (b), and *(proposed)* (c).
  - *(proposed)* A structured incident log that records causes, a developer-only "why" view, and a test that the same seed reproduces the same run.

* **Out-of-Scope Non-Goals:**
  - Individual death, murder, injury and disability systems. *(The author wants these later. "Disabled" from hunger is in scope.)*
  - Feuds passed down to dependents. Births, children, aging.
  - Anything after the barn: farming, technology, industry, academia, mining, hunting.
  - Community items such as shelter and beds. The data model supports community-wide modifiers, but only "tents" exists in the spike.
  - Random map generation and a rendered map. Tiles, movement and routing.
  - The store, "bucks" and any monetization.
  - Weather beyond storms, seasons, disease.
  - Graphics resolution and colour progression.
  - Groups standing in for individuals (late game).
  - Religion, government, crime and justice, property.
  - Nutrition, food preservation, and inventory beyond one colony-wide food number.
  - Genders. Attraction is a type match only for now.
  - Non-slice character fields from the paper-notes schema.
  - Gossip, witnesses, and grudges that build off-shift (apart from shared rest days).
  - *(proposed)* React Native and native targets during the slice.
  - *(proposed)* Save and load. *(proposed)* Any backend, or any LLM at runtime.
  - *(proposed)* Procedurally generated colonists. *(proposed)* Audio and localization.

## Alternatives Weighed

- **One relationship-change model alone** (only compatibility, only "time together strengthens whatever is there", or gossip as the main driver). Rejected by author in favour of a mix. The design later moved to pressures with trait-set speeds and breaking points (Analysis 16).
- **Hidden pairwise compatibility.** Dropped by author (2026-12-04). Type-match attraction and everyday friction replace it.
- **Attraction as a pressure that builds with time together.** Rejected by author: it would make everyone who works together become attracted. Replaced by a fixed type match.
- **Keeping the trait list small.** Rejected by author: the trait list is the fun part. The design makes traits cheap to add instead.
- **Merging Grit and Diligence.** Rejected by author: tough-but-lazy characters should be possible.
- **A slice with only the three triangle characters.** Rejected by author.
- **Telling the player the cause (the trait).** Rejected by author. Only *who* is shown.
- **Reporting skipped shifts in the digest.** Rejected by author: the digest reports significant events only.
- **Visible job preferences.** Rejected by author. Preferences are hidden and revealed through complaints and disobedience.
- **Sharing food evenly.** Rejected after modelling (Analysis 13). An evenly fed colony on half output can never recover, because the best possible half-output catch is 21 food against a need of 24.
- **Milder storms (5% per day, half catch).** Rejected after modelling (Analysis 13). They removed every decision. The author's concern was handled by capping storms at 2 days instead (Analysis 15).
- **Whole-job crews (one fishing crew, one wood crew).** Replaced by the author with four sites and persistent crews (Analysis 19). With two crews, separating colonists did nothing.
- **Extra sources of visible drama for skilled players** (off-shift grudges, reputations that follow people). Rejected by author: calm, productive workers are the reward for good management.
- **Starting food of 96 or 144 and up.** At 96, well-played colonies die 10–13% of the time. At 144 and above, good play barely beats doing nothing. 120 was chosen (Analysis 21).
- **Murder, injury and violence beyond a fight.** Deferred by author.
- **Still open:**
  - pure emergence, or a pacing "director";
  - hand-building the social simulation, or adopting a library such as Ensemble Engine;
  - an advisor who is always truthful, or one who sometimes misreads events (reviewers suggest always truthful).

## Key Decisions & Staging for Next Steps

**Decided:** everything listed under In-Scope Goals. Also:

- TypeScript, web first.
- A solo hobby project built with AI assistance, with no deadline.
- Build order inside the spike:
  1. economy;
  2. strain (stage 1);
  3. grievance and bond (stage 2);
  4. attraction and relationships (stage 3).

  Check each step against the headless runner before adding the next.

**Settled earlier open questions:**

- Bucket rules for (a) exist in `spike_stage3.py`.
- A run ends at the barn or when the colony perishes, typically 30–40 days in.
- Traits work through pressures, with scars as the feud rule.
- The food store and its buffer are settled.
- Crews are 4 persistent sites, and moving someone costs nothing.
- Players can see site debuffs and mood lines; preferences are hidden.

**Open questions to carry into `/egm-draft`:**

1. **Story gaps:** harassment and rejected flirts are rare (0–5%). The gentle cast's flirting that never turns into anything needs a "flirtation" bucket. Runs end around day 30–40, which is short for an affair to be discovered and end in a breakup.
2. **Mood lines:** what exact rules decide which job or person a mood line names, and when does it change?
3. **Digest wording** and the tone for affairs and harassment.
4. **Player goal and end screen:** is the score shown? Is there an end-of-run reveal of traits and causes?
5. **Reproducibility scope:** within one content version only, or across content edits? Web only, or React Native too?
6. **Saves:** is save and resume in the slice?
7. **Build vs. reuse** of a social-simulation library.
8. **First UI:** a terminal text interface before the React web UI?
9. **Tuning numbers:** every rate in Analyses 15–21 is a first guess checked only in the Python models. The TypeScript core should re-check them with the same targets.
