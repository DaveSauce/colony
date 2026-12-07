# Colony: Barn-Building Spike

*   **Author:** DaveSauce
*   **Status:** Draft
*   **Date:** 2026-12-07

--------------------------------------------------------------------------------

## Overview

Colony is a colony sim. Its claim is that the resource game and a hidden soap opera are one system:

*   how colonists feel about their work and each other changes how much food and wood they produce;
*   food and work pressure change how colonists feel about each other.

This document designs the **barn-building spike**, the smallest playable build that tests that claim. It runs in a web browser as black-and-white text and menus.

**The spike in one paragraph.** 8 shipwrecked colonists start with 120 food. Their goal is to cut 100 wood and build a barn. They work at four sites (2 fishing, 2 wood) in crews that stay together until the player reorganizes them. Each colonist needs 3 food a day. Storms sometimes stop all fishing. Hunger cuts output, and colonists who go without food long enough are disabled. A run ends when the barn is built or when every colonist is disabled and the colony perishes. Underneath, each colonist has hidden traits, a hidden job preference, and an attraction type. Three pressures (strain, grievance, bond) build and fade, and the traits decide when a pressure turns into an incident: a sulk, a skipped shift, an argument, a fight, a flirt, an affair. The player never controls feelings directly. They can only move people between sites, schedule rest days, and set a general starvation rule. They learn *who* is in conflict from what they can see, never *why*.

The spike has two front ends on one simulation core:

*   **a web UI** for playing;
*   **a headless runner** that plays thousands of seeded runs with scripted players, to check that the design does what it claims.

The design was worked out in an EGM brainstorm, recorded in [concepts_brief.md](concepts_brief.md). The numbers were checked with throwaway Python models (`docs/designs/spike_*.py`). This document turns that brief into a buildable plan.

## The Problem

Colony sims usually treat colonists' moods as a number that scales work speed. The player optimizes it and moves on. The bet behind Colony is that the colony is more interesting to run if the people are the system. In that version:

*   a grudge costs fish;
*   a hungry week starts resentment;
*   the player's only tools are indirect, so they have to watch, guess and experiment.

That bet can fail in several ways the brainstorm found and partly answered:

1.  **The drama might not change anything.** If moods only decorate the economy, the soap opera is a log nobody reads.
2.  **The player might not be able to act on it.** If the player cannot see trouble, or nothing they do changes the outcome, hidden drama is just noise.
3.  **The drama might be the same every time.** If one story always happens, there is nothing to discover.
4.  **The economy might be a cliff or a cakewalk.** Either one random storm kills the colony, or nothing the player does matters.
5.  **The numbers might not survive the move from Python to TypeScript.** The tuning was done in throwaway Python models. A real build that behaves differently would undo it.

The spike exists to show, with a playable build and a measurable test, that each of these is avoided.

**Why now, and why this small.** This is a solo weekend project, built with AI assistance and with no deadline. The full vision is large: generations, industry, religion, a monetized store, native apps. A spike limited to one goal, a barn, keeps the first build finishable and makes the core claim testable before anything else is built on it.

## Goals

**Product goals: the spike plays as designed.**

1.  **One goal, one end.** A run ends when 100 wood has been cut and the barn is built, or when every colonist is disabled and the colony perishes. The run is scored:
    *   −2 points per day taken;
    *   +5 points per day of rations left over (24 food);
    *   +10 points per colonist who ends fed and not Surly.
2.  **The economy baseline from the brief** (Analyses 15 and 21):
    *   **Work:** fishing is 3–7 food per fisher per day; wood is 2 per worker per day.
    *   **Food:** 3 food per colonist per day, and 120 starting food.
    *   **Storms:** a 10% chance per day of a storm lasting 1–2 days, with no fishing while it lasts.
    *   **Hunger:**
        *   half output after 2 short days in a row, back to normal after 2 full days in a row;
        *   disabled after 7 starving days, or after 2 days in a row with no food.
    *   **Rationing:** greedy colonists take a full ration first. Everyone else gets 1 food. Leftovers top people up to full rations under the player's starvation rule.
3.  **Three player levers, and only these:**
    *   which site each colonist works at (2 fishing sites, 2 wood sites, crews persist);
    *   each colonist's weekly rest day;
    *   the starvation rule: feed the workers first, or feed the hungriest first.
4.  **The hidden personality model from the brief** (Analyses 16–20):
    *   Nine traits: Grit, Diligence, Greed, Temper, Forgiveness, Warmth, Jealousy, Infidelity, Morality.
    *   A hidden job preference for each colonist.
    *   Type-match attraction.
    *   Three pressures (strain, grievance, bond) with their breaking-point ladders.
    *   Scars from fights and discovered affairs, which do not fade.
    *   Couples, flirts, affairs, harassment, jealousy and breakups.
5.  **"Who, never why" information:**
    *   **Visible:** where each colonist is today: a work site, or a leisure spot (the beach, the woods, their tent) when resting or skipping work. Nothing labels a skip as a skip. Also visible: each site's productivity debuff; a morning digest of significant events (fights, harassment, discovered affairs, breakups, new couples); each colonist's mood and a line in their own words that can name a job or a person.
    *   **Hidden:** traits, job preferences, attraction and pressure values. No player-facing text names a trait, until the end-of-run reveal.
    *   **End of run:** the score with its breakdown, then a full reveal of every colonist's traits, job preference and attraction type, and a timeline of significant incidents with their causes.
13. **Save and resume.** A run can be saved in the browser and resumed. It can also be exported as a small file that the headless runner can replay.

**Measurable success criteria.** The headless runner checks these, with the triangle scenario where relevant. The triangle: Sally and Hector start as a couple on a fishing site, Rachel joins them, and Hector is attracted to both women.

6.  **(a) Story spread.** Across 400 seeded triangle runs with a player who never reorganizes:
    *   no story bucket holds more than 50% of runs;
    *   at least 3 buckets hold more than 10%;
    *   "content" holds less than 25%.

    The buckets are content, everyday friction, jealousy, affair, harassment, rejected flirt, and other.
7.  **(b) Who, not why.** A playtester can say which colonists are in conflict, and that it is costing output, from the site debuffs, digest and mood lines alone. They cannot name the trait causing it. Checked by playtesting, plus an automated check that no player-facing text during play contains a trait name. The end-of-run reveal is exempt by design.
8.  **(c) The levers matter.** *(Supported by the models; not yet formally accepted by the author.)*
    *   With a random cast, a scripted "detective" player perishes in 5–10% of runs.
    *   A player who never reorganizes perishes clearly more often.
    *   Moving Rachel away early changes the triangle's story mix.
9.  **The TypeScript core reproduces the model results.**
    *   The same seed and the same player moves give the same run every time.
    *   The headless runner's results land inside the target ranges above. If they don't, the gap is explained and either the rule or the target is changed on purpose.

**Engineering goals.**

10. **One simulation core with no UI or platform code in it,** so the later React Native port and the headless runner use the same rules.
11. **Rules and content as data.** Traits, incidents, rates and text live in data files. Adding a trait or an incident does not mean editing engine code.
12. **A developer-only "why" view.** It shows the hidden state and what caused each incident. It is not in the player's build.

## Non-Goals

*   **Anything after the barn.** Farming, technology, industry, academia, mining and hunting.
*   **Individual death, murder, injury and disability systems.** *(The author wants these later. Being "disabled" by hunger is in scope.)*
*   **Generations.** Births, children, aging, and feuds passed down to dependents.
*   **Community items** such as shelter and beds. The data model allows colony-wide modifiers, but the spike only has "tents".
*   **A map.** No random map generation, rendered map, tiles, movement or routing.
*   **Monetization.** No store and no "bucks".
*   **Other hazards.** Weather beyond storms, seasons and disease.
*   **Visual progression.** Graphics resolution and colour progression.
*   **Late-game scale.** Groups standing in for individuals.
*   **Society.** Religion, government, crime and justice, and property.
*   **Food detail.** Nutrition, food preservation, and any inventory beyond one colony-wide food number.
*   **Gender.** Attraction is a type match only.
*   **More social simulation.** Gossip, witnesses, and grudges that build off-shift (apart from shared rest days). Calm, productive workers are the intended reward for good management (author decision).
*   **Character fields from the paper-notes schema that the spike does not use,** such as bladder, religion, fervor and criminal history.
*   **More player levers.** No talking to colonists, punishing them, or overriding a disobedient colonist.
*   **Other platforms.** React Native and native apps. The core is kept portable, but there is no cross-platform tooling in the spike.
*   **Services.** No backend, no network traffic, no LLM at runtime, no telemetry.
*   **Generated content.** No procedurally generated colonists or random casts in the player-facing game. Random casts are used only by the headless runner.
*   **Audio and localization.**

## Open Questions

*   **Digest:** wording, and the tone for affairs and harassment.
*   **Story gaps:**
    *   harassment and rejected flirts are rare (0–5% of triangle runs);
    *   the gentle cast's flirting that never turns into anything has no bucket of its own;
    *   runs end about 30–40 days in, which is short for an affair to be discovered and end in a breakup.
*   **Pacing:** the spike ships with pure emergence. Should a later build add a "director" that nudges incident rates when the colony has been quiet or chaotic for too long?
*   **Advisor:** the spike's digest is always truthful. Should a later advisor sometimes misread events?
*   **Untested numbers:** rationing resentment has no tuned value in the Python models. Its first guess is set in stage 2 and tuned there.

## Critical User Journeys (CUJs)

### CUJ 1: Play a run to the barn

*   **Given**: the player opens the web app. The 8 named colonists are placed on the four sites, with 120 food and no wood.
*   **When**: the player sets rest days and the starvation rule, adjusts crews when food runs low or a site shows a debuff, and advances day by day.
*   **Then**: the run ends when 100 wood is reached (the barn is built) or the colony perishes. The player sees the score, then the full reveal of traits and causes. The player can save and resume at any point along the way.

### CUJ 2: Find the trouble-maker

*   **Given**: a site shows a productivity debuff, and no digest entry explains it.
*   **When**: the player moves one crew member to another site and advances a day or two. They may also open colonists' profiles to read mood lines.
*   **Then**: the debuff either clears or moves with the colonist who was moved. The player can work out who is involved without being told why. No screen names a trait.

### CUJ 3: The triangle plays out

*   **Given**: the triangle scenario. Sally and Hector are a couple on fishing site 1, and Rachel joins them.
*   **When**: the player leaves the crew alone, or moves Rachel, and plays on.
*   **Then**: depending on hidden traits, the story differs between runs: everyone gets along, everyday friction, jealousy, an affair, harassment, or a rejected flirt. Significant events (fights, a discovered affair, a breakup) appear in the digest.

### CUJ 4: Check the design with the headless runner

*   **Given**: the author changes a rate or adds a trait in the data files.
*   **When**: the author runs the headless runner, for example 400 seeds of the triangle with a scripted player.
*   **Then**: the runner reports the story-bucket chart, score, and death rate, and says whether each success criterion passes. The same seed gives the same result each time.

## Technical Plan (Architecture)

### Decisions taken

| # | Decision | Choice |
|---|----------|--------|
| 1 | How a day is computed | **A pure step function.** `step(state, orders, seed) → (newState, events)`. Each day runs as a fixed list of phases. Each phase reads a frozen copy of the state left by the previous phase. |
| 2 | Where rules and content live | **Hybrid.** Traits, text and tuning numbers are JSON files checked with zod. Rule logic is typed TypeScript, registered by ID. |
| 3 | Code layout | **One package with four folders:** `src/core`, `src/content`, `src/runner`, `src/web`. |
| 4 | First front end | **Runner first, web UI last.** The core is built in stages, and each stage must pass the runner's checks. The web UI is built once, as the spike's final stage. |

Stack: TypeScript, Vite, Vitest, tsx (for the runner), zod (schemas), fast-check (property and shuffle-order tests), React (web UI only).

### Data flow

```
 content/*.json ──zod──► Content ──┐
 rules/*.ts ──registerRule──► Rule registry ──┤ load-time check: every ID in both places
                                              ▼
 Scenario + seed ──► initial State ──► step(state, orders, seed) ──► new State + Events
                                         ▲            │
            orders (sites, rest days,    │            ├──► Player view (no hidden fields) ──► web UI
            starvation rule)             │            ├──► Event log ──► developer "why" view
                                         │            └──► Labeler ──► story bucket
            scripted player (runner) ────┘                    │
            or human (web UI)                                 ▼
                                               Runner report: buckets, score, perish rate,
                                               pass/fail per success criterion
```

### The day: phases and what each reads

Every rule belongs to exactly one phase. Within a phase, every rule reads the **same frozen snapshot** (the "morning" of that phase). So no colonist gains an advantage from being processed first, or from having the lowest ID. Phases run in this fixed order:

1.  **Orders.** Apply the player's site assignments, rest days and starvation rule. Roll the weather.
2.  **Attendance.** Decide who works today. A colonist does not work if:
    *   it is their rest day;
    *   they were benched by yesterday's fight;
    *   they are disabled;
    *   strain makes them skip work (a 30% chance once past their threshold) or disobey (they ignore a reassignment).
3.  **Work.** Each site produces fish or wood from the colonists present. Hunger halves output, Surly cuts it to 75%, and the crew's argue and cold-shoulder states cut it further. The site's visible debuff is the gap between what the crew produced and what the same people would produce without social penalties.
4.  **Rationing.** Greedy colonists take a full ration first. Everyone else gets 1 food. Leftovers top colonists up under the player's starvation rule. This is a single step, so food needs no merge rule.
5.  **Hunger.** Update short-day and no-food streaks. Apply half output, recovery, and disabled status.
6.  **Pressures.** Strain, grievance and bond grow and fade from what happened today. This covers hunger, disliked jobs, working without rest, crew friction, cover for absent crew-mates, rationing resentment, good catches, shared rest days, jealousy, and couples kept apart.
7.  **Incidents.** Thresholds are checked against the pressures. They trigger cold shoulders, arguments, fights, favours, flirts, new couples, affairs, affair discovery, breakups, and harassment.
8.  **Wrap-up.** Check for the barn and for a perished colony. Write the digest and each colonist's mood line.

### Deltas, clamping and merges

A rule never changes the state. It returns a list of **deltas**, for example "grievance of Hector toward Rachel +0.6, cause: jealous-of-rival". After every rule in a phase has run:

*   numeric deltas to the same field are **summed**, then **clamped** to the field's range (pressures 0–10, food ≥ 0);
*   **exclusive outcomes** use a merge rule, and only these need one:
    *   *partnership*: if two people would pair with the same colonist on one day, the pair with the higher bond wins;
    *   *benched versus disobedient*: a fight's bench wins over disobedience.

There is **no daily cap on fights**. One colonist can fight several crew-mates in a day if their grievances all cross the line.

A fast-check **shuffle-order test** runs each phase with its rules in random order and checks that the resulting state is identical. This keeps the "frozen morning" promise honest as rules are added.

### Randomness

There are five named random streams, each derived from the run seed: **cast, weather, fish, social, player.** So, for example, a change to the social rules does not move the storms. That matters for comparing tuning runs.

Inside a stream, a random number is computed from its key, not drawn from a shared sequence: `rand(seed, stream, day, ruleId, colonistA, colonistB)`. As a result, adding a rule or reordering rules does not shift any other rule's dice, and the shuffle-order test can pass. The core has no clock and no `Math.random`, and a lint rule forbids both in `src/core`.

### Content and rules (hybrid)

*   `src/content/` holds `traits.json`, `tuning.json`, `jobs.json`, `scenarios.json` and `text.json` (digest lines and mood lines). Each has a zod schema, and loading fails loudly on a bad file.
*   Each rule file in `src/core/rules/` calls `registerRule(id, phase, fn)`. Its tuning block in `tuning.json` is keyed by the same ID.
*   At load time, any rule ID that appears in only one of the two places is an error.
*   The headless runner can override any number in `tuning.json` from the command line, to sweep it.

### What the player sees, and what stays hidden

The UI never reads `State` directly. A single function, `playerView(state)`, returns only what the player may see:

*   food, wood, day, and weather;
*   each site's crew and its debuff;
*   the morning digest;
*   each colonist's mood word and mood line;
*   rest days and the starvation rule.

Traits, job preferences, attraction types and pressure values are not in its return type. An automated test renders every text template and fails if any contains a trait name or a pressure name. This checks success criterion (b) mechanically.

When the run ends, a second function, `revealView(state, log)`, feeds the end screen with:

*   the score breakdown;
*   every colonist's traits, job preference and attraction type;
*   a timeline of significant incidents with their causes, taken from the event log.

It is the only player-facing code allowed to read hidden fields. The trait-name test covers every other template.

**Mood lines (strongest pressure wins).** Each colonist's line comes from their largest pressure that is above its floor (`tuning.json`, `mood-line`):

*   **strain:** names the current job if it is disliked ("I'm sick of fishing"), otherwise tiredness (no rest for more than 6 days) or hunger;
*   **grievance:** names the colonist it is aimed at;
*   **bond:** names the friend or partner.

If no pressure is above its floor, the line is neutral. The chosen line is kept until the top pressure changes (kind or target) or the colonist is part of a significant event. Ties are broken by pressure kind (grievance, then strain, then bond), then by the target's ID, so no randomness is used.

### Saves and reproducibility

A save holds the seed, the scenario, the orders for every day so far, a snapshot of the current state, and two version stamps: a content hash of the JSON files, and a rules version (`RULES_VERSION`, raised by hand whenever rule code changes behaviour).

*   **Versions match:** the snapshot loads directly. A background check then replays the orders and compares the result with the snapshot. A mismatch is logged as a determinism bug.
*   **Versions differ:** the snapshot is discarded and the player chooses *replay under the new rules* or *discard*. A replay rebuilds the run from the seed and orders. The screen warns that the story may change.
*   **Export:** a run (seed, scenario, orders, versions) downloads as a JSON file. `npm run sim -- replay <file>` reproduces it in the runner with the full event log.

The same seed must reproduce the same run within one content and rules version. To keep that true across JavaScript engines (web now, React Native later), the core uses only `+ − × ÷`, `Math.min`, `Math.max`, `Math.floor`, `Math.round`, `Math.abs` and `Math.sqrt`. The results of those are exactly defined in every engine. The lint rule forbids other `Math` functions in `src/core`.

### Event log and the developer "why" view

Every delta and incident is logged with its rule ID, the colonists involved, and the values that crossed a threshold. The developer view (a separate page, kept out of the player's build) and the runner's single-seed log both read from this log. "Why did Hector and Rachel fight on day 14?" is then answered by filtering the log.

### Headless runner

`npm run sim -- <scenario> --seeds 400 --player static` and similar commands. It provides:

*   **Scenarios:** the triangle, and a random cast.
*   **Scripted players:**
    *   *static*: never reorganizes;
    *   *detective*: splits up debuffed crews and rests strained colonists;
    *   *rush*: all wood, no rest.
*   **The labeler**, which sorts each triangle run into one story bucket (content, everyday friction, jealousy, affair, harassment, rejected flirt, other) from its event log.
*   **The report:** the bucket chart, mean score, perish rate, and pass or fail for criteria (a), (c) and goal 9's target ranges.
*   **The single-seed log:** a readable day-by-day account of one run, used for playtesting until the web UI exists.

### Build order

Each stage is finished only when its runner check passes against the Python model's numbers, or when the gap is explained and a rule or target is changed on purpose (goal 9).

| Stage | Adds | Runner check |
|-------|------|--------------|
| 0 | Core loop, economy, rationing, hunger, storms, score | Perish rates for static, detective and rush players match the models at 120 food |
| 1 | Strain, rest, job preference, Surly, skip work, disobey | Strain changes output and perish rate as in `spike_strain.py` |
| 2 | Grievance, bond, friction, fights, scars, favours, site debuff | Fights occur; separating crews clears the debuff (`spike_sites.py`) |
| 3 | Attraction, flirts, couples, affairs, jealousy, harassment, breakups | Triangle bucket spread passes criterion (a) |
| 4 | Web UI: site board, orders, digest, profiles, end screen with reveal, saves, export, developer "why" view | CUJs 1–3 playable; trait-name text test passes; save round-trip test passes |

### Guard rails

*   An eslint import rule stops `src/core` from importing React, the DOM, Node modules, `src/web` or `src/runner`. `npm test` runs lint first, so the rule cannot be skipped by accident.
*   A determinism test runs the same seed and orders twice and compares the event logs.

## Alternatives Considered

### Architecture

#### Alternative A: Mutable state plus an event log

One state object is changed in place, phase by phase, in a fixed order, and every change is also recorded as an event.

*   **Pros:** the simplest to write. It is the closest to the Python models, so porting their numbers is direct.
*   **Cons:** later rules see changes made earlier the same day, so results depend on loop and phase order. Colonists processed first can gain an advantage. Every new rule can interact with every earlier one through order, and those interactions are only found by testing.
*   **Reason for rejection:** Rejected by author. Fairness between colonists, and keeping the code maintainable as rules are added, matter more than the extra code a frozen-state step needs.

#### Alternative B: Event-sourced simulation

The only stored truth is the seed, the cast and the player's command list. Every view is computed by replaying from those.

*   **Pros:** perfect replay. Saves are tiny. The digest, the labeler and the state can never disagree.
*   **Cons:** the most machinery. Long runs need snapshots. Any rule change invalidates old saves and recorded runs.
*   **Reason for rejection:** Rejected by author. The pure step function already gives replay from seed plus orders, and saves are an open question rather than a goal.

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

#### Alternative E: A workspace monorepo

npm workspaces with separate `core`, `content`, `runner` and `web` packages.

*   **Pros:** the boundary is structural, because `core` cannot resolve React. A later React Native app just adds a package.
*   **Cons:** more configuration up front, and cross-package wiring that breaks in confusing ways.
*   **Reason for rejection:** Rejected by author. For a weekend project, setup time costs more than the extra safety. The lint rule enforced by `npm test` covers the boundary.

#### Alternative F: One package with a separate TypeScript project for the core

Like the chosen layout, but `src/core` has its own tsconfig with no DOM or Node types.

*   **Pros:** the compiler rejects `document`, `window` and `fs` inside the core.
*   **Cons:** it still needs the lint rule to stop React imports, and adds tsconfig fiddling.
*   **Reason for rejection:** Rejected by author. The lint rule alone covers both cases. This option can still be added later if browser globals leak into the core.

#### Alternative G: The web UI from the start

*   **Pros:** you play the real thing from the beginning, and UI problems show up early.
*   **Cons:** screens are rebuilt as each core stage adds state, and weekend time goes to layout before the rules have settled.
*   **Reason for rejection:** Rejected by author. The UI is built once, against a core that already passes its checks.

#### Alternative H: A terminal interface first, then the web UI

*   **Pros:** playable within days, and criterion (b) can be playtested early.
*   **Cons:** two front ends to maintain, and the risk that the terminal version quietly becomes the game.
*   **Reason for rejection:** Rejected by author. The runner's single-seed log covers early playtesting, and the web UI is the spike's final stage.

### Game design (from the brainstorm)

#### Alternative I: Hidden pairwise compatibility as the main driver of relationships

*   **Pros:** a simple model, where each pair has a fixed hidden chemistry.
*   **Cons:** it duplicates what traits already do, and it is invisible to every lever the player has.
*   **Reason for rejection:** Rejected by author (2026-12-04). Type-match attraction and everyday friction between crew-mates replace it.

#### Alternative J: Attraction that builds with time together

*   **Pros:** colonists' feelings would grow in response to the crews the player sets.
*   **Cons:** everyone who works together would become attracted.
*   **Reason for rejection:** Rejected by author. Attraction is a fixed type match (types 1–4, about 25%, no genders).

#### Alternative K: A short trait list, or Grit and Diligence merged

*   **Pros:** less tuning.
*   **Cons:** less variety, and no tough-but-lazy characters.
*   **Reason for rejection:** Rejected by author. The trait list is the fun part, so the design makes traits cheap to add instead.

#### Alternative L: Telling the player causes, showing job preferences, or reporting skipped shifts

*   **Pros:** an easier game to read.
*   **Cons:** it removes the "who, not why" discovery the spike is meant to test, and floods the digest.
*   **Reason for rejection:** Rejected by author. Only *who* is shown. Preferences come out through complaints and disobedience, and the digest reports significant events only.

#### Alternative M: Sharing food evenly

*   **Pros:** fair and simple.
*   **Cons:** an evenly fed colony on half output can never recover, because the best half-output catch is 21 food against a need of 24 (Analysis 13).
*   **Reason for rejection:** Rejected after modelling. Character-driven rationing with a minimum of 1 food and the player's starvation rule replaces it.

#### Alternative N: Milder storms (5% per day, half catch)

*   **Pros:** fewer sudden collapses.
*   **Cons:** in the models they removed every decision.
*   **Reason for rejection:** Rejected after modelling. Storms are capped at 2 days instead (Analysis 15).

#### Alternative O: One fishing crew and one wood crew

*   **Pros:** fewer sites to manage.
*   **Cons:** separating colonists did nothing, because everyone in a job worked together.
*   **Reason for rejection:** Replaced by author with four sites and persistent crews (Analysis 19).

#### Alternative P: Extra visible drama for skilled players (off-shift grudges, reputations)

*   **Pros:** more story in well-run colonies.
*   **Cons:** good management stops being rewarded with calm.
*   **Reason for rejection:** Rejected by author. Calm, productive workers are the reward for good management.

#### Alternative Q: Starting food of 96, or 144 and up

*   **Pros:** 96 is harder; 144 is gentler.
*   **Cons:** at 96, well-played colonies die 10–13% of the time. At 144 and above, good play barely beats doing nothing.
*   **Reason for rejection:** Rejected after modelling. 120 was chosen (Analysis 21).

#### Alternative R: A slice with only the three triangle characters

*   **Pros:** the smallest possible cast.
*   **Cons:** there is no one to swap in, and no other dynamics on other sites.
*   **Reason for rejection:** Rejected by author. The spike has 8 colonists.

#### Alternative S: Adopt Ensemble Engine for the social simulation

*   **Pros:** a proven model of social actions (from Prom Week's "Comme il Faut"), with authoring tools.
*   **Cons:** its volition and social-exchange model doesn't match pressures and breaking points, so the tuned numbers wouldn't carry over. It isn't built around seeded random streams or a frozen morning state, and its maintenance status is unverified.
*   **Reason for rejection:** Rejected by author for the spike. The social simulation is hand-built, and Ensemble Engine is reviewed again after the barn spike (see Future Improvements).

## Non-Functional Requirements

*   **Performance:**
    *   one simulated day should take under 1 ms;
    *   a 400-seed runner sweep (about 40 days each) should finish in under 10 seconds on a laptop, in one thread;
    *   no worker threads are needed in the spike.
*   **Determinism:** see "Saves and reproducibility". Determinism is a correctness requirement, enforced by tests and lint rules.
*   **Security and privacy:** none. The game makes no network calls and has no accounts. Saves stay in the player's own browser.
*   **Rollout:** none. It is a local web build and a command-line tool. Saves from older versions are refused or replayed, never migrated.

## Additional Resources

*   [concepts_brief.md](concepts_brief.md), the brainstorm brief, especially Analyses 10–21.
*   The Python models in this folder: [spike_econ_sketch.py](spike_econ_sketch.py), [spike_econ_score.py](spike_econ_score.py), [spike_econ_recovery.py](spike_econ_recovery.py), [spike_econ_rationing.py](spike_econ_rationing.py), [spike_strain.py](spike_strain.py), [spike_grievance.py](spike_grievance.py), [spike_sites.py](spike_sites.py), [spike_stage3.py](spike_stage3.py), [spike_tune.py](spike_tune.py). Port from `spike_stage3.py`, which holds the latest constants. Note that its default `start=96` is older than the tuned 120.
*   [../brainstorm-input.md](../brainstorm-input.md) and [../paper-notes.md](../paper-notes.md), the original vision notes.
*   Prior work: RimWorld (mood and social fights), Crusader Kings II and III (traits and opinion decay), Prom Week / Comme il Faut / Ensemble Engine, Talk of the Town.

## Future Improvements

*   **Review Ensemble Engine and Comme il Faut** after the barn spike, once it's clear which social actions the full game needs.
*   **A pacing director** that nudges incident rates after long quiet or chaotic stretches.
*   **An untruthful advisor**, whose digest sometimes misreads events.
*   **Random casts in the player's game,** so the end-of-run reveal doesn't spoil the next run.
*   **A "flirtation" story bucket**, and longer runs so affairs have time to be discovered.
*   **Save migration** instead of replay-or-discard.
*   **Parallel sweeps** (worker threads, Latin-hypercube sampling) once sweeps get slow.
*   **A React Native front end** sharing `src/core`.

## Detailed Implementation Plan

Paths are relative to the repository root. Everything is created new, apart from this design folder, which is left unchanged. Rule IDs in **bold** are the keys shared between `registerRule` and `tuning.json`. Every number comes from `spike_stage3.py` and Analyses 15–21 unless marked *new guess*.

### Target Files to Create/Modify

#### Project setup

##### 1. `package.json` (Create)

*   **Type / Scope:** build configuration.
*   **Proposed Changes:**
    *   Dependencies: `react`, `react-dom`, `zod`.
    *   Dev dependencies: `typescript`, `vite`, `@vitejs/plugin-react`, `vitest`, `fast-check`, `tsx`, `eslint`, `typescript-eslint`, `@types/react`, `@types/react-dom`, `@types/node`.
    *   Scripts:
        *   `dev` runs `vite`;
        *   `build` runs `tsc -b && vite build`;
        *   `lint` runs `eslint .`;
        *   `typecheck` runs `tsc -b --noEmit`;
        *   `test` runs `npm run lint && npm run typecheck && vitest run`, so lint can't be skipped;
        *   `sim` runs `tsx src/runner/cli.ts`;
        *   `check` runs `tsx src/runner/cli.ts check --all`.
    *   `"type": "module"`.

##### 2. `tsconfig.json` (Create)

*   **Type / Scope:** TypeScript configuration.
*   **Proposed Changes:** strict mode, `noUncheckedIndexedAccess`, `resolveJsonModule`, target ES2022, `jsx: react-jsx`, and includes `src` and `tests`.

##### 3. `vite.config.ts` (Create)

*   **Type / Scope:** build and test configuration.
*   **Proposed Changes:**
    *   the React plugin;
    *   the Vitest `test` block (Node environment; `tests/**/*.test.ts`);
    *   a `define` for `__DEV_TOOLS__`, true in dev and false in production builds, so the "why" view is removed from the player's build.

##### 4. `eslint.config.js` (Create)

*   **Type / Scope:** lint configuration, and the guard rails.
*   **Proposed Changes:** for `src/core/**`:
    *   `no-restricted-imports` blocks `react*`, `node:*`, `fs`, `path`, and anything under `src/web` or `src/runner`;
    *   `no-restricted-globals` blocks `window`, `document`, `localStorage`, `process` and `Date`;
    *   `no-restricted-properties` blocks `Math.random` and every `Math` function except `min`, `max`, `floor`, `round`, `abs` and `sqrt`.

    For `src/runner/**`, it blocks `react*` and `src/web`. For `src/web/**`, it blocks `node:*` and `src/runner`.

##### 5. `index.html` (Create)

*   **Type / Scope:** web entry.
*   **Proposed Changes:** the root `<div id="app">` and a module script pointing to `src/web/main.tsx`.

##### 6. `.gitignore` (Create)

*   **Type / Scope:** repository hygiene.
*   **Proposed Changes:** ignores `node_modules/`, `dist/` and `runs/` (the runner's output).

##### 7. `README.md` (Create)

*   **Type / Scope:** documentation.
*   **Proposed Changes:** what Colony is (one paragraph, linking to this design), and how to `npm install`, `npm run dev`, `npm test`, `npm run sim` and `npm run check`. It also states the core's rules: no UI or platform code, and no clock or `Math.random`.

##### 8. `docs/content-guide.md` (Create)

*   **Type / Scope:** documentation.
*   **Proposed Changes:** how to add a trait (a row in `traits.json`), how to add a rule (a file in `src/core/rules`, a `registerRule` call, and a `tuning.json` block with the same ID), which phase to choose, how to return deltas, how to sweep a number with the runner, and how to read the "why" view. This serves engineering goal 11.

#### Simulation core (`src/core`)

##### 9. `src/core/types.ts` (Create)

*   **Type / Scope:** TypeScript types only.
*   **Proposed Changes:**
    *   `State`:
        *   `day`, `food`, `wood`;
        *   `weather { stormDaysLeft }`;
        *   `starvationRule: "workers-first" | "hungriest-first"`;
        *   `colonists: Colonist[]` (sorted by ID);
        *   `pairs: Record<PairKey, Pair>`;
        *   `couples: [Id, Id][]`;
        *   `affairs: { a, b, since, discovered }[]`;
        *   `today: DayScratch`, which is cleared each day (who attended, output per site, rations, events that happened);
        *   `ended: null | "barn" | "perished"`.
    *   `Colonist`:
        *   `id`, `name`;
        *   `traits: Record<TraitId, number>`;
        *   `prefers: JobId`, `type: 1..4`, `likesType: 1..4`;
        *   `site: SiteId`, `restDay: 0..6`;
        *   `strain`, `daysSinceRest`;
        *   `hunger { shortStreak, fullStreak, noFoodStreak, starvingDays, status: "normal" | "half" | "disabled" }`;
        *   `benchedOn: number | null`;
        *   `mood { kind, target }`.
    *   `Pair`, one-way for each ordered pair: `grievance`, `bond` (kept equal in both directions by its rules), `scar`, `flirts`, `rejections`.
    *   `Orders`: `{ sites?: Record<Id, SiteId>, restDays?: Record<Id, 0..6>, starvationRule? }`.
    *   `Delta`, a union:
        *   `add` (a path, an amount);
        *   `set` (a path, a value);
        *   `claim` (an exclusive group, a key, a priority, a value).

        Each delta carries `rule` and `cause` (a record of the values used).
    *   `Event`: `{ day, type, actors, rule, cause, significant }`.
    *   `Phase`: `"orders" | "attendance" | "work" | "rationing" | "hunger" | "pressures" | "incidents" | "wrapup"`.

##### 10. `src/core/rng.ts` (Create)

*   **Type / Scope:** deterministic randomness.
*   **Proposed Changes:**
    *   `rand(seed, stream, day, ruleId, a = -1, b = -1) → number in [0, 1)`.
    *   The keys are combined with FNV-1a over the stream and rule ID strings, then mixed with the integers through the murmur3 32-bit finalizer. The result is divided by 2³².
    *   `randInt(lo, hi, …keys)` and `stochasticRound(x, …keys)`, which ports `sr()`.
    *   Streams: `cast`, `weather`, `fish`, `social`, `player`.

##### 11. `src/core/content.ts` (Create)

*   **Type / Scope:** content loading.
*   **Proposed Changes:**
    *   A zod schema for each JSON file.
    *   `loadContent(raw) → Content`, which throws a readable error naming the file and field.
    *   `contentVersion(raw)`: an FNV-1a hash of the files' canonical JSON.
    *   `withOverrides(content, { "rule.key": value })`, used by the runner's sweeps.

##### 12. `src/core/registry.ts` (Create)

*   **Type / Scope:** the rule registry.
*   **Proposed Changes:**
    *   `registerRule(id, phase, fn)`, where `fn(morning: Morning, self: Colonist, tune) → Delta[]`.
    *   `registerColonyRule(id, phase, fn)` for rules that aren't per colonist (weather, rationing, wrap-up).
    *   `rulesFor(phase)` returns the rules in registration order. The order doesn't matter, and the shuffle test checks that.
    *   `checkRegistry(content)` throws if a rule ID has no tuning block, or a tuning block has no rule. A rule with no tunable numbers uses an empty block `{}`.
    *   `RULES_VERSION`, a constant.

##### 13. `src/core/morning.ts` (Create)

*   **Type / Scope:** a read-only view of the frozen state.
*   **Proposed Changes:**
    *   `Morning`, a wrapper around a frozen `State` (deep-frozen in tests).
    *   Helpers: `trait`, `partnerOf`, `sameSite`, `crewOf`, `attracted(a, b)` (true when `a.likesType === b.type`), `mutual`, `bond`, `grievance`, `scar`, `happened(type, a, b)` (today's events from earlier phases), `isSurly`, `isWorking`, `rand(…)`, which binds the seed, day and rule ID.
    *   Thresholds as functions:
        *   `surlyAt` = 4 + 2·grit;
        *   `skipAt` = 6 + 2·dil;
        *   `disobeyAt` = 8 + 2·dil;
        *   the grievance ladder: 4, 6, 8, each minus 2·temper, minus 1.5 more if Surly;
        *   `favourAt` = 6 − 2·warmth.

##### 14. `src/core/merge.ts` (Create)

*   **Type / Scope:** applying deltas.
*   **Proposed Changes:** `applyDeltas(state, deltas, ranges) → State`.
    *   `add` deltas to the same path are summed, then clamped by the `ranges` table (pressures 0–10, food and wood ≥ 0).
    *   Two different `set` values for one path throw an error, which is a design bug.
    *   `claim` groups are resolved by the highest priority, with ties broken by the lower pair key.
        *   `partner`: priority is the mutual bond.
        *   `whereabouts`: benched (priority 2) beats disobey (priority 1).

##### 15. `src/core/step.ts` (Create)

*   **Type / Scope:** the day loop.
*   **Proposed Changes:** `step(state, orders, content, seed) → { state, events }`.
    *   For each phase in order:
        1.  freeze the state;
        2.  run every rule in the phase, for every colonist, sorted by ID;
        3.  collect the deltas and events;
        4.  apply the deltas with `applyDeltas`, and append the events to `today`.
    *   At the end, it clears `today` into the returned events and increments `day`.
    *   Once `ended` is set, it returns the state unchanged.

##### 16. `src/core/init.ts` (Create)

*   **Type / Scope:** run setup.
*   **Proposed Changes:** `createRun(scenario, content, seed) → State`. It places the cast from the scenario (named cast, or a supplied random cast), sets their sites and rest days, sets food to 120, and puts the scenario's starting couples and bonds in place.

##### 17. `src/core/score.ts` (Create)

*   **Type / Scope:** scoring.
*   **Proposed Changes:** `score(state) → { total, days, leftoverDays, fedCalm, parts }`. The score is −2 per day, +5 per full 24 food left, and +10 per colonist who ends fed and not Surly. It is 0 if the colony perished.

##### 18. `src/core/playerView.ts` (Create)

*   **Type / Scope:** the player projection.
*   **Proposed Changes:** `playerView(state, content) → PlayerView`. It contains:
    *   `day`, `food`, `wood`, `storm`;
    *   `sites[]`, each with its crew names and `debuffPct`;
    *   `digest[]` (rendered text);
    *   `colonists[]`, each with `name`, `site`, `restDay`, `moodWord`, `moodLine`, and `whereabouts`: a site ID, a leisure spot ID (`beach`, `woods`, `tent`), or `"disabled"`. Resting and skipping colonists both show a leisure spot, and the view has no field that says which;
    *   `starvationRule`.

    The type has no field that could carry traits or pressures.

##### 19. `src/core/revealView.ts` (Create)

*   **Type / Scope:** the end-of-run projection.
*   **Proposed Changes:** `revealView(state, events, content)`. Only valid when `ended` is set, otherwise it throws. It returns the score parts, each colonist's traits (using `traits.json` labels), job preference and attraction type, and a timeline of significant events with their `cause`, rendered from `text.json` reveal templates.

##### 20. `src/core/moodLine.ts` (Create)

*   **Type / Scope:** mood selection.
*   **Proposed Changes:** `pickMood(morning, self, tune) → { kind, target, word }`, following the "strongest pressure wins" rule in the Technical Plan.
    *   Floors (*new guess*): strain 3, grievance 2, bond 4.
    *   Mood words: Content, Tired, Hungry, Surly, Sore (grievance), Fond (bond), Heartbroken (a breakup in the last 7 days).

    It is registered as the wrap-up rule **mood-line**.

##### 21. `src/core/digest.ts` (Create)

*   **Type / Scope:** the morning digest.
*   **Proposed Changes:**
    *   `digest(events, content) → string[]` renders significant events only: fight, harassment, affair discovered, breakup, new couple, storm start, colonist disabled, colonist recovered, barn built.
    *   It picks between template variants with `rand(seed, "social", day, "digest", eventIndex)`.
    *   There are at most 6 lines a day, chosen by a fixed priority order.

##### 22. `src/core/replay.ts` (Create)

*   **Type / Scope:** replay.
*   **Proposed Changes:** `replay({ seed, scenario, orders: Orders[] }, content) → { state, events[] }`. It calls `createRun`, then `step` once per day. The runner and saves both use it.

##### 23. `src/core/save.ts` (Create)

*   **Type / Scope:** the save format (storage itself is in `src/web`).
*   **Proposed Changes:**
    *   `SaveFile` zod schema: `{ format: 1, contentVersion, rulesVersion, seed, scenario, orders[], snapshot }`.
    *   `makeSave(...)`.
    *   `openSave(file, content) → { kind: "exact", state } | { kind: "stale" }`.
    *   `verifySave(file, content) → boolean`, which replays and compares deeply.
    *   `exportRun(file)`, which drops the snapshot.

##### 24. `src/core/rules/index.ts` (Create)

*   **Type / Scope:** rule registration.
*   **Proposed Changes:** imports every rule file, so the registry is complete. `checkRegistry` runs after it.

##### 25. `src/core/rules/orders.ts` (Create)

*   **Type / Scope:** the orders phase.
*   **Proposed Changes:**
    *   **apply-orders** sets sites, rest days and the starvation rule from `Orders`.
    *   **storm**: with no storm running, a 10% chance (weather stream) starts a storm lasting 1–2 days. While a storm runs, it counts down.

##### 26. `src/core/rules/attendance.ts` (Create)

*   **Type / Scope:** the attendance phase.
*   **Proposed Changes:**
    *   **rest-day**: it is the colonist's rest day.
    *   **benched**: the colonist fought yesterday (a `whereabouts` claim with priority 2).
    *   **disabled-absent**.
    *   **skip-work**: strain ≥ `skipAt`, then a 30% chance.
    *   **leisure-spot**: a resting or skipping colonist goes to a leisure spot, chosen with `rand(seed, "social", day, "leisure-spot", id)` from `places.json`. Only the spot is shown to the player.
    *   **disobey**: strain ≥ `disobeyAt`. The colonist works their preferred job at the first site of that job (claim priority 1), and their output counts.

##### 27. `src/core/rules/work.ts` (Create)

*   **Type / Scope:** the work phase.
*   **Proposed Changes:**
    *   **fish-catch**: 3–7 per fisher present (fish stream), 0 during a storm.
    *   **wood-cut**: 2 per worker present.
    *   Output modifiers:
        *   **hunger-output**: ×0.5 when status is half;
        *   **surly-output**: ×0.75;
        *   **social-output**: a cold shoulder, an argument or a fight in the crew that morning cuts the site's output (values from `spike_sites.py`).
    *   **site-debuff** records each site's `debuffPct` as (output without social penalties − actual output) ÷ output without social penalties.

##### 28. `src/core/rules/rationing.ts` (Create)

*   **Type / Scope:** the rationing phase.
*   **Proposed Changes:** **ration** is a single colony rule.
    1.  Colonists with Greed > 0.7 who are not disabled take 3 each, in order of Greed (highest first, ties by ID).
    2.  Everyone else gets 1.
    3.  The remainder tops people up to 3, following the starvation rule: workers first, then by ID; or hungriest first, by `shortStreak` then ID.

    It records each ration in `today`.

##### 29. `src/core/rules/hunger.ts` (Create)

*   **Type / Scope:** the hunger phase.
*   **Proposed Changes:** **hunger-state** updates the streaks:
    *   a colonist goes to half output after 2 short days in a row;
    *   they return to normal after 2 full days in a row;
    *   they are disabled after 7 starving days, or after 2 days in a row with no food;
    *   a disabled colonist returns at half output after 2 full days.

##### 30. `src/core/rules/strain.ts` (Create)

*   **Type / Scope:** the pressures phase.
*   **Proposed Changes:**
    *   **strain-hunger**: +2 × (1.5 − grit) on a short day.
    *   **strain-no-rest**: +1.5 × (1.5 − grit) after 6 days without rest.
    *   **strain-disliked-job**: +1.0 × (1.5 − dil).
    *   **strain-fade**: −0.5 on a fed day, −2 on a rest day.
    *   **couple-apart**: +0.3 when partners work at different sites.

##### 31. `src/core/rules/grievance.ts` (Create)

*   **Type / Scope:** the pressures phase.
*   **Proposed Changes:** each gain is scaled by (0.5 + temper) × (1 − bond/20).
    *   **grievance-hungry**: +0.3 × (1 + greed) toward fed crew-mates on a short day.
    *   **grievance-cover**: +1.0 toward a crew-mate who skipped work.
    *   **friction**: a 25% chance per crew pair per day of +1.0 (social stream).
    *   **surly-crewmate**: +0.3 toward a Surly crew-mate.
    *   **rationing-resentment** (*new guess*):
        *   +0.5 toward each greedy colonist who took a full ration while this colonist got less than 3;
        *   under workers-first, +0.25 toward each fully fed worker while this colonist got less than 3.
    *   **grievance-fade**: −(0.05 + 0.15 × forgive) a day, never below `scar`.

##### 32. `src/core/rules/bond.ts` (Create)

*   **Type / Scope:** the pressures phase.
*   **Proposed Changes:**
    *   **bond-crew**: +0.15 × (0.5 + warmth) per crew-mate a day.
    *   **bond-good-catch**: +0.2 for each crew pair on a site whose output is at or above its normal level.
    *   **bond-shared-rest**: +0.3 for colonists who rest on the same day.

##### 33. `src/core/rules/jealousy.ts` (Create)

*   **Type / Scope:** the pressures phase.
*   **Proposed Changes:** **jealous-of-rival**, as in the Decision 2 example. When the partner shares a site with someone they are attracted to, and the two have bond ≥ 4 or flirted today, grievance toward that rival rises by 0.4 × jealousy × (0.5 + temper).

##### 34. `src/core/rules/incidents.ts` (Create)

*   **Type / Scope:** the incidents phase.
*   **Proposed Changes:** for each ordered pair, from morning grievance:
    *   **cold-shoulder** at ≥ 4;
    *   **argue** at ≥ 6;
    *   **fight** at ≥ 8, which benches both colonists tomorrow, sets the scar to 3 in both directions, and is significant.

    Each threshold drops by 2·temper, and by 1.5 more if the colonist is Surly. There is no daily cap: every pair that crosses fights. Then:
    *   **favour**: at bond ≥ `favourAt`, a crew-mate who skipped is covered, the cover grievance is cancelled, and bond rises by 1.0.

##### 35. `src/core/rules/attraction.ts` (Create)

*   **Type / Scope:** the incidents phase.
*   **Proposed Changes:**
    *   **flirt**: when attracted, sharing a site and bond ≥ 4, there is a 20% chance a day. It is multiplied by infidelity if the flirter is partnered, and by (1 − morality) if the target is.
    *   **flirt-response**: if the attraction is mutual, bond rises. If not, `rejections` rises.
    *   **harassment**: a second rejection with morality < 0.3. It adds grievance and is significant.
    *   **couple-form**: mutual attraction, bond ≥ 6, both unpartnered. It is a `partner` claim.
    *   **affair**: a partnered colonist and their mutual flirt partner reach bond ≥ 6.
    *   **affair-discovery**: 5% a day, or 20% if the partner shares a site with the affair. It sets a scar and is significant.
    *   **breakup**: after a discovery, a check against the wronged partner's forgiveness. It is significant.

##### 36. `src/core/rules/wrapup.ts` (Create)

*   **Type / Scope:** the wrap-up phase.
*   **Proposed Changes:**
    *   **barn**: wood ≥ 100 ends the run with `"barn"`.
    *   **perish**: every colonist disabled ends it with `"perished"`.
    *   **eat** subtracts the rationed food.
    *   **mood-line** (see file 20).

#### Content (`src/content`)

##### 37. `src/content/traits.json` (Create)

*   **Type / Scope:** data.
*   **Proposed Changes:** nine rows (Grit, Diligence, Greed, Temper, Forgiveness, Warmth, Jealousy, Infidelity, Morality), each with `id`, `label`, `range [0, 1]` and `hint`. The hints are used only by the reveal.

##### 38. `src/content/tuning.json` (Create)

*   **Type / Scope:** data.
*   **Proposed Changes:**
    *   One block per rule ID in files 25–36, holding the constants listed there.
    *   Global blocks: `economy` (need 3, start food 120, barn 100) and `mood-line` (floors).
    *   `ranges`, the clamp table.

##### 39. `src/content/jobs.json`, `src/content/sites.json` and `src/content/places.json` (Create)

*   **Type / Scope:** data.
*   **Proposed Changes:**
    *   Jobs: `fish`, `wood`.
    *   Sites: `fish1`, `fish2`, `wood1`, `wood2`, each with a display name and its job.
    *   Places: `beach`, `woods`, `tent`, the leisure spots, each with a display name.

##### 40. `src/content/cast.json` (Create)

*   **Type / Scope:** data.
*   **Proposed Changes:** 8 named colonists, including Sally, Hector and Rachel, each with traits, preferred job, `type`, `likesType` and a profile quote. The values are copied from the "named" cast in `spike_stage3.py`, so the runner's triangle results match.

##### 41. `src/content/scenarios.json` (Create)

*   **Type / Scope:** data.
*   **Proposed Changes:**
    *   `default`: the named cast spread over four sites, with no couples.
    *   `triangle`: Sally and Hector are a couple on `fish1`, Rachel joins them, Hector is attracted to both, and Rachel's attraction to him is set by the scenario.

##### 42. `src/content/text.json` (Create)

*   **Type / Scope:** data.
*   **Proposed Changes:** digest templates (2–4 variants per event type), mood-line templates for each kind (strain-job, strain-tired, strain-hungry, grievance, bond, neutral), and reveal templates. Placeholders are `{name}`, `{target}` and `{job}`. No template may contain a trait or pressure name except the reveal templates.

##### 43. `src/content/index.ts` (Create)

*   **Type / Scope:** a loader.
*   **Proposed Changes:** imports the JSON files and returns `loadContent(...)`. It runs in both the web build and the runner.

#### Headless runner (`src/runner`)

##### 44. `src/runner/cli.ts` (Create)

*   **Type / Scope:** a command-line tool (Node, using `node:util` `parseArgs`).
*   **Proposed Changes:** these commands:
    *   `sweep <scenario> --seeds N --player P [--set rule.key=value …] [--cast named|random] [--out runs/x.jsonl]`;
    *   `log <scenario> --seed S --player P [--why]`;
    *   `replay <file> [--why]`;
    *   `check [--stage 0..3 | --all]`.

    The exit code is non-zero if a check fails.

##### 45. `src/runner/players.ts` (Create)

*   **Type / Scope:** scripted players.
*   **Proposed Changes:** each is `(view: PlayerView, day) → Orders`, so scripted players see only what a human sees.
    *   `static`: never reorganizes.
    *   `detective`: ports the Python detective. It splits a crew whose site debuff stays high for 2 days, rests colonists whose mood is Tired or Surly, and moves people to fishing when food drops below 2 days of rations.
    *   `rush`: all wood, no rest.
    *   `moveRachel(day)`, for criterion (c).

##### 46. `src/runner/castgen.ts` (Create)

*   **Type / Scope:** random casts (runner only).
*   **Proposed Changes:** `randomCast(seed)` draws traits uniformly in [0, 1], plus a preferred job, `type` and `likesType`, all from the `cast` stream.

##### 47. `src/runner/labeler.ts` (Create)

*   **Type / Scope:** story labels.
*   **Proposed Changes:** `label(events) → Bucket` ports `label()` from `spike_stage3.py`. The buckets are content, everyday friction, jealousy, affair, harassment, rejected flirt, and other.

##### 48. `src/runner/report.ts` (Create)

*   **Type / Scope:** output.
*   **Proposed Changes:** prints a bucket histogram as a text bar chart, the mean and spread of the score, and the perish rate, plus pass or fail against `targets.json`. It also prints the readable day-by-day log for `log` and `replay`: digest lines, plus causes when `--why` is set.

##### 49. `src/runner/targets.json` (Create)

*   **Type / Scope:** data.
*   **Proposed Changes:** the target range for each stage.
    *   **Stage 0** (400 seeds, random cast, start 120): detective perish 5–10%, static 10–20%, rush ≥ 60%.
    *   **Stages 1 and 2:** before stage 1 starts, rerun `spike_strain.py` and `spike_sites.py` at 400 seeds and record their perish rates and fight rates here, with a ±5 percentage-point tolerance.
    *   **Stage 3:** criterion (a) on the triangle with the static player. Criterion (c) is detective perish 5–10%, static clearly higher, and a changed bucket mix when Rachel is moved by day 5.

#### Web UI (`src/web`)

##### 50. `src/web/main.tsx` and `src/web/App.tsx` (Create)

*   **Type / Scope:** the React entry and layout.
*   **Proposed Changes:**
    *   `App` holds `{ state, events, orders[] }` and calls `step` on "Next day".
    *   Its layout: the digest at the top, the site board in the middle, the orders panel at the side.
    *   It shows the end screen once `ended` is set.
    *   It reads only `playerView` and `revealView`, never `State` directly. A lint rule forbids importing `types.ts`'s `State` into components.

##### 51. `src/web/SiteBoard.tsx` (Create)

*   **Type / Scope:** a component.
*   **Proposed Changes:**
    *   four site columns showing crew names, the job, and `debuffPct` when it is above 0;
    *   colonists moved between sites with a select control;
    *   a fifth "Around camp" column listing colonists at leisure spots ("Hector: the beach"), with no rest-or-skip label;
    *   disabled colonists greyed out.

##### 52. `src/web/OrdersPanel.tsx` (Create)

*   **Type / Scope:** a component.
*   **Proposed Changes:** a rest-day picker for each colonist, the starvation-rule toggle, food, wood, storm status, and the "Next day" button.

##### 53. `src/web/Digest.tsx` and `src/web/ColonistProfile.tsx` (Create)

*   **Type / Scope:** components.
*   **Proposed Changes:**
    *   `Digest` shows today's digest lines.
    *   `ColonistProfile` is the click-through, showing the name, profile quote, mood word, mood line and status.

##### 54. `src/web/EndScreen.tsx` (Create)

*   **Type / Scope:** a component.
*   **Proposed Changes:**
    *   the outcome, and the score breakdown;
    *   the reveal, as a table of colonists × traits with job preference and attraction type;
    *   the incident timeline with causes;
    *   "New run" and "Export run" buttons.

##### 55. `src/web/SaveMenu.tsx` and `src/web/storage.ts` (Create)

*   **Type / Scope:** a component and storage.
*   **Proposed Changes:**
    *   `storage.ts` reads and writes one autosave and three named slots in `localStorage`, wrapped in try/catch, and downloads and uploads run files.
    *   `SaveMenu` is the save, load and export UI:
        *   when `openSave` returns `"stale"`, it offers "Replay under new rules" or "Discard";
        *   after an exact load, it runs `verifySave` in the background, which logs to the console and shows a small warning if the check fails.

##### 56. `src/web/dev/WhyView.tsx` (Create)

*   **Type / Scope:** the developer tool. It is only included when `__DEV_TOOLS__` is true, through a dynamic import.
*   **Proposed Changes:**
    *   a hidden-state table: traits, pressures, pairs;
    *   the event log, which can be filtered by colonist, rule and day, with each delta's `cause`.

##### 57. `src/web/styles.css` (Create)

*   **Type / Scope:** styling.
*   **Proposed Changes:** black-and-white monospace text, without colour, and a layout that works at phone width.

#### Tests (`tests`)

##### 58. `tests/core/rng.test.ts` (Create)

*   **Type / Scope:** unit tests.
*   **Proposed Changes:** the same keys give the same value; different streams are independent; values are in [0, 1); and a quick check that the value distribution is roughly uniform.

##### 59. `tests/core/merge.test.ts` (Create)

*   **Type / Scope:** unit tests.
*   **Proposed Changes:** deltas are summed and clamped; conflicting `set` deltas throw; a `partner` claim goes to the higher bond; a bench beats disobedience.

##### 60. `tests/core/shuffle-order.test.ts` (Create)

*   **Type / Scope:** a property test (fast-check).
*   **Proposed Changes:** for random seeds and days, it runs each phase with its rules and colonists in a random order and checks the state is identical to the normal order.

##### 61. `tests/core/determinism.test.ts` (Create)

*   **Type / Scope:** a property test.
*   **Proposed Changes:** the same seed and orders give identical event logs across two runs; changing only the social rules leaves the weather events unchanged.

##### 62. `tests/core/registry.test.ts` and `tests/core/content.test.ts` (Create)

*   **Type / Scope:** unit tests.
*   **Proposed Changes:**
    *   every rule ID matches a tuning block, and the reverse;
    *   a broken JSON fixture gives a readable error;
    *   `withOverrides` changes only the named key.

##### 63. `tests/core/economy.test.ts`, `strain.test.ts`, `grievance.test.ts`, `attraction.test.ts` (Create)

*   **Type / Scope:** rule unit tests with hand-built states.
*   **Proposed Changes:**
    *   **economy:** rationing order under both rules, hunger transitions, storm length cap, barn end, perish end.
    *   **strain:** the thresholds for Surly, skip and disobey.
    *   **grievance:** the fight ladder, scars stopping fade, one colonist fighting two people on the same day, favours.
    *   **attraction:** flirt odds, couple claims, affair discovery, breakup.

##### 64. `tests/core/views.test.ts` (Create)

*   **Type / Scope:** unit tests.
*   **Proposed Changes:**
    *   no key in `playerView` is a trait or pressure name, and nothing in it tells a skip apart from a rest;
    *   every non-reveal template in `text.json`, rendered with every colonist, contains no trait or pressure name;
    *   `revealView` throws before the run ends;
    *   the mood line picks the strongest pressure and stays put until it changes.

##### 65. `tests/core/save.test.ts` (Create)

*   **Type / Scope:** unit tests.
*   **Proposed Changes:**
    *   a save round-trips to the exact state;
    *   a changed content version returns `stale`;
    *   replaying an export gives the same state as the snapshot;
    *   `verifySave` catches a tampered snapshot.

##### 66. `tests/runner/labeler.test.ts` (Create)

*   **Type / Scope:** unit tests.
*   **Proposed Changes:** one hand-built event log per bucket gives the expected label.

#### Unchanged

##### 67. `docs/designs/spike_*.py` and `docs/designs/concepts_brief.md` (No change)

*   **Type / Scope:** reference.
*   **Proposed Changes:** none. They are kept as the source of the numbers being ported, and are referenced by `targets.json`.

### Verification Plan

*   **Compilation/Build:** `npm run build`.
*   **Unit and property tests:** `npm test`, which runs lint, type-checking and Vitest. It must pass at every stage.
*   **Static analysis:** `npm run lint`, including the core guard rails.
*   **Design checks:** `npm run check -- --stage N` must pass before stage N+1 starts. `npm run check -- --all` runs at the end of stage 3 and again after any tuning change.
*   **Test coverage:** no percentage target. Each rule file has at least one unit test that triggers it, and one that shows it staying quiet.
*   **Manual playtest (stage 4):**
    *   play CUJs 1–3 in `npm run dev`;
    *   save mid-run, reload the page and resume;
    *   change a number in `tuning.json` and confirm the save offers a replay;
    *   export a run and replay it with `npm run sim -- replay`.
    *   Then a playtester tries CUJ 2 cold and reports who they think is in conflict. That answer is checked against the "why" view.

*Drafted with EGM*
