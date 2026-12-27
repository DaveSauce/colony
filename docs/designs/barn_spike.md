# Colony: Barn-Building Spike

*   **Author:** DaveSauce
*   **Status:** Draft (revised after the second review)
*   **Date:** 2026-12-08

--------------------------------------------------------------------------------

## Overview

Colony is a colony sim. Its claim is that the resource game and a hidden soap opera are one system:

*   how colonists feel about their work and each other changes how much food and wood they produce;
*   food and work pressure change how colonists feel about each other.

This document designs the **barn-building spike**, the smallest playable build that tests that claim. It runs in a web browser as black-and-white text and menus.

**The spike in one paragraph.** 8 shipwrecked colonists start with 120 food. Their goal is to cut 100 wood and build a barn. They work at four sites (2 fishing, 2 wood) in crews that stay together until the player reorganizes them. Each colonist needs 3 food a day. Storms sometimes stop all fishing. Hunger cuts output, and colonists who go without food long enough are disabled. A run ends when the barn is built, or when every colonist is disabled and the colony perishes.

Every run draws a fresh cast: new names, and new hidden traits. Each colonist has hidden traits, a hidden job preference, and an attraction type. Three pressures (strain, grievance, bond) build and fade, and the traits decide when a pressure turns into an incident: a sulk, a skipped shift, an argument, a fight, a flirt, an affair. The player never controls feelings directly. They can only move people between sites, schedule rest days, and set a general starvation rule. They learn *who* is in conflict from what they can see, never *why*, until the end of the run reveals everything.

The spike has two front ends on one simulation core:

*   **a web UI** for playing;
*   **a headless runner** that plays thousands of seeded runs with scripted players, to check that the design does what it claims.

The design was worked out in a brainstorm using the Elephant-Goldfish Model (EGM), a design-review workflow, and is recorded in [concepts_brief.md](concepts_brief.md). The numbers were checked with throwaway Python models (`docs/designs/spike_*.py`). The latest of these, [spike_stage3.py](spike_stage3.py), is the reference this design ports. This document turns the brief into a buildable plan.

**Terms used throughout.**

*   **Surly:** a colonist whose strain is at or above 4 + 2 × grit. They work at 75%, and irritate their crew.
*   **Heat:** how close a colonist is to an incident with someone: their grievance toward that person, plus their quick temper, plus a bonus if they're Surly. Every part adds.
*   **Cold shoulder:** a colonist whose heat toward a crew-mate reaches 4. They work at 90%, and their site shows a debuff.
*   **Favour:** a fed colonist gives 1 food to a friend who came up short.
*   **Benched:** off work the day after a fight.
*   **Scar:** a floor, left by a fight or a discovered affair, that grievance never fades below.
*   **Short-day streak:** days in a row on less than a full ration (3 food).

## The Problem

Colony sims usually treat colonists' moods as a number that scales work speed. The player optimizes it and moves on. The bet behind Colony is that the colony is more interesting to run if the people are the system. In that version:

*   a grudge costs fish;
*   a hungry week starts resentment;
*   the player's only tools are indirect, so they have to watch, guess and experiment.

That bet can fail in several ways that the brainstorm found and partly answered:

1.  **The drama might not change anything.** If moods only decorate the economy, the soap opera is a log nobody reads.
2.  **The player might not be able to act on it.** If the player cannot see trouble, or nothing they do changes the outcome, hidden drama is just noise.
3.  **The drama might be the same every time.** If one story always happens, there is nothing to discover.
4.  **The economy might be a cliff or a cakewalk.** Either one random storm kills the colony, or nothing the player does matters.
5.  **The numbers might not survive the move from Python to TypeScript.** The tuning was done in throwaway Python models. A real build that behaves differently would undo it.

The spike exists to test, with a playable build and measurable checks, whether each of these is avoided.

**Why now, and why this small.** This is a solo weekend project, built with AI assistance and with no deadline. The full vision is large: generations, industry, religion, a monetized store, native apps. A spike limited to one goal, a barn, keeps the first build finishable and makes the core claim testable before anything else is built on it.

## Goals

**Product goals: the spike plays as designed.**

1.  **One goal, one end.** A run ends in one of three ways:
    *   the barn: 100 wood has been cut;
    *   the colony perishes: every colonist is disabled;
    *   time runs out: day 150 passes without a barn, which counts as a failure.

    The score is `max(0, 150 − 2 × days) + 5 × food ÷ 24 + 10 × happy`, where *happy* counts colonists who end the run fed (no short day in their current streak), at normal output, and not Surly. A colony that perishes or runs out of time scores 0.
2.  **The economy baseline from the brief** (Analyses 15 and 21):
    *   **Work:** fishing is 3–7 food per fisher per day; wood is 2 per worker per day.
    *   **Food:** each colonist needs 3 food a day. The colony starts with 120.
    *   **Storms:** a 10% chance per day of a storm lasting 1–2 days, with no fishing while it lasts.
    *   **Hunger:** a day with less than 3 food is a *short day*.
        *   **Half output:** after 2 short days in a row.
        *   **Disabled:** after 7 short days in a row while at half output, or after 2 days in a row with no food at all.
        *   **Recovery:** 2 full days in a row move a colonist up one level (disabled → half → normal). Disabled colonists still receive rations.
    *   **Rationing:** greedy colonists take a full ration first. Everyone else gets 1 food. Leftovers top colonists up to a full ration, in the order set by the player's starvation rule.
3.  **Three player levers, and only these:** *(Superseded 2026-12-27 by [movement.md](movement.md): shelter assignment becomes a fourth lever, and the camp work had already added building.)*
    *   **Crews:** which site each colonist works at (2 fishing sites, 2 wood sites). Crews persist until the player changes them.
    *   **Rest days:** which days of the week each colonist rests, from 0 to 7. A rest day lowers strain, which makes the colonist happier: by a lot for a lazy colonist, and by little or nothing for one who loves to work (low or high Diligence). Each rest day costs that colonist's output.
    *   **Starvation rule:** when food runs short, top up the workers first, or the hungriest first.

    Sites never change job. To fish more when food runs low, the player moves people onto the two fishing sites, and the bigger crews put new people together.
4.  **The hidden personality model from the brief** (Analyses 16–20):
    *   Nine traits: Grit, Diligence, Greed, Quick temper, Forgiveness, Warmth, Jealousy, Infidelity, Morality.
    *   A hidden job preference for each colonist: fishing, wood, or neither. A colonist with no preference dislikes no job, so never walks off or complains.
    *   Attraction by type: each colonist has a type (1–4) and a preferred type (1–4). A is attracted to B when B's type is A's preferred type, which happens about 25% of the time. There are no genders.
    *   Three pressures (strain, grievance, bond), each with breaking points.
    *   Scars from fights and discovered affairs, below which grievance never fades.
    *   Couples, flirts, affairs, harassment, jealousy and breakups.
    *   A fresh random cast every run, with new names and new traits.
5.  **"Who, never why" information:**
    *   **Visible:**
        *   where each colonist is today: a work site; a leisure spot (the beach, the woods, their tent) when resting or skipping work. Colonists who share a spot really spend the day together, and colonists who dislike each other don't choose the same spot, so the spots show who gets along; or "fishing on their own" / "cutting wood on their own" when they disobey. Nothing labels a skip as a skip;
        *   each colonist's condition (fine, hungry, weak, disabled);
        *   each site's productivity debuff;
        *   a morning digest of significant events (fights, harassment, discovered affairs, breakups, new couples, storms, colonists disabled or recovering, the barn);
        *   each colonist's mood word, and a line in their own words that can name a job or a person;
        *   a profile quote that hints at the colonist's strongest trait without naming it.
    *   **Hidden during play:** traits, job preferences, attraction and pressure values. No text shown during play names a trait.
    *   **End of run:** the score with its breakdown, then a full reveal of every colonist's traits, job preference and attraction type, and a timeline of significant incidents with their causes. Because every run has a fresh cast, the reveal doesn't spoil the next run.
6.  **Save and resume.** A run is saved automatically in the browser and can be resumed. It can also be exported as a small file that the headless runner can replay.

**Measurable success criteria.** The headless runner checks these; the gate table in `src/runner/targets.json` gives the exact numbers. The *triangle* scenario: Sally and Hector start as a couple on fishing site 1, Rachel joins their crew, and Hector is attracted to both Sally and Rachel. All three have random traits.

7.  **(a) Story spread.** Across 2,000 seeded triangle runs (random traits, a player who only makes the low-food move):
    *   no story bucket holds more than 50% of runs;
    *   at least 3 buckets hold more than 10%;
    *   "content" holds less than 25%.

    The buckets are listed in `src/runner/labeler.ts`.
8.  **(b) Who, not why.** A playtester can say which colonists are in conflict, and that it is costing output, from what is visible alone. They cannot name the trait causing it. This is checked by the criterion (b) playtest in the Verification Plan, by the author reading player-view logs at every stage, and by an automated test that guards against play-time text naming a trait or pressure. The end-of-run reveal is exempt by design.
9.  **(c) The levers matter.**
    *   **Reorganizing helps:** with random casts, a player who only makes the low-food move perishes at least 5 percentage points more often than the scripted "detective" player, measured on the same 2,000 seeds. The detective perishing in about 5–10% of runs is a difficulty target: it warns when missed, but doesn't fail the build.
    *   **Removing a trouble-maker helps:** in the triangle, moving Rachel off the couple's site after day 5 cuts the share of runs that end in a Rachel-centred drama (jealousy, affair, harassment, or rejected flirt) by at least 20 percentage points.
10. **The TypeScript core stays close to the model results.**
    *   The same seed and the same player orders give the same run every time.
    *   **Design gates** (criteria (a) and (c)) are hard pass/fail checks, run on 2,000 seeds. They move only by an author decision.
    *   **Port checks** compare each stage with the Python models. A result outside the close band (Python ± 3 standard errors) is a *warning*, not a failure. It is investigated with `log --why`, and once it's explained, the cause goes under "Intentional deviations". Later improvements to the rules are expected to move these numbers.

**Engineering goals.**

11. **One simulation core with no UI or platform code in it,** so the later React Native port and the headless runner use the same rules.
12. **Traits and tuning are data; rules are code.** Trait definitions, every tuning number and all text live in JSON. A rule is a named part of a step's TypeScript function, and its ID matches its tuning block. Adding a trait means a data row, plus a rule only if the trait has a new effect.
13. **A developer-only "why" view.** It shows the hidden state and what caused each incident. It is not in the player's build.

## Non-Goals

*   **Anything after the barn.** Farming, technology, industry, academia, mining and hunting.
*   **Individual death, murder, injury and disability systems.** *(The author wants these later. Being "disabled" by hunger is in scope.)*
*   **Generations.** Births, children, aging, and feuds passed down to dependents.
*   **Community items** such as shelter and beds. The spike only has "tents".
*   **A map.** No random map generation, rendered map, tiles, movement or routing.
*   **Monetization.** No store and no "bucks".
*   **Other hazards.** Weather beyond storms, seasons and disease.
*   **Visual progression.** Graphics resolution and colour progression.
*   **Late-game scale.** Groups standing in for individuals.
*   **Society.** Religion, government, crime and justice, and property.
*   **Food detail.** Nutrition, food preservation, and any inventory beyond one colony-wide food number.
*   **Gender.** Attraction is a type match only.
*   **More social simulation.** *(Off-shift grudges superseded 2026-12-27 by [movement.md](movement.md): meals and nights now count, with work carrying most of the weight.)* Gossip, witnesses, and grudges that build off-shift (apart from shared rest days). Calm, productive workers are the intended reward for good management (author decision).
*   **Character fields from the paper-notes schema that the spike does not use,** such as bladder, religion, fervor and criminal history.
*   **More player levers.** No talking to colonists, punishing them, or overriding a disobedient colonist.
*   **Other platforms.** React Native and native apps. The core is kept portable, but there is no cross-platform tooling in the spike.
*   **Services.** No backend, no network traffic, no LLM at runtime, no telemetry.
*   **Hand-written characters.** Casts are random; there are no authored backstories.
*   **Audio and localization.**

## Open Questions

*   **Digest:** wording, and the tone for affairs and harassment.
*   **Story gaps:**
    *   harassment and rejected flirts are rare (0–5% of triangle runs);
    *   a gentle cast's flirting that never turns into anything has no bucket of its own;
    *   runs end about 30–40 days in, which is short for an affair to be discovered and end in a breakup;
    *   criterion (a) counts any 3 buckets above 10%. Should it require 3 *named* buckets (not "other")?
*   **Pacing:** the spike ships with pure emergence. Should a later build add a "director" that nudges incident rates when the colony has been quiet or chaotic for too long?
*   **Advisor:** the spike's digest is always truthful. Should a later advisor sometimes misread events?
*   **Rest days:** what rest-day policy should a scripted player use, to test that the rest-day lever matters?

## Critical User Journeys (CUJs)

### CUJ 1: Play a run to the barn

*   **Given**: the player opens the web app and starts a new run. 8 colonists with fresh names and hidden traits are placed on the four sites, with 120 food and no wood.
*   **When**: the player sets rest days and the starvation rule, moves woodcutters onto the fishing sites when food runs low, rearranges crews when a site shows a debuff, and advances day by day. They can close the tab and come back later.
*   **Then**: the run ends at the barn, when the colony perishes, or at day 150. The player sees the score, then the full reveal of traits and causes.

### CUJ 2: Find the trouble-maker

*   **Given**: a site shows a productivity debuff, and no digest entry explains it.
*   **When**: the player moves one crew member to another site and advances a day or two. They may also open colonists' profiles to read mood lines.
*   **Then**: the debuff either clears or moves with the colonist who was moved. The player can work out who is involved without being told why. No screen names a trait until the end of the run.

### CUJ 3: The triangle plays out

*   **Given**: the player starts the triangle scenario from the new-run screen. Sally and Hector are a couple on fishing site 1, and Rachel joins them.
*   **When**: the player leaves the crew alone, or moves Rachel, and plays on.
*   **Then**: depending on hidden traits, the story differs between runs: everyone gets along, everyday friction, jealousy, an affair, harassment, or a rejected flirt. Significant events (fights, a discovered affair, a breakup) appear in the digest.

### CUJ 4: Check the design with the headless runner

*   **Given**: the author changes a rate or adds a trait in the data files.
*   **When**: the author runs the headless runner, for example 400 seeds of the triangle with a scripted player.
*   **Then**: the runner reports the story-bucket chart, mean score and perish rate, and says whether each gate passes. The same seed gives the same result each time.

## Technical Plan (Architecture)

### Decisions taken

| # | Decision | Choice |
|---|----------|--------|
| 1 | How a day is computed | **A pure step function made of ordered steps.** `step(state, orders, content, seed) → { state, events }`. A day is 14 steps in a fixed order, following `spike_stage3.py`'s day. Each step is one function. It works out every colonist (or pair) from the same frozen input, chaining a colonist's or pair's own sub-rules in a written order, and the results are committed together. |
| 2 | Where rules and content live | **Hybrid.** Traits, text and tuning numbers are JSON files checked with zod. Rule logic is typed TypeScript, organized by step, with each rule ID declared and matched to its tuning block. |
| 3 | Code layout | **One package with four folders:** `src/core`, `src/content`, `src/runner`, `src/web`. |
| 4 | First front end | **Runner first, web UI last.** The core is built in stages, and each stage must pass the runner's gates. The web UI is built once, as the spike's final stage. |
| 5 | Saves | **Replay only, for the spike.** A save is the seed, the scenario, the cast type, the list of daily orders, and a fingerprint of the result. Loading always replays, and the fingerprint shows whether the replay still matches. |

Stack: TypeScript 5.6+, Vite, Vitest, tsx (for the runner), zod (schemas), fast-check (property tests), React (web UI only).

### Data flow

```text
 content/*.json ──zod──► Content ──┐
 steps/*.ts ──declareRules──► Rule index ─────┤ load-time check: every rule ID has a tuning block, and vice versa
                                              ▼
 Scenario + seed ──► createRun ──► State ──► step(state, orders, content, seed) ──► new State + day's Events
                                              ▲                    │
            Orders (crews, rest days,         │                    ├──► playerView(state, dayEvents) ──► web UI
            starvation rule)                  │                    ├──► Event log ──► "why" view, revealView
                                              │                    └──► Labeler ──► story bucket
            scripted player (runner) ─────────┘                                  │
            or human (web UI)                                                    ▼
                                                    Runner report: buckets, score, perish rate, pass/fail per gate
```

### The day: ordered steps

The day runs these steps in order. Each step reads the state left by the step before it.

| # | Step | What happens |
|---|------|--------------|
| 1 | Orders | The player's orders from last evening take effect: crews, rest days, the starvation rule. |
| 2 | Storm | With no storm running, a 10% roll starts one lasting 1–2 days. A storm day counts down by one. |
| 3 | Attendance | Each colonist's whereabouts for the day, by precedence: rest day > disabled > benched (fought yesterday) > skips work > disobeys. A colonist who skips or rests goes to a leisure spot. A disobeying colonist works their preferred job on their own, away from any crew. |
| 4 | Work | Each present colonist's output, with hunger, Surly and cold-shoulder multipliers. Site debuffs are recorded. |
| 5 | Rationing | Food is shared out, and then favours are given. |
| 6 | Pressures | Grievance and bond gain and fade for every ordered pair. |
| 7 | Clashes | Arguments and fights, for each pair working together. |
| 8 | Flirting | Flirts, then acceptance or rejection, then harassment, then new couples and affairs. |
| 9 | Affairs | Discovery, then possibly a breakup. |
| 10 | Jealousy | Jealousy toward rivals, and strain for couples kept apart. |
| 11 | Hunger | Streaks and hunger levels. |
| 12 | Strain | Strain gains and fades. Job complaints are revealed. |
| 13 | End check | Perished, then barn, then the day cap. |
| 14 | Mood | Each colonist's mood word and mood line. |

Every number in this table and in the rule files comes from `spike_stage3.py`, unless the "Intentional deviations" list says otherwise.

**Fairness inside a step.** Each step is one function. It reads a frozen copy of the state and works out every colonist (or pair) from it. No colonist sees another colonist's result from the same step, so nobody gains from processing order. The few remaining ID tie-breaks are deterministic and listed where they apply.

*   **Local chains.** Within one colonist or one pair, a step may chain its own sub-rules in the written order, passing values along in memory. For example, for one pair: flirt → accepted or rejected → rejection count → harassment → couple or affair. Each step file lists its chain.
*   **Writes.** A step returns writes, such as "grievance from Hector to Rachel, +0.6, rule `friction`", and events. Several colonists can write the same field, so each write says how it combines:
    *   **sum:** food, wood and pressure gains. Writes are sorted by (rule ID, subject) and then added, so the floating-point result is the same in every order;
    *   **same:** several writes must hold the same value. Examples are `benchedOn` for a colonist in two fights, and `partner = null` for two breakups. Different values are a coding error, and the step throws;
    *   **max:** scars.
*   **Clamping:** after combining, every field is clamped to its range: pressures 0–10, food and wood ≥ 0. Grievance from A to B is never below the scar from A to B.

Where outcomes exclude each other, the step that owns them decides in its own code, before emitting effects:

*   **Attendance:** the precedence above.
*   **Couples:** if a colonist would pair up with two people on the same day, the pair with the higher mutual bond (the lower of its two bonds) wins. Ties go to the lower pair of IDs.
*   **Favours:** each giver gives at most once, and each receiver accepts at most one gift. Gifts are matched in order of bond, highest first.

**No fight cap.** A colonist can fight several crew-mates on the same day. Each pair is judged on its own grievance.

**Fairness test.** A fast-check property test shuffles the order in which colonists and pairs are processed inside every step (through a test-only option of `step`), and checks that the final state and events are identical.

### Randomness

There are five named random streams, each derived from the run seed: **cast, weather, fish, social, player.** A change to the social rules, for example, does not move the storms, which matters when comparing tuning runs.

Inside a stream, a random number is computed from its key, not drawn from a shared sequence: `rand(seed, stream, day, ruleId, a, b, draw)`. `seed` is a 32-bit unsigned integer. `a` and `b` are colonist IDs (−1 when unused), and `draw` numbers the draws when one rule needs several for the same key. Because each draw has its own key, adding a rule or reordering colonists never shifts another rule's dice. That is what lets the fairness test pass.

The core has no clock and no `Math.random`, and a lint rule forbids both in `src/core`.

### Content and rules (hybrid)

*   `src/content/` holds the data files: `traits.json`, `tuning.json`, `jobs.json`, `sites.json`, `places.json`, `names.json`, `scenarios.json` and `text.json`. Each has a zod schema, and loading fails loudly on a bad file.
*   Each step file in `src/core/steps/` exports its step function and calls `declareRules(step, ids)` with the rule IDs it uses. Each rule's numbers sit in `tuning.json` under the same ID.
*   At load time, any rule ID that appears in only one of the two places is an error.
*   The headless runner can override any number in `tuning.json` from the command line, to sweep it.

### What the player sees, and what stays hidden

The UI never reads `State` directly. `playerView(state, dayEvents, content)` returns only what the player may see:

*   day, food, wood, storm, and the starvation rule;
*   each site's job, its crew in order, who is present, and its debuff;
*   the colonists who are around camp, and at which leisure spot;
*   the colonists working on their own (disobeying);
*   each colonist's name, profile quote, rest days, condition, mood word and mood line;
*   the digest for the day just finished.

Traits, job preferences, attraction types and pressure values are not in its return type. Text templates receive only an event's type, the names of the colonists involved, and a job, never its `cause`. An automated test scans every play-time section of `text.json` (everything except the reveal) for trait and pressure word stems, case-insensitive: `grit`, `dilig`, `greed`, `temper`, `forgiv`, `warm`, `jealous`, `infidel`, `moral`, `strain`, `grievance`. If an innocent word trips it, the text is reworded. This guards against leaks for criterion (b).

When the run ends, `revealView(state, allEvents, content)` feeds the end screen with:

*   the score breakdown;
*   every colonist's traits, job preference and attraction type;
*   a timeline of significant incidents with their causes, taken from the event log.

It is the only player-facing code allowed to read hidden fields. The template test exempts the reveal templates.

**Mood lines (strongest pressure wins).** Each colonist's line comes from their largest pressure above its floor. The floors (*new guess*) are strain 3, grievance 2, bond 4. The pressures compared are:

*   **strain:** the colonist's strain;
*   **grievance:** their largest grudge, the highest g(i, o) over every other colonist o;
*   **bond:** their bond to their partner if they have one, otherwise their strongest friendship.

Among the pressures above their floors, the one with the highest raw value wins. The line it produces:

*   **Strain:** the line names the current job if the colonist has already shown a job complaint (see below). Otherwise it names hunger (a short day), then tiredness (no rest for more than 6 days), then plain weariness, in that order.
*   **Grievance:** names the colonist it is aimed at most strongly.
*   **Bond:** names the partner, or else the strongest friend.
*   **Heartbroken:** a breakup in the last 7 days overrides everything, and names the ex.
*   **None above its floor:** the line is neutral.

Ties are broken by pressure kind (grievance, strain, bond), then by the lower target ID, so no randomness is used. The chosen line stays until the top pressure changes its kind or its target, or the colonist is part of a significant event (an event type the digest reports, listed in `src/core/types.ts`). For strain, the sub-kind (job, hungry, tired, general) and the job count as part of the target. Each template key has a fixed list of variants, and a variant is drawn only when the line changes. `src/core/mood.ts` has the word table.

**Job complaints.** A colonist reveals a job complaint the first time they are Surly while working a job they dislike, or the first time they disobey. That matches `known` in the Python model. From then on, their strain line can name the disliked job. The scripted players use these complaints, read from mood lines, as their only clue to preferences.

### Saves and reproducibility

A save is `{ format: 1, seed, scenario, cast, orders[], fingerprint }`:

*   `orders[]` holds the orders for each day played so far;
*   `fingerprint` is `{ day, food, wood, eventsHash }` at the moment of saving, where `eventsHash` is FNV-1a over the event log.

Loading always rebuilds the run by replaying the orders from day 0. That rebuilds the events too, which the digest, mood lines and reveal need. A 150-day replay is expected to take milliseconds. The result is then compared with the fingerprint:

*   **It matches:** the run resumes where it left off. This holds even if the code has changed in ways that don't affect the days already played.
*   **It differs, or the run now ends before the saved day:** the player chooses *replay under the new rules* or *discard*. The screen warns that the story may play out differently.
*   **The replay throws:** the player is offered *discard*, with the error shown.
*   **Export:** the save itself downloads as a JSON file. `npm run sim -- replay <file>` reproduces the run in the runner, with the full event log, and prints a warning if the fingerprint doesn't match.

Replay-only saves suit the spike, where runs are short and the rules change constantly. They don't suit the full game; see Future Improvements.

The same seed must reproduce the same run under the same rules and content. To keep that true across JavaScript engines (web now, React Native later), the core uses only `+ − × ÷`, `Math.min`, `Math.max`, `Math.floor`, `Math.round`, `Math.abs` and `Math.sqrt`, plus `Math.imul` and bitwise operators inside `rng.ts`. All of these give exactly the same results in every ECMAScript-conformant engine. A lint rule forbids other `Math` functions in `src/core`.

### Event log and the developer "why" view

Every incident is logged as an event with its type, the colonists involved, the rule that produced it, and a `cause` record of the values that crossed a threshold. The developer view (kept out of the player's build) and the runner's single-seed log both read the log. "Why did Hector and Rachel fight on day 14?" is answered by filtering it.

### Headless runner

`npm run sim -- sweep triangle --seeds 2000 --player static`, and similar commands. It provides:

*   **Scenarios:** `standard` (random cast) and `triangle` (`src/content/scenarios.json`).
*   **Scripted players:** ported from `run()` in `spike_stage3.py` (`src/runner/players.ts`).
    *   *static* never reorganizes, apart from the low-food move;
    *   *detective* moves colonists whose job complaints are known, and splits debuffed crews one swap at a time;
    *   *rush* keeps 1 fisher (the lowest-ID colonist not resting that day, re-picked daily) and never moves anyone else to fishing.

    The static and detective players both move the wood crews onto the fishing sites when food drops below 48, and back when it recovers.

    All three read only `playerView`.
*   **The labeler**, which sorts each triangle run into one story bucket from its event log.
*   **The report:** the bucket chart, mean score, perish rate, and pass or fail for each gate.
*   **The single-seed log:** a readable day-by-day account of one run, used for playtesting until the web UI exists.

### Build order

A stage is finished when its design gates pass and every port-check warning is explained (goal 10). The exact gates are in `src/runner/targets.json`.

| Stage | Adds | Gate (summary) |
|-------|------|----------------|
| 0 | Core loop, storms, attendance (rest and disabled only), work, rationing, hunger, end check, score, runner | Port checks: perish rates for the static and rush players (`spike_stage3.py`, `stage=0`) |
| 1 | Strain, Surly, skip, disobey, job complaints, mood lines | Port checks: perish rate and Surly-days (`stage=1`) |
| 2 | Grievance, bond, cold shoulders, clashes, scars, favours, site debuff | Port checks: perish rates, debuff-days and fight rate (`stage=2`) |
| 3 | Attraction, flirts, couples, affairs, jealousy, harassment, breakups, labeler | Design gates: criteria (a) and (c). Port checks: triangle buckets and detective perish rate |
| 4 | Web UI, saves, export, reveal, "why" view | CUJs 1–3 playable; template test and save tests pass |

### Intentional deviations from `spike_stage3.py`

Any constant or rule not listed here is ported unchanged from `spike_stage3.py`. Where this document and `spike_stage3.py` disagree and the difference isn't listed here, the Python wins. `tuning.json` is the single source of the numbers.

*   **Start food is 120** (Python's default is 96), per Analysis 21.
*   **Frozen input within a step.** Python updates values as it loops, so later colonists see earlier colonists' changes from the same day. Here they don't. Within one colonist or pair, the step's local chain still runs in order, so a pair's own flirt, response and couple happen on the same day as in Python. Across pairs, a step doesn't see another pair's same-day result: for example, (b, a) doesn't see (a, b)'s +1 bond until tomorrow. This changes favours, flirting and clashes slightly. Retuning is expected (goal 10).
*   **Favours** are matched as described above, instead of Python's loop order.
*   **Rationing order:** greedy colonists are served in order of Greed, highest first, and the 1-food pass follows the starvation rule's order. Python uses list order for both. Kept by author decision (2026-12-12), although it puts the rush player's perish rate outside its port band (46% against Python's 38%): Python's ID order happens to feed the rush player's lowest-ID fisher first.
*   **Hungriest-first top-up:** the order is (longest short streak first, then ID). Python's stage-3 model only implemented workers-first.
*   **Low-food fishing changes crews.** In the original Python model, every site switched to fishing below 48 food and crews stayed put. Here sites never change job. The scripted players move the wood crews onto the fishing sites instead, so crews mix. The Python models gained an `emergency_mode="move"` option that does the same, and the stage 2 and 3 gates were measured with it.
*   **The site debuff is computed from output before rounding and storms,** so a cold shoulder always shows. Rounding would hide a 10% cut on most days, while Python's player saw a debuff whenever one happened.
*   **Wood never goes below 0** after an argument.
*   **Leisure spots are real.** In Python, every pair resting on the same day counted as together. Here only colonists at the same shared spot do, and colonists with a grudge avoid each other (`src/core/steps/attendance.ts`, leisure-spot). Skipping and benched colonists choose spots too. With the default rest days only colonists 0 and 7 share a rest day, so the stage 0–3 numbers barely move. The effect grows when the player gives colonists the same rest days.
*   **Rest days per week are 0–7,** not Python's fixed one. The default is still one, on Python's day. Rest relief depends on Diligence (`src/core/steps/strain.ts`, strain-fade); its average over a random cast equals Python's flat −2. Its effect is not the same, though: it lowers stage 1 Surly-days from about 22 to 13 per run (port band 16–24), because the relief lands on the colonists whose strain is high. Measured 2026-12-12; the stage 1 gate row records it. At stage 2 it also lowers the static player's perish rate (17% → 14%) and fight rate (39% → 30% of runs), which narrows the static − detective gap that criterion (c) needs.
*   **Visible whereabouts:** skips show as a leisure spot, and disobedience shows as working alone. Python's player could not see either. This is a deliberate clue: skips aren't hidden, but they're never labelled.
*   **New, with no Python counterpart:** names, profile quotes, mood lines, the digest, the end-of-run reveal, and saves.

### After the spike: camp and stakes (2026-12-13)

Playtesting the finished spike found it too easy and flat: a player who gave no orders reached the barn on 86% of seeds, drama barely touched output, and hardship came mostly from storms. These changes were measured with the headless runner (`experiments/stakes.ts`, `experiments/camp.ts`) before being made the defaults. From here on, the port checks against `spike_stage3.py` are retired: the game no longer follows the Python model.

*   **Relationships have stakes.** A cold shoulder costs ×0.6 (was ×0.9) and fires at heat 5 (was 4). A fight benches both colonists for 3 days (was 1). A colonist refuses to work beside a crew-mate when their heat toward them reaches 7 (`refuse`, a digest event). Working beside a partner, or a friend with bond ≥ 3, gives +25% output (`teamwork`).
*   **Jobs matter both ways.** Working the preferred job gives +25% output and eases 0.5 strain a day; a disliked job gives −25% output and 1.5 strain a day (was 1.0).
*   **Two kinds of food.** Fish is fresh: it is eaten first, and whatever is left spoils overnight. The starting 120 food is stable stores. With the drying rack built, up to 20 leftover fish a day are dried into stores.
*   **Rain.** Every storm day is rainy, and any other day has a 40% chance of rain. Rain adds 1.5 strain to every colonist unless the shelter is built. It doesn't affect fishing.
*   **Camp structures.** The player can order one build per day: the drying rack (10 wood) or the shelter (50 wood). The barn now needs 200 wood (was 100), so runs last about 50 days, long enough for relationships to form and sour.
*   **Measuring players.** `idle` gives no orders. `oracle` reads hidden state to place crews (friends together, high heat apart, preferred jobs): it is the upper bound on crew placement, not a fair player. Static, detective and oracle build the rack, then the shelter, as soon as they can afford them.

The gates in `src/runner/targets.json` now state what makes the game worth playing (400 standard seeds each; values at the time of writing):

| Gate | Wants | Value |
|---|---|---|
| Doing nothing mostly fails | idle barn rate ≤ 30% | 5.0% |
| Reading the colony pays | detective − idle ≥ 30 pp | 62.0 pp |
| A fair player usually wins | detective barn rate 50–80% | 67.0% |
| There is skill above the detective | oracle − detective ≥ 8 pp | 11.5 pp |
| The structures are worth their wood | detective with builds − without ≥ 15 pp | 60.8 pp |
| The shelter is worth its wood | rack + shelter − rack only ≥ 5 pp | 14.0 pp |
| Criterion (a), triangle, static player | largest bucket ≤ 50%, ≥ 3 buckets > 10%, content < 25% | 44.0%, 4, 13.5% |
| Moving Rachel removes her drama | drop ≥ 20 pp | 34.9 pp |

The static player now does badly (about 11%): its low-food move piles every woodcutter onto the fishing sites, which puts enemies together and leads to about 22 refusals a run. That is the intended lesson: careless moves cost.

**Explaining strain (2026-12-13).** Playtesting showed colonists turning Surly with no visible cause. The usual cause was rain without a shelter: each wet night adds 1.5 strain and a full meal takes back only 0.5. Three changes:

- A `surly` event (rule `surly-turn`) fires on the day a colonist crosses their Surly line. It records that day's strain gains by source (`rain`, `hunger`, `no rest`, `job`, `grudge`). The digest names the largest source (`digest.surly.<source>`), and the reveal timeline lists every such turn.
- State keeps run tallies: `stormDays`, `rainDays` and `wetNights` (rain with no shelter). The end screen and `replay` print them.
- Every debuff now marks the colonist's name: collapsed, starving, hungry, weak, cold shoulder and Surly (light blue). A key sits under the rest table.

The new event changes the events hash, so saves made before this change replay under "the rules have changed"; the outcome is the same.

### All-day movement (2026-12-27)

Colonists now meet at breakfast, work, dinner, night and rest spots, not only at work. The design, its build stages and the rule-by-meeting-point table are in [movement.md](movement.md); the reasoning is in [movement_concepts_brief.md](movement_concepts_brief.md). It reverses three decisions in this doc, each marked "superseded" in place: Goal 3's "three player levers, and only these", the Non-Goal on off-shift grudges, and Alternative Q.

### Guard rails

*   An eslint import rule stops `src/core` from importing React, the DOM, Node modules, `src/web` or `src/runner`. `npm test` runs lint first. Running `vitest` on its own skips lint, so CI and the stage gates always use `npm test`.
*   A determinism test runs the same seed and orders twice and compares the event logs.

## Alternatives Considered

### Architecture

#### Alternative A: Mutable state plus an event log

One state object is changed in place, step by step, in a fixed order, and every change is also recorded as an event.

*   **Pros:** the simplest to write. It is the closest to the Python models, so porting their numbers is direct.
*   **Cons:** later colonists in a loop see changes made to earlier ones the same day, so results depend on loop order. Colonists processed first can gain an advantage, and those interactions are only found by testing.
*   **Reason for rejection:** Rejected by author. Fairness between colonists matters more than the extra code that frozen input within a step needs.

#### Alternative B: Event-sourced simulation

The only stored truth is the seed, the cast and the player's command list. Every view is computed by replaying from those.

*   **Pros:** perfect replay. Saves are tiny. The digest, the labeler and the state can never disagree.
*   **Cons:** every view, during play as well as on load, becomes a replay, and long runs need snapshots.
*   **Reason for rejection:** Rejected by author as the core architecture. The pure step function already gives replay from seed plus orders, and saves use exactly that. During play, though, views read the current state, not a replay.

#### Alternative C: All content as JSON with an effect vocabulary

Traits, incidents, rates and text all live in JSON. Incident effects are written in a small fixed vocabulary.

*   **Pros:** content can be edited without touching code, and the content files can be hashed to stamp each run.
*   **Cons:** anything the vocabulary cannot express needs engine changes, and the vocabulary tends to grow into a home-made programming language.
*   **Reason for rejection:** Rejected by author. Rules such as jealousy need real logic (partners, shared sites, past flirts), and the hybrid keeps that logic in typed code.

#### Alternative D: All content as TypeScript modules

Content is typed objects in `.ts` files, with small functions where formulas are needed.

*   **Pros:** the compiler catches typos as you type. There is no vocabulary to design, and it is easy to edit with AI help.
*   **Cons:** a stray function in content can hide logic or randomness outside the seeded streams. Tuning numbers can't be swept by the runner without code edits.
*   **Reason for rejection:** Rejected by author. The hybrid keeps tunable numbers in data the runner can sweep.

#### Alternative E: A generic delta-and-merge engine

Coarse phases (8 per day) whose rules all return deltas to string paths, merged by a general engine with "claim" priorities for exclusive outcomes. This was the first draft of this design.

*   **Pros:** any rule can be dropped into any phase. Rule order inside a phase never matters.
*   **Cons:** several rules needed results produced later in the same phase: jealousy needed today's flirts, and work output needed today's fights. Output multipliers can't be combined as additive deltas. The claim system kept growing.
*   **Reason for rejection:** Rejected after review. Ordered steps keep the same fairness, with the conflict rules written in the step that owns them.

#### Alternative F: A workspace monorepo

npm workspaces with separate `core`, `content`, `runner` and `web` packages.

*   **Pros:** the boundary is structural, because `core` cannot resolve React. A later React Native app just adds a package.
*   **Cons:** more configuration up front, and cross-package wiring that breaks in confusing ways.
*   **Reason for rejection:** Rejected by author. For a weekend project, setup time costs more than the extra safety. The lint rule enforced by `npm test` covers the boundary.

#### Alternative G: One package with a separate TypeScript project for the core

Like the chosen layout, but `src/core` has its own tsconfig with no DOM or Node types.

*   **Pros:** the compiler rejects `document`, `window` and `fs` inside the core.
*   **Cons:** it still needs the lint rule to stop React imports, and adds tsconfig fiddling.
*   **Reason for rejection:** Rejected by author. The lint rule alone covers both cases. This option can still be added later if browser globals leak into the core.

#### Alternative H: The web UI from the start, or a terminal interface first

*   **Pros:** playable earlier, and UI problems or criterion (b) show up sooner.
*   **Cons:** screens get rebuilt as each core stage adds state. A terminal version is a second front end to maintain, and risks quietly becoming the game.
*   **Reason for rejection:** Rejected by author. The runner's single-seed log covers early playtesting, and the web UI is built once, as the spike's final stage.

#### Alternative I: Saves that hold a state snapshot

The save holds the full current state alongside the orders, and loads it directly when versions match.

*   **Pros:** resuming doesn't need a replay, and the snapshot can double as a determinism check.
*   **Cons:** events would still have to be rebuilt by replay, for the reveal and the digest. The snapshot needs a serializer and a second load path.
*   **Reason for rejection:** Rejected by author for the spike. A snapshot survives rule changes, but the spike still needs the full event history for the digest, mood lines and reveal, which only a replay rebuilds. While the rules change constantly, exact replay is worth more than durable saves. The full game is expected to use snapshots (see Future Improvements).

### Game design (from the brainstorm)

#### Alternative J: Hidden pairwise compatibility as the main driver of relationships

*   **Pros:** a simple model, where each pair has a fixed hidden chemistry.
*   **Cons:** it duplicates what traits already do, and no lever the player has can touch it.
*   **Reason for rejection:** Rejected by author (2026-12-04; see [concepts_brief.md](concepts_brief.md), Analyses 16 and 18). Type-match attraction and everyday friction between crew-mates replace it.

#### Alternative K: Attraction that builds with time together

*   **Pros:** colonists' feelings would grow in response to the crews the player sets.
*   **Cons:** everyone who works together would become attracted.
*   **Reason for rejection:** Rejected by author (see [concepts_brief.md](concepts_brief.md), Analysis 16). Attraction that grows with time together is more organic, but it makes the triangle depend on who happens to share a crew, so its stories can't be measured reliably. Attraction is a fixed type match.

#### Alternative L: A short trait list, or Grit and Diligence merged

*   **Pros:** less tuning.
*   **Cons:** less variety, and no tough-but-lazy characters.
*   **Reason for rejection:** Rejected by author (see [concepts_brief.md](concepts_brief.md), Analysis 16). The trait list is the fun part, so the design makes traits cheap to add instead.

#### Alternative M: Telling the player causes, showing job preferences, or reporting skipped shifts in the digest

*   **Pros:** an easier game to read.
*   **Cons:** it removes the "who, not why" discovery the spike is meant to test, and floods the digest.
*   **Reason for rejection:** Rejected by author (see [concepts_brief.md](concepts_brief.md), Analysis 7). Only *who* is shown. Preferences come out through complaints and disobedience, and skips show only as someone at a leisure spot.

#### Alternative N: Sharing food evenly

*   **Pros:** fair and simple.
*   **Cons:** an evenly fed colony on half output can never recover, because the best half-output catch is 21 food against a need of 24 (Analysis 13).
*   **Reason for rejection:** Rejected after modelling (Analysis 14). Character-driven rationing with a minimum of 1 food and the player's starvation rule replaces it.

#### Alternative O: Milder storms (5% per day, half catch)

*   **Pros:** fewer sudden collapses.
*   **Cons:** in the models they removed every decision.
*   **Reason for rejection:** Rejected after modelling. Storms are capped at 2 days instead (Analysis 15).

#### Alternative P: One fishing crew and one wood crew

*   **Pros:** fewer sites to manage.
*   **Cons:** separating colonists did nothing, because everyone in a job worked together.
*   **Reason for rejection:** Replaced by author with four sites and persistent crews (Analysis 19).

#### Alternative Q: Extra visible drama for skilled players (off-shift grudges, reputations)

*Superseded 2026-12-27 by [movement.md](movement.md): off-shift grudges are now part of the design, and trouble shows itself as signals for the player to read.*

*   **Pros:** more story in well-run colonies.
*   **Cons:** good management stops being rewarded with calm.
*   **Reason for rejection:** Rejected by author. Calm, productive workers are the reward for good management.

#### Alternative R: Starting food of 96, or 144 and up

*   **Pros:** 96 is harder; 144 is gentler.
*   **Cons:** at 96, well-played colonies die 10–13% of the time. At 144 and above, good play barely beats doing nothing.
*   **Reason for rejection:** Rejected after modelling. 120 was chosen (Analysis 21).

#### Alternative S: A fixed, hand-written cast

*   **Pros:** characters can have authored quotes and personalities.
*   **Cons:** 400 seeds would differ only in dice rolls, so criterion (a)'s spread would collapse. The end-of-run reveal would spoil every later run.
*   **Reason for rejection:** Rejected by author after review. Every run has new names and new traits.

#### Alternative T: Adopt Ensemble Engine for the social simulation

*   **Pros:** a proven model of social actions (from Prom Week's "Comme il Faut"), with authoring tools.
*   **Cons:** its volition and social-exchange model doesn't match pressures and breaking points, so the tuned numbers wouldn't carry over. It isn't built around seeded random streams, and its maintenance status is unverified.
*   **Reason for rejection:** Rejected by author for the spike. The social simulation is hand-built, and Ensemble Engine is reviewed again after the barn spike (see Future Improvements).

## Non-Functional Requirements

*   **Performance:** a 2,000-seed runner sweep (about 40 days each) finishes in under a minute on a laptop, in one thread (an estimate: the Python models take about 30 seconds). No worker threads are needed in the spike.
*   **Determinism:** see "Saves and reproducibility". Determinism is a correctness requirement, enforced by tests and lint rules.
*   **Security and privacy:** none. The game makes no network calls and has no accounts. Saves stay in the player's own browser.
*   **Rollout:** none. It is a local web build and a command-line tool. A save whose replay no longer matches its fingerprint is replayed under the new rules or discarded, never migrated.

## Additional Resources

*   [concepts_brief.md](concepts_brief.md), the brainstorm brief, especially Analyses 10–21.
*   The Python models in this folder: [spike_stage3.py](spike_stage3.py) is the reference for every stage (its `stage` switch turns off later systems) and the source of all constants. Earlier models, kept as history: [spike_econ_rationing.py](spike_econ_rationing.py), [spike_strain.py](spike_strain.py), [spike_sites.py](spike_sites.py), plus the sketches [spike_econ_sketch.py](spike_econ_sketch.py), [spike_econ_score.py](spike_econ_score.py), [spike_econ_recovery.py](spike_econ_recovery.py), [spike_grievance.py](spike_grievance.py) and [spike_tune.py](spike_tune.py). Their default `start=96` predates the tuned 120.
*   [../brainstorm-input.md](../brainstorm-input.md) and [../paper-notes.md](../paper-notes.md), the original vision notes.
*   Review reports (round 2): [consolidated_review_report.md](consolidated_review_report.md), [goldfish_review_report.md](goldfish_review_report.md), [zoom_out_report.md](zoom_out_report.md), [comprehension_report.md](comprehension_report.md), [critic_report.md](critic_report.md), [intermediate_zoom_out_report.md](intermediate_zoom_out_report.md) and [implementation_readiness_report.md](implementation_readiness_report.md).

## Future Improvements

*   **Review Ensemble Engine and Comme il Faut** after the barn spike, once it's clear which social actions the full game needs.
*   **A pacing director** that nudges incident rates after long quiet or chaotic stretches.
*   **An untruthful advisor**, whose digest sometimes misreads events.
*   **A "flirtation" story bucket**, and longer runs so affairs have time to be discovered.
*   **Fishers eat first** (author idea, 2026-12-12). The colonists who bring the food in have first access to it, so they could be fed before anyone else, greedy fishers most of all. That would replace greed-ordered rationing for fishers and make the fishing crew a lever on who goes hungry. Explore it in a later iteration, and re-measure the stage 0 perish rates (the rush player has one fisher, so it would change most).
*   **A "close" story bucket**, for triangle runs where the couple helped each other through hard days (favours). It has no Python counterpart, so it needs its own measured target.
*   **A save model for the full game.** Replay-only saves won't hold up once the game is released and much larger: every balance patch would change every ongoing colony, and replaying a long campaign with systems such as job experience would load slowly. The full game should save:
    *   a **snapshot** of the whole colony state, so loading is instant and doesn't depend on the rules staying the same;
    *   **versioned migrations** that update old snapshots when the game gains a system (for example, a save from before job experience starts everyone at 0);
    *   the **event log**, so the history and the reveal still work.

    Replay with a fingerprint stays as a developer and debugging tool. Keeping the whole colony in one plain `State` object is what makes this switch cheap.
*   **Parallel sweeps** (worker threads, Latin-hypercube sampling) once sweeps get slow.
*   **A React Native front end** sharing `src/core`.
*   **Off-day activities:** colonists do something on rest days (make art, and so on), so a colonist resting all 7 days could be a full-time artist.

## Detailed Implementation Plan

Paths are relative to the repository root. Every file below is new. The design folder is left unchanged. Each entry gives the build stage in which the file is created, or in which it last grows. Rule IDs in **bold** are the keys shared between `declareRules` and `tuning.json`. A constant written as `name = value` is the value that goes into `tuning.json`.

### Target Files to Create/Modify

#### Project setup (stage 0)

##### 1. `package.json` (Create)

*   **Type / Scope:** build configuration.
*   **Proposed Changes:**
    *   `"type": "module"`, and `"engines": { "node": ">=20" }`.
    *   Dependencies: `react@^18`, `react-dom@^18`, `zod@^3`.
    *   Dev dependencies: `typescript@^5.6`, `vite@^5`, `@vitejs/plugin-react@^4`, `vitest@^2`, `fast-check@^3`, `tsx@^4`, `eslint@^9`, `typescript-eslint@^8`, `@types/react@^18`, `@types/react-dom@^18`, `@types/node@^20`.
    *   Scripts:
        *   `dev` runs `vite`;
        *   `build` runs `tsc --noEmit && vite build`;
        *   `lint` runs `eslint .`;
        *   `typecheck` runs `tsc --noEmit`;
        *   `test` runs `npm run lint && npm run typecheck && vitest run`;
        *   `sim` runs `tsx src/runner/cli.ts`;
        *   `check` runs `tsx src/runner/cli.ts check`, used as `npm run check -- --stage N` or `npm run check -- --all`.

##### 2. `tsconfig.json` (Create)

*   **Type / Scope:** TypeScript configuration.
*   **Proposed Changes:**
    *   `strict`, `noUncheckedIndexedAccess`, `resolveJsonModule`, `isolatedModules`, `noEmit`;
    *   `target` and `lib`: `ES2022`, with `lib` also including `DOM`;
    *   `module: ESNext`, `moduleResolution: bundler`, `jsx: react-jsx`;
    *   `types: ["node", "vite/client"]`;
    *   includes `src`, `tests` and `vite.config.ts`;
    *   JSON files are imported with `with { type: "json" }`, which works under both Vite and tsx.

##### 3. `vite.config.ts` (Create)

*   **Type / Scope:** build and test configuration.
*   **Proposed Changes:**
    *   uses `defineConfig` from `vitest/config`;
    *   the React plugin;
    *   a `test` block (Node environment; `tests/**/*.test.ts`);
    *   `define: { __DEV_TOOLS__: mode !== "production" }`.

##### 4. `src/env.d.ts` (Create)

*   **Type / Scope:** global type declaration.
*   **Proposed Changes:** `declare const __DEV_TOOLS__: boolean;`.

##### 5. `eslint.config.js` (Create)

*   **Type / Scope:** lint configuration and guard rails.
*   **Proposed Changes:**
    *   **Base:** `tseslint.config(...tseslint.configs.recommended, { files: ["**/*.{ts,tsx}"] }, …)`, with `ignores: ["dist", "runs"]`. Without the TypeScript parser and the `files` pattern, ESLint 9 would check only JavaScript files, and every guard rail would pass while checking nothing.
    *   **For `src/core/**`:**
        *   `no-restricted-imports` with patterns `react*`, `node:*`, the Node built-in module names (`fs`, `path`, `os`, `util`, `crypto` and the rest), `**/web/**` and `**/runner/**`;
        *   `no-restricted-globals` for `window`, `document`, `localStorage`, `process`, `Date`, `crypto`, `performance` and `globalThis`;
        *   `no-restricted-syntax` with ``MemberExpression[object.name='Math'][property.name!=/^(min|max|floor|round|abs|sqrt)$/]`` and ``MemberExpression[object.name='Math'][computed=true]``, which ban every other `Math` member, including `Math.random` and `Math["random"]`.
    *   **For `src/core/rng.ts`:** the same, but `imul` is also allowed.
    *   **For `src/runner/**`:** imports of `react*` and `**/web/**` are blocked.
    *   **For `src/web/**`:** imports of `node:*` and `**/runner/**` are blocked. Importing the `State` type (`no-restricted-imports` with `importNames: ["State"]`) is blocked in every file except `App.tsx` and `src/web/dev/**`, which the player's build leaves out.

##### 6. `index.html` (Create)

*   **Type / Scope:** web entry.
*   **Proposed Changes:** a root `<div id="app">`, and a module script that loads `src/web/main.tsx`.

##### 7. `.gitignore` (Create)

*   **Type / Scope:** repository hygiene.
*   **Proposed Changes:** ignores `node_modules/`, `dist/`, `runs/` (the runner's output) and `__pycache__/`.

##### 8. `README.md` (Create)

*   **Type / Scope:** documentation.
*   **Proposed Changes:**
    *   what Colony is (one paragraph, linking to this design);
    *   how to run `npm install`, `npm run dev`, `npm test`, `npm run sim` and `npm run check`;
    *   the core's rules: no UI or platform code, and no clock or `Math.random`.

##### 9. `docs/content-guide.md` (Create; stage 3)

*   **Type / Scope:** documentation.
*   **Proposed Changes:**
    *   how to add a trait: a row in `traits.json`, plus a rule only if the trait has a new effect;
    *   how to add a rule: add it to the right step function and that step's `declareRules` list, and add a `tuning.json` block with the same ID;
    *   how to return writes, and how to choose how they combine;
    *   how to sweep a number with the runner;
    *   how to read the "why" view.

#### Simulation core (`src/core`)

##### 10. `src/core/types.ts` (Create; grows each stage)

*   **Type / Scope:** TypeScript types only.
*   **Proposed Changes:**
    *   **`Id`:** a number from 0 to 7, the colonist's index.
    *   **`SiteId`:** `"fish1" | "fish2" | "wood1" | "wood2"`.
    *   **`SpotId`:** `"beach" | "woods" | "tent"`.
    *   **`JobId`:** `"fish" | "wood"`.
    *   **`Weekday`:** a number from 0 to 6, `day % 7`.
    *   **`State`:**
        *   `seed`, and `cast: "random" | "quick-tempered" | "gentle"`, set at creation and never changed;
        *   `day`, `food`, `wood`, `stormDaysLeft`;
        *   `starvation: "workers-first" | "hungriest-first"`;
        *   `crews: Record<SiteId, Id[]>`, ordered lists;
        *   `colonists: Colonist[]`, indexed by ID;
        *   `pairs: Record<PairKey, Pair>`, where `PairKey` is `` `${from}|${to}` `` for every ordered pair;
        *   `affairs: PairKey[]`, holding unordered keys with the lower ID first;
        *   `today: Today`;
        *   `ended: null | "barn" | "perished" | "timeout"`.
    *   **`Colonist`:**
        *   identity: `id`, `name`, `quoteKey`;
        *   hidden attributes: `traits: Record<TraitId, number>`, `prefers: JobId | null`, `type: 1..4`, `likesType: 1..4`;
        *   schedule and pressures: `restDays: Weekday[]` (0 to 7 distinct values in 0..6, sorted), `strain`, `daysSinceRest`;
        *   hunger: `shortStreak`, `fullStreak`, `noFoodStreak`, `level: "normal" | "half" | "disabled"`;
        *   flags: `complained: boolean`, `benchedOn: number | null`;
        *   relationships: `partner: Id | null`, `lastBreakup: { day, ex } | null`;
        *   `mood: { word, kind, target, templateKey }`.
    *   **`Pair`:** `grievance`, `bond`, `scar`, `rejections` (stored on (flirter, target)), and `flirted: boolean`. `flirted` is stored on (q, x): it is set by an accepted flirt between q and x in either direction, or by a rejection of q's flirt at x, as in Python's jealousy test.
    *   **`Today`**, rebuilt each day:
        *   `whereabouts: Record<Id, { kind: "site", site } | { kind: "spot", spot } | { kind: "alone", job } | { kind: "disabled" }>`;
        *   `output: Record<Id, number>`, `catch`;
        *   `debuff: Record<SiteId, number>`;
        *   `rations: Record<Id, number>`;
        *   `skipped: Id[]` (including benched colonists), `resting: Id[]`.
    *   **`Orders`:** `{ crews?: Record<SiteId, Id[]>, restDays?: Record<Id, Weekday[]>, starvation? }`. When `crews` is given, it must list every colonist exactly once. A `restDays` entry may hold 0 to 7 distinct weekdays; a colonist with all 7 never works.
    *   **`StepResult`:** `{ writes: Write[], events: Event[] }`. A step function may also fill in `today` directly; `today` is rebuilt every day and read only by later steps.
    *   **`Write`:** `{ path: Path, value, rule, subject, combine: "sum" | "same" | "max" | "insert" | "remove" }`. `subject` is the canonical key of the colonist or pair the write was computed for. `Path` is a typed union:
        *   `{ colony: "food" | "wood" | "stormDaysLeft" | "starvation" | "ended" }`;
        *   `{ colonist: Id, key: keyof Colonist }`;
        *   `{ pair: PairKey, key: keyof Pair }`;
        *   `{ crews: SiteId }`;
        *   `{ affairs: true }`, used only with `insert` and `remove`.
    *   **`Event`:** `{ day, type: EventType, actors: Id[], job?, rule, cause: Record<string, number>, significant }`. The order of `actors`:
        *   directed events (`cold`, `flirt_ok`, `rejected`, `harass`, `jealous`, `favour`, `complaint`): `[actor, target]`;
        *   `argue`, `fight`, `couple`, `affair`: the pair, lower ID first;
        *   `discovered`: `[p, x, y]`, the cheated-on partner, the cheater, then the lover;
        *   `breakup`: `[p, x]`;
        *   one-colonist events: `[colonist]`.
    *   **`EventType`:** `storm`, `skip`, `disobey`, `cold`, `argue`, `fight`, `favour`, `flirt_ok`, `rejected`, `harass`, `couple`, `affair`, `discovered`, `breakup`, `jealous`, `complaint`, `disabled`, `recovered`, `barn`, `perished`, `timeout`. The *significant* types are the ones the digest reports: `barn`, `perished`, `timeout`, `disabled`, `fight`, `discovered`, `breakup`, `harass`, `couple`, `storm` (on its first day) and `recovered`.

##### 11. `src/core/rng.ts` (Create; stage 0)

*   **Type / Scope:** deterministic randomness.
*   **Proposed Changes:**
    *   `rand(seed, stream, day, ruleId, a = -1, b = -1, draw = 0) → [0, 1)`.
    *   The hash:
        1.  `h` = FNV-1a over the string `` `${stream}/${ruleId}` ``.
        2.  For each of `seed, day, a + 1, b + 1, draw` in that order: `h = fmix32(h ^ Math.imul(x, 0x9E3779B1))`. `fmix32` is the murmur3 finalizer.
        3.  Return `(h >>> 0) / 2**32`.
    *   Helpers:
        *   `randInt(lo, hi, …key)` = `lo + floor(rand(…key) × (hi − lo + 1))`, inclusive;
        *   `sr(x, …key)`, stochastic rounding: `floor(x)`, plus 1 with probability `x − floor(x)`. This ports `sr()` from the Python model.
        *   `pick(list, …key)`.
    *   Streams: `cast`, `weather`, `fish`, `social`, `player`.
    *   Unordered pairs always use (lower ID, higher ID) as `(a, b)` in the key. Cast draws use `day = 0`.

##### 12. `src/core/content.ts` (Create; grows each stage)

*   **Type / Scope:** content loading.
*   **Proposed Changes:**
    *   one zod schema per JSON file;
    *   `loadContent(raw) → Content` throws an error naming the file and field;
    *   `withOverrides(content, { "ruleId.key": number })` is used by sweeps.

##### 13. `src/core/registry.ts` (Create; stage 0)

*   **Type / Scope:** the rule index.
*   **Proposed Changes:**
    *   `declareRules(step, ids[])`: each step file lists the rule IDs it uses. A rule ID names a tuning block and labels writes and events; it is not a separate function.
    *   `rulesFor(step)`.
    *   `checkRegistry(content)` throws if a declared rule ID has no tuning block, or a tuning block (other than the global blocks in `src/content/tuning.json`) has no declared rule. A rule with no numbers has `{}`.

##### 14. `src/core/snapshot.ts` (Create; grows each stage)

*   **Type / Scope:** a read-only view of a step's input.
*   **Proposed Changes:** `Snapshot` wraps a frozen `State`, the content and the seed. Its helpers:
    *   `trait(i, t)`, `isSurly(i)` (strain ≥ `surly.base` + `surly.grit` × grit, i.e. 4 + 2·grit), `dislikes(i, job)`;
    *   `present(i)`: working at a site today;
    *   `working(i)`: working at a site or alone today;
    *   `sameSite(a, b)`: both present at the same site;
    *   `resting(i)`, `attracted(a, b)` (b's type is a's preferred type);
    *   `g(a, b)`, `bond(a, b)`, `scar(a, b)`;
    *   `heat(a, b)` = `g(a, b) + 2·temper(a) + (isSurly(a) ? 1.5 : 0)`. A cold shoulder needs heat ≥ 4, an argument ≥ 6, a fight ≥ 8. Every term adds: a quicker temper or a Surly mood always makes an incident *more* likely, never less. (A shared helper with the opposite sign was a bug in the round-2 draft and in the Python models; both were fixed on 2026-12-08.)
    *   `rand(stream, ruleId, a, b, draw)`, with the seed and day bound in.

##### 15. `src/core/commit.ts` (Create; stage 0)

*   **Type / Scope:** committing a step's writes.
*   **Proposed Changes:** `commit(state, writes, ranges) → State`.
    1.  Group the writes by path. All writes to one path must use the same `combine`, otherwise it throws.
    2.  Combine each group:
        *   `sum`: sort by (rule ID, subject), then add to the current value;
        *   `same`: every value must be equal, otherwise it throws; the value is set;
        *   `max`: the largest value is set, if it is larger than the current one;
        *   `insert` and `remove` (for `affairs`): applied in sorted key order; duplicates are ignored.
    3.  Clamp to the range: pressures 0–10, food and wood ≥ 0, counters ≥ 0.
    4.  Raise each pair's grievance to at least its scar.

##### 16. `src/core/step.ts` (Create; stage 0)

*   **Type / Scope:** the day loop.
*   **Proposed Changes:**
    *   `STEPS`: the 14 step names, in order.
    *   `step(state, orders, content, seed, opts?) → { state, events }`:
        1.  Reset `today`.
        2.  For each step: freeze the state, call the step's function (which resolves its own exclusive outcomes: attendance, couples, favours), `commit` its writes, and sort its events by type (in `EventType` order), then by actor IDs as a tuple.
        3.  Increment `day`.
    *   `opts.order`, for tests only, reorders the colonists and pairs that each step function iterates over. The fairness test uses it.
    *   Once `ended` is set, it returns the state unchanged.

##### 17. `src/core/init.ts` (Create; stage 0)

*   **Type / Scope:** run setup.
*   **Proposed Changes:** `createRun(scenarioId, content, seed, cast = "random") → State`. It calls `castgen` (`src/core/castgen.ts`), applies the scenario overlay and starting crews (`src/content/scenarios.json`; the crew rules are code in this file), and sets food to `economy.startFood` (120). Every other starting value, unless the scenario sets it: day 0, wood 0, `stormDaysLeft` 0; every pair at grievance, bond, scar and rejections 0, with `flirted` false; every colonist single, at hunger level normal, with every streak, `strain` and `daysSinceRest` at 0, `complained` false and `benchedOn` null. Rest days default to one day, `restDays = [(7 − id % 7) % 7]`, which matches Python's rule that colonist *i* rests when `(i + day) % 7 == 0`. The starvation rule starts as workers-first.

##### 18. `src/core/castgen.ts` (Create; stage 0)

*   **Type / Scope:** random casts.
*   **Proposed Changes:** `randomCast(seed, content, flavour = "random")`. All draws come from the `cast` stream.
    *   **Names:** 8 names picked without repeats from `names.json`, excluding any name the scenario fixes (Sally, Hector and Rachel in the triangle).
    *   **Traits:** each one uniform in [0, 1].
    *   **Flavours:** `quick-tempered` (temper in [0.6, 1], forgiveness and warmth in [0, 0.4]) and `gentle` (the reverse), as in Python.
    *   **Preference:** fish, wood or null, equally likely.
    *   **Attraction:** `type` and `likesType`, each a whole number from 1 to 4.
    *   **Quote:** `quoteKey` is the trait farthest from 0.5, and the side it falls on, for example `temper.high`.

##### 19. `src/core/score.ts` (Create; stage 0)

*   **Type / Scope:** scoring.
*   **Proposed Changes:** `score(state) → { total, parts }`:
    *   for a barn, `max(0, 150 − 2·day) + 5·food/(ration.need × 8) + 10·happy`, where `day` is read after `step` has incremented it (Python's `d + 1`). *Happy* means a short streak of 0, normal output, and not Surly;
    *   0 for a colony that perished or ran out of time.

##### 20. `src/core/mood.ts` (Create; stage 1, completed in stage 3)

*   **Type / Scope:** mood selection, registered as the **mood-line** rule in step 14.
*   **Proposed Changes:**
    *   `pickMood(snapshot, i)` follows the rule in the Technical Plan, with floors `strain = 3`, `grievance = 2`, `bond = 4` (*new guess*).
    *   The word table:

| Kind | Sub-kind | Word | Word if Surly | Template key |
|------|----------|------|---------------|--------------|
| none | — | Content | Surly | `mood.neutral` |
| strain | job (complained, and working the disliked job) | Fed up | Surly | `mood.strain.job` |
| strain | hungry (short day) | Hungry | Surly | `mood.strain.hungry` |
| strain | tired (no rest for more than 6 days) | Tired | Surly | `mood.strain.tired` |
| strain | general | Worn out | Surly | `mood.strain.general` |
| grievance | — | Sore | Surly | `mood.grievance` |
| bond | partner | In love | In love | `mood.bond.partner` |
| bond | friend | Fond | Fond | `mood.bond.friend` |
| heartbroken | breakup in the last 7 days | Heartbroken | Heartbroken | `mood.heartbroken` |

    *   The mood is kept until the kind or target changes (for strain, the sub-kind and the job count as the target), or the colonist is in a significant event that day.

##### 21. `src/core/digest.ts` (Create; stage 0, grows each stage)

*   **Type / Scope:** the morning digest.
*   **Proposed Changes:**
    *   `digest(dayEvents, state, content) → string[]` renders significant events only.
    *   The priority order is: barn, perished, timeout, disabled, fight, discovered, breakup, harass, couple, storm (on its first day), recovered.
    *   At most 6 lines.
    *   Template variants are picked with `rand(seed, "social", day, "digest", eventIndex)`.
    *   Templates receive only `{name}`, `{target}` and `{job}`.

##### 22. `src/core/playerView.ts` (Create; stage 0, grows each stage)

*   **Type / Scope:** the player projection.
*   **Proposed Changes:** `playerView(state, dayEvents, content) → PlayerView`, with:
    *   `day`, `food`, `wood`, `storm`, `starvation`;
    *   `sites[]`: `{ id, name, job, crew: { id, name }[] in order, present: { id, name }[], debuffPct }`;
    *   `aroundCamp[]`: `{ id, name, spot }`;
    *   `alone[]`: `{ id, name, job }`;
    *   `colonists[]`: `{ id, name, quote, restDays, condition: "fine" | "hungry" | "weak" | "disabled", moodWord, moodLine }`. *Hungry* means a short day today; *weak* means half output. When several apply, the first of disabled, weak, hungry, fine is shown;
    *   `digest: string[]`;
    *   `ended`.

    The type has no field that can carry traits, preferences, attraction or pressures.

##### 23. `src/core/revealView.ts` (Create; stage 4)

*   **Type / Scope:** the end-of-run projection.
*   **Proposed Changes:** `revealView(state, allEvents, content)` throws unless `ended` is set. It returns:
    *   the score parts;
    *   each colonist's traits, using the `traits.json` labels, plus job preference and attraction type;
    *   a timeline of significant events with their causes, rendered from the reveal templates.

    Reveal templates, and only they, may also use `{cause}` and `{trait}`. `{cause}` is rendered as "label value" pairs from the event's `cause` record. Each rule's `cause` record holds the values it compared with its threshold, for example `{ heat: 8.4, fight: 8 }`.

##### 24. `src/core/replay.ts` (Create; stage 0)

*   **Type / Scope:** replay.
*   **Proposed Changes:**
    *   `replay({ seed, scenario, cast, orders }, content) → { state, events }`. It calls `createRun`, then `step` once per entry in `orders`, stopping early if the run ends. The runner, saves and tests all use it.
    *   `fingerprint(state, events) → { day, food, wood, eventsHash }`, where `eventsHash` is FNV-1a over the JSON of the event log.

##### 25. `src/core/save.ts` (Create; stage 4)

*   **Type / Scope:** the save format. Storage itself is in `src/web`.
*   **Proposed Changes:**
    *   a `SaveFile` zod schema: `{ format: 1, seed, scenario, cast, orders[], fingerprint }`;
    *   `makeSave(run, state, events)`;
    *   `parseSave(json) → SaveFile` throws a readable error on a bad file;
    *   `checkReplay(file, content) → { kind: "match", state, events } | { kind: "differs" } | { kind: "endedEarly", day } | { kind: "error", message }`. It replays the orders and compares the result with the fingerprint.

##### 26. `src/core/steps/index.ts` (Create; grows each stage)

*   **Type / Scope:** registration.
*   **Proposed Changes:** imports each step file below, so the registry is complete. `checkRegistry` runs once content is loaded.

Each step file below lists its rules and their numbers, ported from `spike_stage3.py` unless marked.

##### 27. `src/core/steps/orders.ts` (Create; stage 0)

*   **Type / Scope:** step 1.
*   **Proposed Changes:** **apply-orders** `{}`. It validates the orders (each colonist in exactly one crew) and sets crews, rest days and the starvation rule.

##### 28. `src/core/steps/storm.ts` (Create; stage 0)

*   **Type / Scope:** step 2.
*   **Proposed Changes:** **storm** `{ chance = 0.10, maxDays = 2 }`.
    *   With `stormDaysLeft == 0`, a roll on the weather stream below `chance` sets `stormDaysLeft = randInt(1, maxDays)`.
    *   If `stormDaysLeft > 0`, today is stormy and the count drops by 1.
    *   A storm emits a `storm` event on its first day.

##### 29. `src/core/steps/attendance.ts` (Create; stage 0 for rest and disabled, stage 1 for the rest)

*   **Type / Scope:** step 3. Whereabouts are resolved per colonist, by precedence.
*   **Proposed Changes:**
    1.  **rest-day** `{}`: `day % 7` is in `restDays`. The colonist goes to a leisure spot.
    2.  **disabled-absent** `{}`.
    3.  **benched** `{}`: `benchedOn == day`. This counts as a skip for cover grievance (benched colonists are listed in `today.skipped`), and the colonist goes to a leisure spot.
    4.  **skip-work** `{ base = 6, dil = 2, chance = 0.3 }`: strain ≥ base + dil·diligence, then a roll on the social stream below `chance`. The colonist goes to a leisure spot and a `skip` event is logged; it is not significant.
    5.  **disobey** `{ base = 8, dil = 2 }`: strain ≥ base + dil·diligence, and the colonist dislikes today's job at their site. They work their preferred job "alone", away from any crew. `complained` is set, and a `disobey` event is logged.

    Also:
    *   **leisure-spot** `{ avoidAt = 3 }`: resolved after everyone's whereabouts are known, over every colonist at leisure today (resting, skipping or benched).
        1.  Shuffle them with a keyed draw on the social stream for this day, so no ID goes first by default.
        2.  In that order, each colonist i considers the two shared spots, the beach and the woods. A spot is closed to i if anyone already there has `g ≥ avoidAt` toward i, or i has `g ≥ avoidAt` toward them.
        3.  Of the open spots, i joins the one where the sum of `bond(i, o)` over the colonists already there is highest. An empty spot scores 0. Ties go to the beach.
        4.  If both shared spots are closed, i stays in their tent, alone.

        The choice reads only the frozen grievance and bond values. Spots are real: only colonists at the same shared spot count as together for bonding and flirting.

##### 30. `src/core/steps/work.ts` (Create; stage 0, cold shoulder added in stage 2)

*   **Type / Scope:** step 4.
*   **Proposed Changes:**
    *   **work-output** `{ fishMin = 3, fishMax = 7, wood = 2, half = 0.5, surlyMult = 0.75 }`, for each present or lone colonist:
        *   `mult` = (half output ? 0.5 : 1) × (Surly ? 0.75 : 1) × (cold shoulder ? 0.9 : 1);
        *   fishing: 0 in a storm, otherwise `sr(randInt(3, 7) × mult)` with keys on the fish stream (`randInt` uses `draw` 0, the rounding `draw` 1);
        *   wood: `sr(2 × mult)`, also on the fish stream as in Python, with `draw` 1.

        The same draws are also used to compute the output without the cold-shoulder factor, for the debuff.
    *   **cold-shoulder** `{ factor = 0.9 }`: the colonist has `heat(i, o) ≥ cold` toward at least one present crew-mate. The factor applies at most once. A `cold` event is logged for the first such crew-mate by ID.
    *   **site-debuff** `{}`: `debuffPct` = 100 × (output without cold shoulders − actual output) ÷ output without cold shoulders, for each site. It is 0 when no one is present.
    *   The total catch is added to food, and wood is added to the wood store.
    *   **Local chain:** for each colonist, the multipliers feed the output, and the cold shoulder also feeds the site debuff.

##### 31. `src/core/steps/rationing.ts` (Create; stage 0, favours in stage 2)

*   **Type / Scope:** step 5. It is one colony rule, plus the favour matching.
*   **Proposed Changes:**
    *   **ration** `{ need = 3, greedAbove = 0.7 }`, in this order:
        1.  Greedy colonists (greed > 0.7), highest greed first, ties by lower ID: each takes 3 if at least 3 food remain. Otherwise they get 0.
        2.  Everyone else, in the starvation rule's order: each gets 1 if at least 1 food remains.
        3.  Top-ups, in the starvation rule's order: a colonist holding 1 goes up to 3 if at least 2 food remain.

        The starvation rule's order:
        *   workers-first sorts by (not working today at a site or alone, hunger level normal → half → disabled, ID);
        *   hungriest-first sorts by (−shortStreak, ID).

        Disabled colonists are included.
    *   **favour** `{ base = 6, warmth = 2, bond = 1.0, grievance = 1.0 }` (stage 2):
        *   a possible gift is a giver holding 3, a receiver holding less than 3, and `bond(giver, receiver) ≥ base − warmth·warmth(giver)`;
        *   gifts are matched in order of descending bond, ties by (giver ID, receiver ID);
        *   each giver gives once, and each receiver receives once;
        *   a gift moves 1 food. The receiver gets +1.0 bond toward the giver, and −1.0 grievance toward the giver (not below 0).
    *   **Local chain:** the rations from `ration` feed `favour` in the same step.

##### 32. `src/core/steps/pressures.ts` (Create; stage 2)

*   **Type / Scope:** step 6, run for every ordered pair (a, b).
*   **Proposed Changes:**
    *   **Grievance gains**, summed:
        *   **grievance-hungry** `{ amt = 0.3 }`: a got less than 3 and b got 3. The gain is amt × (1 + greed(b)). This is the colony's rationing resentment, and it covers workers-first too.
        *   **grievance-cover** `{ amt = 1.0 }`: b skipped or was benched, and b belongs to a's crew while a is present at it.
        *   **friction** `{ chance = 0.25, amt = 1.0 }`: sameSite(a, b), then a roll on the social stream.
        *   **surly-crewmate** `{ amt = 0.3 }`: sameSite(a, b), and b is Surly.
    *   **grievance-scale** `{ temperBase = 0.5, bondCap = 10, bondDiv = 20 }`: the summed gain is multiplied by (0.5 + temper(a)) × (1 − min(bond(a, b), 10) / 20).
    *   **grievance-fade** `{ base = 0.05, forgive = 0.15 }`: −(base + forgive·forgiveness(a)) each day. The result is capped at 10 and never goes below the scar.
    *   **Bond** (asymmetric; each colonist's warmth drives their own bond):
        *   **bond-crew** `{ amt = 0.15, warmthBase = 0.5 }`: sameSite(a, b) gives +amt × (0.5 + warmth(a)).
        *   **bond-good-catch** `{ amt = 0.2, perFisher = 5 }`: sameSite(a, b), a fished, and today's catch ≥ 5 × the number of fishers.
        *   **bond-shared-rest** `{ amt = 0.3 }`: both at the same shared leisure spot (beach or woods).
        *   **bond-fade** `{ amt = 0.05 }`: neither of the above (apart), so −0.05, with a floor of 0. Bond is capped at 10.
    *   **Local chain:** for each ordered pair, the grievance gains are summed, scaled by grievance-scale, then faded, before one write.

##### 33. `src/core/steps/clashes.ts` (Create; stage 2)

*   **Type / Scope:** step 7, run once per unordered pair at the same site with both present.
*   **Proposed Changes:**
    *   The pair's level is `top` = max(`heat(a, b)`, `heat(b, a)`).
    *   **fight** `{ scar = 3, relief = 3, strain = 1 }`: top ≥ `heat.fight` (8).
        *   Both colonists are benched tomorrow. This is a `same` write, so a colonist in two fights is simply benched.
        *   Each direction's scar becomes max(scar, 3) (a `max` write), and its grievance becomes max(scar, g − 3).
        *   Each fighter gets +1 strain.
        *   One `fight` event is logged.
    *   **argue** `{ chance = 0.3, relief = 1, woodCost = 1 }`: no fight, top ≥ `heat.argue` (6), then a roll on the social stream.
        *   Each direction's grievance becomes max(scar, g − 1).
        *   Each arguing woodcutter costs 1 wood.
        *   One `argue` event is logged.
    *   There is no cap: a colonist can clash with several crew-mates on the same day.

##### 34. `src/core/steps/flirting.ts` (Create; stage 3)

*   **Type / Scope:** step 8, run for every ordered pair (a, b).
*   **Proposed Changes:**
    *   *Near* means sameSite(a, b), or both at the same shared leisure spot.
    *   **flirt** `{ bondMin = 4, chance = 0.2 }`:
        *   needs near, attracted(a, b), bond(a, b) ≥ 4, and b is not a's partner;
        *   the chance is p = 0.2, × infidelity(a) if a is partnered, × (1 − morality(a)) if b is partnered;
        *   then a roll on the social stream.
    *   **flirt-accepted** `{ bond = 1 }`: if attracted(b, a), +1 bond in both directions, and a `flirt_ok` event is logged.
    *   **flirt-rejected** `{ toFlirter = 1.0, toTarget = 0.5 }`: otherwise, b → a grievance +1.0, a → b grievance +0.5, `rejections` on (a, b) +1, and a `rejected` event is logged.
    *   **harassment** `{ rejections = 2, moralBelow = 0.3, amt = 2.0, partnerAmt = 1.0 }`: a rejection takes the count to ≥ 2 and morality(a) < 0.3.
        *   b → a grievance +2.0 more;
        *   b's partner → a grievance +1.0;
        *   a `harass` event is logged.
    *   **couple-form** `{ bond = 6 }`: after an accepted flirt, both bonds (including today's +1) are ≥ 6, the pair is not already an affair, and both are single.
        *   It is a couple candidate. A pair that qualifies in both directions on the same day is one candidate. Candidates that share a colonist are resolved by the higher mutual bond (the lower of the pair's two bonds); ties go to the lower pair of IDs.
        *   A `couple` event is logged.
    *   **affair** `{ bond = 6 }`: the same bond test, but at least one of the pair is partnered, they are not partners with each other, and they are not already having an affair.
        *   It needs a roll < the highest infidelity among the partnered members, and a second roll > the lower morality of the two.
        *   The affair is added, and an `affair` event is logged.
    *   **Local chain:** for each ordered pair (a, b), in order: the flirt roll → accepted or rejected → the updated rejection count → harassment → couple candidate or affair. Other pairs see none of these until the next step.

##### 35. `src/core/steps/affairs.ts` (Create; stage 3)

*   **Type / Scope:** step 9.
*   **Proposed Changes:** for each affair {x, y}, check each member whose partner p is not the other member.
    *   **affair-discovery** `{ base = 0.05, sameSite = 0.15, grievance = 5, scar = 3 }`: the chance is 0.05, + 0.15 if p shares a site with x or y. Roll on the social stream, with the members in ID order.
        *   On discovery, p → x and p → y grievance +5, and those scars become max(scar, 3).
        *   The affair ends, and a `discovered` event is logged. An affair stops being checked after its first discovery.
    *   **breakup** `{}`: after a discovery, a roll > forgiveness(p) ends the couple: p and x become single (`same` writes), and `lastBreakup` is set for both. A `breakup` event is logged.
    *   **Local chain:** for each affair, discovery feeds the breakup roll.

##### 36. `src/core/steps/jealousy.ts` (Create; stage 3)

*   **Type / Scope:** step 10.
*   **Proposed Changes:**
    *   **couple-apart** `{ strain = 0.3 }`: partners p and q are both working (at a site or alone), and not at the same site. p gets +0.3 strain.
    *   **jealous-of-rival** `{ rate = 0.4, temperBase = 0.5, seenBond = 4 }`, for partner p of q, and rival x. All of these must hold:
        *   sameSite(q, x), and attracted(q, x);
        *   p can see it: bond(q, x) ≥ 4, or `flirted` is set on (q, x);
        *   p is at the same site as q, or as x.

        Then p → x grievance +0.4 × jealousy(p) × (0.5 + temper(p)), and a `jealous` event is logged.

##### 37. `src/core/steps/hunger.ts` (Create; stage 0)

*   **Type / Scope:** step 11.
*   **Proposed Changes:** **hunger-state** `{ halfAfterShort = 2, disableAfterShort = 7, disableAfterNoFood = 2, recoverAfterFull = 2 }`.
    *   **Streaks:** a ration of 0 adds 1 to `noFoodStreak`, otherwise it resets. Less than 3 adds 1 to `shortStreak` and resets `fullStreak`; 3 does the reverse.
    *   **Transitions:** the first matching rule applies:
        1.  `noFoodStreak ≥ 2` → disabled;
        2.  normal and `shortStreak ≥ 2` → half;
        3.  half and `shortStreak ≥ 7` → disabled;
        4.  disabled and `fullStreak ≥ 2` → half, and `fullStreak` resets to 0;
        5.  half and `fullStreak ≥ 2` → normal.
    *   Moving into disabled logs a `disabled` event; moving out of it logs `recovered`.

##### 38. `src/core/steps/strain.ts` (Create; stage 1)

*   **Type / Scope:** step 12, per colonist.
*   **Proposed Changes:**
    *   `daysSinceRest` resets to 0 on a rest day, and otherwise adds 1.
    *   **Gains:**
        *   **strain-hunger** `{ amt = 2, gritBase = 1.5 }`: on a short day, +2 × (1.5 − grit).
        *   **strain-no-rest** `{ amt = 1.5, days = 6, gritBase = 1.5 }`: when `daysSinceRest` (already updated in this step) `> 6`, +1.5 × (gritBase − grit).
        *   **strain-disliked-job** `{ amt = 1.0, dilBase = 1.5 }`: for working a disliked job (at a site or alone), +1.0 × (1.5 − diligence).
        *   **strain-grudge** `{ amt = 0.1, threshold = 4 }`: +0.1 per present crew-mate o with g(i, o) ≥ threshold.
    *   **strain-fade** `{ fed = 0.5, rest = 4 }`: −0.5 on a full ration, and −4 × (1 − diligence) on a rest day. A lazy colonist (diligence near 0) loses up to 4, one who loves to work (near 1) loses almost nothing, and the average over a random cast is Python's −2. Strain is clamped to 0–10.
    *   **job-complaint** `{}`: if the colonist is Surly (using this step's result) and worked a disliked job, `complained` is set, and a `complaint` event is logged; it is not significant.
    *   **Local chain:** for each colonist: the `daysSinceRest` update → gains and fades → the new strain → the job complaint.

##### 39. `src/core/steps/endcheck.ts` (Create; stage 0)

*   **Type / Scope:** step 13.
*   **Proposed Changes:** **end-check** `{ barnWood = 100, dayCap = 150 }`. The first matching rule applies:
    1.  every colonist disabled → `perished`;
    2.  wood ≥ 100 → `barn`;
    3.  `day + 1 ≥ 150` → `timeout`.

##### 40. `src/core/steps/mood.ts` (Create; stage 1)

*   **Type / Scope:** step 14.
*   **Proposed Changes:** **mood-line** `{ strain = 3, grievance = 2, bond = 4 }`. It calls `pickMood` (`src/core/mood.ts`) and sets `mood`.

#### Content (`src/content`)

##### 41. `src/content/scenarios.json` (Create; stage 0, triangle in stage 3)

*   **Type / Scope:** data.
*   **Proposed Changes:** data only. The schema is `{ id, names?: Record<Id, string>, types?: Record<Id, 1..4>, likesType?: Record<Id, 1..4>, likesTypeRoll?: { id, p, yes, no }, partners?: [Id, Id, bond][], crewRule: "standard" | "triangle" }`. The crew rules are code, in `src/core/init.ts`; the bullets below describe them. Two scenarios:
    *   **`standard`:** a random cast, `crewRule: "standard"`.
        *   The cast order is shuffled with the cast stream.
        *   The first 5 are fishers, the last 3 woodcutters.
        *   `fish1` = fishers 1, 3 and 5; `fish2` = fishers 2 and 4; `wood1` = woodcutters 1 and 3; `wood2` = woodcutter 2. This ports Python's `fish[0::2]`, `fish[1::2]`, `wood[0::2]` and `wood[1::2]`.
    *   **`triangle`:** a random cast with an overlay.
        *   **Names:** colonists 0, 1 and 2 are named Sally, Hector and Rachel; the other five get random names, never one of those three.
        *   **Attraction:** Sally and Rachel are type 2, Hector is type 3. Hector likes type 2, and Sally likes type 3. Rachel likes type 3 with probability 0.5, a roll on the cast stream, and otherwise type 1 (`likesTypeRoll: { id: 2, p: 0.5, yes: 3, no: 1 }`).
        *   **The couple:** Sally and Hector are partners, with bond 7.0 in both directions.
        *   **Crews:** `fish1` = [Sally, Hector, Rachel]. The other five are shuffled: `fish2` = the first 2, `wood1` = the next 2, `wood2` = the last 1.
        *   All traits and preferences stay random.

##### 42. `src/content/traits.json` (Create; stage 0)

*   **Type / Scope:** data.
*   **Proposed Changes:** nine rows (Grit, Diligence, Greed, Quick temper, Forgiveness, Warmth, Jealousy, Infidelity, Morality). Each row has `id`, `label`, `range: [0, 1]` and `hint`. Every trait is named so that a high value means *more* of the named behaviour: high temper (`id: temper`, label "Quick temper") flares up sooner. Avoid labels built on heat or cold metaphors (such as "hot-headed" or "cool-headed"), which invite sign mistakes. The hints are used only by the reveal.

##### 43. `src/content/tuning.json` (Create; grows each stage)

*   **Type / Scope:** data.
*   **Proposed Changes:**
    *   One block per rule ID in `src/core/steps/*.ts`, with the values listed there. Blocks are added in the stage that adds the rule.
    *   Global blocks:
        *   `economy { startFood: 120 }`;
        *   `surly { base: 4, grit: 2 }`;
        *   `heat { cold: 4, argue: 6, fight: 8, temper: 2, surly: 1.5 }`;
        *   `ranges { pressure: [0, 10] }`;
        *   `score { base: 150, perDay: 2, perRationDay: 5, perHappy: 10 }`.
    *   Each number has exactly one key. The daily need is `ration.need`. The clash levels live only in `heat`, so the `fight` and `argue` blocks hold their other numbers but no `level`.

##### 44. `src/content/jobs.json`, `sites.json`, `places.json` (Create; stage 0)

*   **Type / Scope:** data.
*   **Proposed Changes:**
    *   jobs: `fish` and `wood`;
    *   sites: `fish1`, `fish2`, `wood1` and `wood2`, each with a display name and its job;
    *   places: `beach`, `woods` and `tent`, each with a display name.

##### 45. `src/content/names.json` (Create; stage 0)

*   **Type / Scope:** data.
*   **Proposed Changes:** at least 40 given names, with no genders implied by the game.

##### 46. `src/content/text.json` (Create; grows each stage)

*   **Type / Scope:** data.
*   **Proposed Changes:** these keys:
    *   `digest.<EventType>`: 2–4 variants for each significant event type;
    *   `mood.<key>`: variants for each key in the `src/core/mood.ts` table;
    *   `quote.<trait>.<high|low>`: 2 profile quotes each, none naming the trait;
    *   `reveal.<EventType>` and `reveal.trait.<trait>`: the reveal templates;
    *   `ui.*`: labels and buttons.

    Play-time placeholders are `{name}`, `{target}` and `{job}`. Reveal templates may also use `{cause}` and `{trait}`.

##### 47. `src/content/index.ts` (Create; stage 0)

*   **Type / Scope:** a loader.
*   **Proposed Changes:** imports the JSON files and returns `loadContent(...)`. It is used by both the web build and the runner.

#### Headless runner (`src/runner`)

##### 48. `src/runner/cli.ts` (Create; stage 0, grows each stage)

*   **Type / Scope:** a command-line tool, using `node:util` `parseArgs` with `allowPositionals`, and `--set` marked `multiple`.
*   **Proposed Changes:** these commands:
    *   `sweep <scenario> --seeds N --player P [--cast random|quick-tempered|gentle] [--starvation workers-first|hungriest-first] [--move-rachel DAY] [--set rule.key=value …] [--out runs/x.jsonl]`;
    *   `log <scenario> --seed S --player P [--why]`;
    *   `replay <file> [--why]`;
    *   `check [--stage N | --all]`. Passing both flags is an error.

    The exit code is non-zero if a design gate fails. A port check outside its band prints a warning.
*   **The run loop,** shared by every command:

    ```text
    state = createRun(scenario, content, seed, cast); events = []; memory = {}
    while state.ended is null:
        orders = player(playerView(state, events, content), memory, seed)
        { state, events } = step(state, orders, content, seed)
    ```

    The first call sees day 0, so a player's starting crews apply from day 0. `events` holds the day just finished.
*   **`--starvation hungriest-first`** makes the scripted player set that rule on day 0. The report prints its perish rate next to workers-first. It is reported, not gated.
*   **`--out`** writes one JSON line per run: `{ seed, ended, day, score, food, wood, bucket?, counts }`, where `counts` holds the number of events of each type.
*   **`log`** prints each day's `playerView`, then the digest. `--why` adds the hidden causes.

##### 49. `src/runner/targets.json` (Create; grows each stage)

*   **Type / Scope:** data: the gates.
*   **Proposed Changes:** one row per gate. `check` exits non-zero only when a design gate fails; a port check outside its band prints a warning.
*   **Schema** (zod, in `src/runner/targets.ts`): `{ id, stage, kind: "design" | "port", runs: Record<name, { scenario, cast, player, starvation?, moveRachel?, seeds: [from, to] }>, metric: MetricId, compare?: { a, b, op: "diff" | "ratio" | "pairedDiff" }, pass: { range?: [lo, hi], min?, max?, ref?: number | Record<Bucket, number>, tol? } }`.
*   **Metrics:**
    *   `perishRate`: runs that end `perished` ÷ runs. A timeout is not perishing.
    *   `surlyDaysMean`: colonist-days spent Surly, counted after the strain step, over every colonist, averaged over runs.
    *   `fightRunRate`: runs with at least one `fight` ÷ runs.
    *   `debuffSiteDaysMean`: site-days with `debuffPct > 0`, averaged over runs.
    *   `bucketShare`: the share of triangle runs in each labeler bucket.
    *   `criterionA`: the largest bucket share, the number of buckets above 10%, and the "content" share.
    *   `rachelDramaShare`: the share of triangle runs labelled jealousy, affair, harassment or rejected flirt.
    *   `pairedDiff` compares two runs on the same seed and averages the difference.
*   **Seeds** are 0 to 1,999 for every row.
*   **Python values** were measured on 2026-12-08 with `spike_stage3.run(s, stage=N, start=120, emergency_mode="move", player=P)`, after the heat fix. Its `stage` switch turns off later systems: 0 = economy only, 1 = adds strain, 2 = adds grievance, bond, clashes and favours, 3 = everything. Its `rush` player re-picks its one fisher daily. Rates are percentages of runs.
*   **Port-check bands** are Python ± 3 standard errors of the difference between two 2,000-seed samples, rounded outward.

| Stage | Kind | Scenario / cast | Player | Metric | Python | Band or pass |
|-------|------|-----------------|--------|--------|--------|------|
| 0 | port | standard / random | static | perish rate | 4.9% | 3–7% |
| 0 | port | standard / random | rush | perish rate | 37.9% | 33–43% |
| 1 | port | standard / random | static | perish rate | 8.8% | 6–12% |
| 1 | port | standard / random | static | mean Surly colonist-days per run | 19.8 | 16–24 |
| 2 | port | standard / random | static | perish rate | 18.1% | 14–22% |
| 2 | port | standard / random | detective | perish rate | 9.3% | 6–12% |
| 2 | port | standard / random | static | runs with at least one fight | 37.2% | 32–42% |
| 2 | port | standard / random | detective vs static | mean debuffed site-days | 8.2 vs 25.1 | detective ≤ 50% of static |
| 3 | port | standard / random | detective | perish rate (difficulty target) | 9.3% | 5–10% |
| 3 | **design** | standard / random | static − detective, paired on the same seeds | perish rate gap (criterion c) | +9.4 pp (static 18.8%), standard error 0.7 | ≥ +5 pp |
| 3 | **design** | triangle / random | static | criterion (a) | largest bucket 35%, 3 buckets > 10%, content 8% (`spike_stage3.histogram(2000, player="static", start=120, emergency_mode="move")`) | largest ≤ 50%, ≥ 3 buckets > 10%, content < 25% |
| 3 | port | triangle / random | static | each bucket | content 8, friction 35, jealousy 29, affair 6, harassment 1, rejected 3, other 17 | each ± 5 pp |
| 3 | **design** | triangle / random | static, then static with Rachel moved after day 5 | Rachel-drama share: jealousy + affair + harassment + rejected (criterion c) | 39% → 0% (`move_rachel_on=5`) | drops by ≥ 20 pp |

*   At stage 0, the detective behaves exactly like static, because there are no debuffs or complaints yet. Its stage-0 rows are therefore omitted.
*   Shares are rounded, so a sum of rounded shares can differ from the rounded total by a point.
*   The heat fix (`src/core/snapshot.ts`) made fights much more common than in the round-2 draft's numbers (13.5% → 38% of static runs), and widened the reorganizing gap (+7.3 → +9.4 pp).
*   Before 2026-12-08, the stage 0 and 1 rows came from `spike_econ_rationing.py` and `spike_strain.py`, whose mechanics differ (daily fisher re-picks, no crews). Those models are kept as history only.

##### 50. `src/runner/players.ts` (Create; stage 0, detective logic in stages 1–2)

*   **Type / Scope:** scripted players, ported from the end of `run()` in `spike_stage3.py`. Each is `(view: PlayerView, memory, seed) → Orders`. `memory` is the player's own notes, kept between days.
*   **Proposed Changes:** none of them change rest days, so the defaults from `src/core/init.ts` always apply.
    *   **Low-food move** (static and detective, `reserve = 48`, a player setting rather than a game rule):
        *   when food ends the day below 48 and no one has been moved yet, every `wood1` member is appended to `fish1`, and every `wood2` member to `fish2`. Each moved colonist's home site is remembered;
        *   when food ends the day at 48 or more, every remembered colonist still on a fishing site returns to the end of their home crew. The list is then cleared.
    *   **static:** workers-first, the low-food move, and no other crew changes.
    *   **rush:** each morning, 1 fisher on `fish1` (the lowest-ID colonist not resting that day, re-picked daily, as in Python's rush player) and everyone else split between `wood1` and `wood2`. No low-food move.
    *   **detective:** static's behaviour, plus these steps each evening, after the low-food move:
        1.  **Preference move:** remember every colonist whose mood line has named a job, meaning they dislike that job. The lowest-ID complainer who is still crewed at a site of that job is swapped with a colonist at a site of the other job. Candidates are ordered by (has complained, ID), and the first is taken. Only one such move is made per day.
        2.  **Crew splitting:** for each site in order (`fish1`, `fish2`, `wood1`, `wood2`), the site is eligible if:
            *   its `debuffPct > 0` today;
            *   it wasn't swapped in the last 2 days;
            *   it has at least 2 crew.

            For an eligible site, take the crew member at its round-robin pointer (the pointer is kept in memory, then advanced). Swap them with a colonist picked from the other site of the same job, using `rand(seed, "player", day, "detective", siteIndex)`. A swap puts each colonist in the other's place in the crew list. Both sites' last-swap day is recorded. If the other site is empty, the pointer still advances and no swap is made.
            *   "Swapped in the last 2 days" means `day − lastSwap < 2`.
    *   **moveRachel(n):** a static player who, on the evening when `state.day` (after the increment) equals n, swaps Rachel with the first member of `fish2`, if she is still on `fish1`. This happens before the low-food move, as in Python. The criterion (c) gate uses n = 5.

##### 51. `src/runner/labeler.ts` (Create; stage 3)

*   **Type / Scope:** story labels.
*   **Proposed Changes:** `label(events, roles: { sally, hector, rachel }) → Bucket` ports `label()` from Python. It reads only the event types Python's labeler saw: `cold`, `argue`, `fight`, `flirt_ok`, `rejected`, `harass`, `couple`, `affair`, `discovered`, `breakup` and `jealous`. Favours, skips, complaints and the rest are ignored. An event is *among the three* when its first two actors are both in the triangle. The buckets are checked in this order, and the first that fits is the label:
    1.  **"affair":** an `affair` between Hector and Rachel.
    2.  **"harassment":** a `harass` event between them, in either direction.
    3.  **"rejected flirt, then fight/breakup":** a `rejected` event between them, plus either a fight among the three or any breakup.
    4.  **"jealousy, acting out":** Sally `jealous` of Rachel, plus a `cold`, `argue` or `fight` between Sally and Rachel.
    5.  **"content":** no event among the three, apart from `couple`.
    6.  **"everyday friction":** every event among the three is `cold`, `argue` or `fight`.
    7.  **"other":** anything else.

##### 52. `src/runner/report.ts` (Create; stage 0)

*   **Type / Scope:** output.
*   **Proposed Changes:**
    *   For sweeps: a bucket histogram as a text bar chart, the mean and standard deviation of the score, the perish rate, and a pass/fail line for each gate.
    *   For `log` and `replay`: a readable day-by-day log of digest lines, plus causes when `--why` is set.

#### Web UI (`src/web`, stage 4)

##### 53. `src/web/main.tsx` and `src/web/App.tsx` (Create)

*   **Type / Scope:** the React entry and layout.
*   **Proposed Changes:**
    *   `App` holds `{ run: { seed, scenario, cast, orders[] }, state, events[], pendingOrders }`.
    *   "Next day" calls `step`, adds the orders to `orders[]`, and autosaves.
    *   The layout: the digest at the top, the site board in the middle, the orders panel at the side.
    *   It shows the end screen once `ended` is set.
    *   Components receive only `PlayerView` or `revealView` output.

##### 54. `src/web/NewRun.tsx` (Create)

*   **Type / Scope:** a component.
*   **Proposed Changes:** a scenario picker (standard or triangle), and a seed field that is pre-filled from `crypto.getRandomValues` and can be edited. Starting a run here adds a new autosave.

##### 55. `src/web/SiteBoard.tsx` (Create)

*   **Type / Scope:** a component.
*   **Proposed Changes:**
    *   four site columns, each with its job, the crew in order (absent members dimmed), and the debuff when it is above 0;
    *   an "Around camp" column ("Hector: the beach");
    *   an "On their own" column ("Sally: fishing alone");
    *   each colonist has a site dropdown; moving them appends them to the end of that crew.

##### 56. `src/web/OrdersPanel.tsx` (Create)

*   **Type / Scope:** a component.
*   **Proposed Changes:**
    *   seven weekday toggles for each colonist's rest days (0 to 7 may be on);
    *   the starvation-rule toggle;
    *   food, wood and storm status;
    *   the "Next day" button.

##### 57. `src/web/Digest.tsx` and `src/web/ColonistProfile.tsx` (Create)

*   **Type / Scope:** components.
*   **Proposed Changes:**
    *   `Digest` shows the latest digest lines.
    *   `ColonistProfile` is the click-through, showing name, quote, condition, mood word, mood line and rest days.

##### 58. `src/web/EndScreen.tsx` (Create)

*   **Type / Scope:** a component.
*   **Proposed Changes:**
    *   the outcome, and the score breakdown;
    *   the reveal: a table of colonists × traits, with job preference and attraction type;
    *   the incident timeline with causes;
    *   "New run" and "Export run" buttons.

##### 59. `src/web/storage.ts` and `src/web/SaveMenu.tsx` (Create)

*   **Type / Scope:** storage, and a component.
*   **Proposed Changes:**
    *   **`storage.ts`:**
        *   keeps one autosave per run under the `localStorage` key `colony.run.<scenario>.<seed>`, plus an index `colony.runs` listing them newest first, with try/catch around every access;
        *   downloads the save as `colony-run-<seed>.json`;
        *   reads an uploaded file through `parseSave`.
    *   **On load:** the save is checked with `checkReplay`. On `differs` or `endedEarly`, the menu offers "Replay under new rules" or "Discard", with the warning that the story may change. On `error`, it offers "Discard" and shows the error.
    *   **`SaveMenu.tsx`:** resume (runs listed newest first), export and import.

##### 60. `src/web/dev/WhyView.tsx` (Create)

*   **Type / Scope:** the developer tool. It is loaded through `if (__DEV_TOOLS__) import("./dev/WhyView")`, so production builds leave it out.
*   **Proposed Changes:**
    *   a hidden-state table: traits, pressures and pairs;
    *   the event log, which can be filtered by colonist, rule and day, with each event's `cause`.

##### 61. `src/web/styles.css` (Create)

*   **Type / Scope:** styling.
*   **Proposed Changes:** black-and-white monospace text, a single-column layout below 600 px, and no horizontal scrolling.

#### Tests (`tests`)

##### 62. `tests/helpers/state.ts` and `tests/fixtures/` (Create; stage 0)

*   **Type / Scope:** test helpers.
*   **Proposed Changes:**
    *   **`makeState(overrides)`:** builds a valid `State` with chosen traits, crews, pressures and today's whereabouts.
    *   **`runStep(name, state, content, seed)`:** runs one step.
    *   **`tests/fixtures/bad-content/`:** one file per kind of error, named for it: `traits.missing-field.json`, `tuning.unknown-rule.json`, `tuning.missing-rule.json`, `scenarios.bad-crew-rule.json`, `text.missing-key.json`, `names.too-few.json`.

##### 63. `tests/core/rng.test.ts`, `commit.test.ts`, `registry.test.ts`, `content.test.ts` (Create; stage 0)

*   **Type / Scope:** unit tests.
*   **Proposed Changes:**
    *   **RNG:**
        *   the same key gives the same value, and changing `draw` changes it;
        *   changing only the stream changes the value for the same key;
        *   100,000 draws fall in 10 equal buckets, each holding between 9% and 11% of the draws.
    *   **Commit:**
        *   `sum` writes give the same result for shuffled input;
        *   identical `same` writes pass, and different ones throw;
        *   `max` keeps the larger value;
        *   clamping works, including the scar floor.
    *   **Registry:** each declared rule ID has a matching tuning block, and the reverse.
    *   **Content:** each bad fixture gives an error naming its file and field, and `withOverrides` changes only the named key.

##### 64. `tests/core/steps/*.test.ts` (Create; one file per step file, in that step's stage)

*   **Type / Scope:** rule unit tests, one file for each file in `src/core/steps/`.
*   **Proposed Changes:** each rule has a case where it fires and a case where it doesn't. Required cases:
    *   **init:** the standard crew split, the triangle overlay, and no random name equal to a fixed one;
    *   **digest:** the priority order and the 6-line cap;
    *   **attendance:** the precedence order, a disobeying colonist working alone, two colonists with a grudge choosing different leisure spots, and friends at leisure choosing the same spot;
    *   **work:** the multipliers combined, the cold shoulder applied only once, and the heat sign: with temper 1, Surly and g = 0.5, heat is 4 and the cold shoulder fires, while with temper 0, not Surly and the same g it doesn't;
    *   **rationing:** both starvation rules with short food, a greedy colonist getting 0, and favour matching;
    *   **pressures:** hungry grievance toward every fed colonist, and the bond cap and fade;
    *   **clashes:** one colonist fighting two crew-mates on the same day, the scar floor, and a quick-tempered colonist fighting at a lower grievance than a calm one;
    *   **flirting:** competing couple candidates;
    *   **hunger:** every transition, in order;
    *   **end check:** perished and barn on the same day gives `perished`, and the day cap.

##### 65. `tests/core/fairness.test.ts` and `determinism.test.ts` (Create; stage 0, re-run each stage)

*   **Type / Scope:** property tests (fast-check).
*   **Proposed Changes:**
    *   **Fairness:** for random seeds and 30 days of random orders, shuffling the colonist and pair processing order inside every step (`opts.order`) gives an identical final state and event list.
    *   **Determinism:** two runs from the same seed and orders give identical event logs. Changing a social tuning number leaves every weather-stream draw, and so every `storm` event, identical. At stage 0 the number changed is `leisure-spot.avoidAt`.

##### 66. `tests/core/views.test.ts`, `save.test.ts`, `score.test.ts`, `tests/runner/labeler.test.ts`, `players.test.ts` (Create; views and score in stage 0, labeler in stage 3, save in stage 4)

*   **Type / Scope:** unit tests.
*   **Proposed Changes:**
    *   **Views:**
        *   `playerView` has no trait, preference, attraction or pressure field;
        *   the play-time sections of `text.json` contain no trait or pressure word stem (the list under "What the player sees, and what stays hidden");
        *   `revealView` throws before the run ends;
        *   from stage 1, the mood follows the `src/core/mood.ts` table and stays put until its kind or target changes.
    *   **Save:**
        *   a save round-trips through replay to the same state and events;
        *   after a tuning change that alters the run, `checkReplay` returns `differs`; a run that now ends before the saved day returns `endedEarly`;
        *   a malformed file is rejected.
    *   **Score:** the barn formula, and 0 for a colony that perished or ran out of time.
    *   **Labeler:** one hand-built event list for each bucket, including the precedence cases, and a run whose only events among the three are `favour` and `couple`, which is labelled "content".
    *   **Players:** the detective's 2-day cooldown and round-robin pointer, moveRachel on day 5, rush's daily fisher re-pick, and the low-food move and return.

### Verification Plan

*   **Compilation/Build:** `npm run build`.
*   **Unit and property tests:** `npm test`, which runs lint, type-checking and Vitest. It must pass at every stage.
*   **Static analysis:** `npm run lint`, including the core guard rails.
*   **Stage gates:** `npm run check -- --stage N` must pass its design gates, with every warning explained, before stage N+1 starts. `npm run check -- --all` runs at the end of stage 3, and again after any tuning change.
*   **Test coverage:** no percentage target. Each rule has a test where it fires and a test where it doesn't (`tests/core/steps/`).
*   **Manual playtest (stage 4):** it passes when every action below completes without an error.
    *   play CUJs 1–3 with `npm run dev`;
    *   reload the page mid-run and resume;
    *   change a number in `tuning.json`, reload, and confirm the replay-or-discard prompt (the fingerprint no longer matches);
    *   export a run, and replay it with `npm run sim -- replay`.
*   **Early "who, not why" check (stages 1–3):** at the end of each stage, the author reads `npm run sim -- log` (player view only) for 3 seeds, writes down which pairs they think are in conflict and which jobs colonists dislike, then checks against the `--why` output. The result is noted in that stage's commit message.
*   **Criterion (b) playtest:** a tester who hasn't read this document plays CUJ 2 on 3 triangle seeds where the static player's run includes at least one fight. On each, they name the pair they think is in conflict. The test passes if, on at least 2 of the 3 seeds, the pair they name is one of the top 2 pairs by grievance in the "why" view.

*Drafted with EGM*
