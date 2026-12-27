# All-day movement

* **Author:** DaveSauce
* **Status:** Stage 1 of 5 built (2026-12-27): the meeting record, with every new weight at 0.
* **Brief:** [movement_concepts_brief.md](movement_concepts_brief.md) holds the reasoning, the reviewers' findings and the author's decisions. This doc is the working record of what is built.
* **Changes:** [barn_spike.md](barn_spike.md). The decisions this reverses are listed under "Superseded decisions" below.

## Summary

Until now colonists only affected each other at their work site, or at a shared leisure spot on a rest day. This feature has them meet throughout the day: at breakfast, at work, at dinner and at night. Meals cut both ways, since they are where the player sees a colonist struggling, but most contact stays at work. Later stages add several shelters, colonists who eat alone or sleep out as a signal to the player, and romance that depends on time together. It is groundwork for the finished game's map, where the colonists will be seen moving about.

## The day's meeting points

Each day the attendance step records who was together in each setting (`today.meetings`). Each entry is a group of two or more colonists, sorted by id. Groups rather than pairs keep the record small, and let a later stage scale contact by group size.

| Setting | Who is there | Groups today |
|---|---|---|
| **breakfast** | everyone who is not collapsed. Benched, resting, skipping and refusing colonists still eat with the colony. | one group |
| **work** (and lunch) | the colonists whose whereabouts is a site. A colonist working on their own (disobeying) meets nobody. | one per site; a site with one person present forms none |
| **dinner** | as breakfast | one group |
| **night** | everyone who is not collapsed, at the one fire or the one shelter | one group |
| **rest** | colonists at a shared leisure spot (beach or woods) on a day off. The tent is private. | one per shared spot with two or more people |

Collapsed means the `disabled` level. Eating alone and sleeping out (stage 4) and several shelters (stage 3) will split the meal and night groups.

The record is built from the day's settled whereabouts. It uses no random draws, so it cannot shift any other rule's rolls, and it gives the same groups whatever order the colonists are processed in.

## Which rules apply where

One row per rule that two colonists can trigger by being together. A number is the rule's weight in that setting: 1 is today's behaviour, and "—" means the rule does not apply there. In stage 1 every new cell is 0, so nothing changes. Each new weight gets its own rule ID when it first becomes non-zero, so a meal roll never reuses the work roll for the same pair and day.

| Rule (step) | work | breakfast | dinner | night | rest |
|---|---|---|---|---|---|
| `friction` (pressures) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `surly-crewmate` (pressures) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `grievance-cover` (pressures) | 1 | — | — | — | — |
| `bond-crew` (pressures) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `bond-good-catch` (pressures) | 1 | — | — | — | — |
| `bond-shared-rest` (pressures) | — | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | 1 |
| `bond-fade` (pressures) | applies when a pair had no contact today; it will count every setting with a non-zero bond weight | | | | |
| `argue`, `fight` (clashes) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `flirt` and its outcomes (flirting) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | 1 |
| `affair-discovery` (affairs) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `couple-apart` (jealousy) | 1 | — | — | 0 (stage 1) | — |
| `jealous-of-rival` (jealousy) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `strain-grudge` (strain) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `teamwork` (work) | 1 | — | — | — | — |
| `cold-shoulder` (work) | 1 | — | — | — | — |
| `refuse` (attendance) | 1 | — | — | — | — |
| `leisure-spot` avoidance (attendance) | — | — | — | — | 1 |

`grievance-hungry` (a fed colonist resented by a hungry one) needs no meeting, so it is not in the table.

The weights first enter `tuning.json` in stage 2, where meals first read them. Adding them earlier would break the registry check that every tuning block has a rule that reads it.

## How much contact each setting gives

`RunSummary.meetings` counts pair-meetings per setting over a run: a group of n counts n × (n − 1) / 2 each day. `npm run sim -- sweep` prints the average per run and work's share.

Stage 1 sweep, 400 seeds, static player:

| Scenario | work | breakfast | dinner | night | rest | work share |
|---|---|---|---|---|---|---|
| standard | 164 | 1,182 | 1,182 | 1,182 | 41 | 4% |
| triangle | 181 | 1,332 | 1,332 | 1,332 | 48 | 4% |

**What this means for stage 2.** Whole-colony meals put every pair together twice a day, so by raw counts work is only 4% of contact. To keep at least 70% of grudge and friendship gains coming from work (brief, decision 1), a meal pair-meeting must weigh well under a hundredth of a work pair-meeting, or meal contact must be scaled down by group size. Stage 2 sets this from a sweep against the 70% check. The count is only of meetings; the share of actual gains is tallied in stage 2, when meals first have an effect.

## Build stages

Each stage is built and checked on its own, so a failing gate can be traced to one change.

1. **The meeting record, with every new weight at 0.** Check: event fingerprints identical to the code before it, on 400 standard and 2,000 triangle seeds (static player). **Done 2026-12-27: 0 differences in 2,400 runs; all design gates pass with unchanged output.**
2. **Meals.** Breakfast and dinner weights in tuning, a tally of grudge and friendship gains by setting, and the runaway guard from the brief. Check: the camp gates still pass, and at least 70% of gains come from work.
3. **Several shelters:** assignment, crowding above 4, rain by shelter, and a shelter policy for every scripted player. Check: the camp gates, renamed "The rack improves results", "The first shelter improves results" and "A second shelter improves results".
4. **Eating alone and sleeping out, the signals, and the signal-reader player.** Triggers tested at grudge levels of about 3 and about 5, plus a strain trigger, with hysteresis. Check: static < signal reader < detective ≤ oracle, with the margins in the brief.
5. **Couples and affairs at night,** on the triangle scenario. Check: the new triangle checks, plus `s3-criterion-a` and `s3-rachel-drama`.

## Superseded decisions

These barn-spike decisions are reversed by this work. They are marked in place in [barn_spike.md](barn_spike.md), not deleted.

| Barn-spike decision | Reversed by | Why |
|---|---|---|
| Non-Goal: no "grudges that build off-shift (apart from shared rest days)" | brief, decision 1 | Meals and shared nights let grudges and friendships form, so the player can see a colonist struggling. Work still carries most of the weight. |
| Alternative Q: extra visible drama for skilled players, rejected | brief, decisions 1 and 4 | Calm is still the reward for good management, but trouble now shows itself (eating alone, sleeping out) for a player to read. |
| Goal 3: "three player levers, and only these" | brief, decision 8 | Shelter assignment becomes a fourth lever in stage 3. The camp work had already added building. |
