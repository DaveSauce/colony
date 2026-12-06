# Colony: Barn-Building Spike

*   **Author:** DaveSauce
*   **Status:** Draft
*   **Date:** 2026-12-05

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
    *   **Visible:** each site's productivity debuff; a morning digest of significant events (fights, harassment, discovered affairs, breakups, new couples); each colonist's mood and a line in their own words that can name a job or a person.
    *   **Hidden:** traits, job preferences, attraction and pressure values. No player-facing text names a trait.

**Measurable success criteria.** The headless runner checks these, with the triangle scenario where relevant. The triangle: Sally and Hector start as a couple on a fishing site, Rachel joins them, and Hector is attracted to both women.

6.  **(a) Story spread.** Across 400 seeded triangle runs with a player who never reorganizes:
    *   no story bucket holds more than 50% of runs;
    *   at least 3 buckets hold more than 10%;
    *   "content" holds less than 25%.

    The buckets are content, everyday friction, jealousy, affair, harassment, rejected flirt, and other.
7.  **(b) Who, not why.** A playtester can say which colonists are in conflict, and that it is costing output, from the site debuffs, digest and mood lines alone. They cannot name the trait causing it. Checked by playtesting, plus an automated check that no player-facing text contains a trait name.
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

*   **Save and resume:** is it in the spike? If it is, the save format needs a version number from day one.
*   **Build or reuse the social simulation:** hand-build it, or adopt a library such as Ensemble Engine?
*   **End screen:** is the score shown? Does the end of a run reveal traits and causes?
*   **Mood lines:** what rules decide which job or person a mood line names, and when it changes?
*   **Digest:** wording, and the tone for affairs and harassment.
*   **Story gaps:**
    *   harassment and rejected flirts are rare (0–5% of triangle runs);
    *   the gentle cast's flirting that never turns into anything has no bucket of its own;
    *   runs end about 30–40 days in, which is short for an affair to be discovered and end in a breakup.
*   **Reproducibility scope:** the same seed must give the same run within one version of the rules. Should it also survive changes to content? Should it hold across JavaScript engines (web now, React Native later)?
*   **Pacing:** pure emergence, or a "director" that nudges incident rates when the colony has been quiet or chaotic for too long?
*   **Advisor:** is the digest always truthful? Reviewers suggest it should be for the spike.

## Critical User Journeys (CUJs)

### CUJ 1: Play a run to the barn

*   **Given**: the player opens the web app. The 8 named colonists are placed on the four sites, with 120 food and no wood.
*   **When**: the player sets rest days and the starvation rule, adjusts crews when food runs low or a site shows a debuff, and advances day by day.
*   **Then**: the run ends when 100 wood is reached (the barn is built) or the colony perishes. The player sees the score.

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
| 4 | Web UI: site board, digest, profiles, end screen | CUJs 1–3 playable; trait-name text test passes |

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

*Drafted with EGM*
