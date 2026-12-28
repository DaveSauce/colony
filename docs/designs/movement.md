# All-day movement

* **Author:** DaveSauce
* **Status:** Stages 1 and 2 of 5 built: the meeting record (2026-12-27) and meals (2026-12-28).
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

One row per rule that two colonists can trigger by being together. A number is the rule's intensity in that setting (see "The contact model"): 1 is today's behaviour, and "—" means the rule does not apply there. Cells marked "(stage 2)" are the `meal-contact` intensities in tuning; the hours and group size come from the schedule (see "The contact model"). Each meal rolls its own friction draw (`friction-breakfast`, `friction-dinner`), so a meal roll never reuses the work roll for the same pair and day. Other cells marked 0 are not yet switched on.

| Rule (step) | work | breakfast | dinner | night | rest |
|---|---|---|---|---|---|
| `friction` (pressures) | 1 | 1 (stage 2) | 1 (stage 2) | 0 | — |
| `surly-crewmate` (pressures) | 1 | 1 (stage 2) | 1 (stage 2) | 0 | — |
| `grievance-cover` (pressures) | 1 | — | — | — | — |
| `bond-crew` (pressures), friendship from company | 1 | 1 (stage 2) | 1 (stage 2) | 0 | — |
| `bond-good-catch` (pressures) | 1 | — | — | — | — |
| `bond-shared-rest` (pressures) | — | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | 1 |
| `bond-fade` (pressures) | applies when a pair didn't work or rest together today. Meals don't stop it: meal friendship is added after the fade and its floor, so meals slow a fade without stopping it | | | | |
| `argue`, `fight` (clashes) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `flirt` and its outcomes (flirting) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | 1 |
| `affair-discovery` (affairs) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `couple-apart` (jealousy) | 1 | — | — | 0 (stage 1) | — |
| `jealous-of-rival` (jealousy) | 1 | 0 (stage 1) | 0 (stage 1) | 0 (stage 1) | — |
| `strain-grudge` (strain) | 1 | 1 (stage 2) | 1 (stage 2) | 0 | — |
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

**What this means for stage 2.** Whole-colony meals put every pair together twice a day, so by raw counts work is only 4% of contact. Counting meetings is the wrong measure; the contact model below replaces it.

## The contact model (author decision, 2026-12-27)

Contact between two colonists is measured in time, not meetings:

> **contact = hours × intensity ÷ (group size − 1)**

- **Hours:** how long the setting lasts. A day schedule in tuning, set once. The finished game's map needs this clock anyway.
- **÷ (group size − 1):** attention is split. At a table of 8 you can't spend the whole hour with each of the other 7. On a crew of 3 you spend the whole shift with your two crew-mates.
- **Intensity:** per rule and setting. This is where tuning happens, and the numbers stay readable (for example friction 1.0 per hour at work, 0.5 at meals).

**Why time matters most for grudges** (author): a colonist who has to spend their waking hours beside someone they dislike will be unhappy. Someone they dislike just as much but only see at meals is easily tolerated. So every grudge effect scales with time together, not only new friction: the Surly-companion penalty and grudge strain as well. A short meal with an enemy costs little; a shift beside them costs a lot.

**Starting schedule** (guesses, to be tuned):

| Setting | Hours | Notes |
|---|---|---|
| work | 9 | includes lunch at the site |
| breakfast | 0.5 | |
| dinner | 1 | |
| night | 2 | the awake evening only; sleep doesn't count |
| rest | 6 | a day off at a shared spot |

**Measured work share** (400 standard seeds, static player, schedule above, every intensity 1):

| How contact is counted | Meals only | Meals + night |
|---|---|---|
| meetings | 4% | 4% |
| hours together | 42% | 25% |
| hours ÷ (group size − 1) | 67% | 53% |

Average group sizes: work 2.5, rest 2.3, breakfast, dinner and night 7.6. Time and group size together bring work close to the 70% check before any tuning. Intensity closes the rest, because work is more stressful than a meal. Stage 2 sets the intensities by a sweep against that check; night stays at 0 until stage 3.

## Stage 2 results: meals (2026-12-28)

Breakfast and dinner now count for friction, the Surly-companion penalty, friendship and grudge strain, at intensity 1. With every meal intensity at 0, all 2,400 fingerprint runs match stage 1 exactly, so work is unchanged.

**Sweep** (`npx tsx experiments/meals.ts`): all four intensities scaled together. Each cell is the gate's value, and * marks a fail.

| Gate | 0 | 0.5 | **1** | 2 | 4 | 8 |
|---|---|---|---|---|---|---|
| camp-idle-fails (barn %, ≤ 30) | 5.0 | 4.8 | 4.8 | 4.5 | 3.8 | 3.0 |
| camp-skill (≥ 30) | 62.0 | 62.0 | 61.8 | 60.0 | 59.0 | 54.5 |
| camp-fair-player (detective, 50–80) | 67.0 | 66.8 | 66.5 | 64.5 | 62.8 | 57.5 |
| camp-insight (oracle − detective, ≥ 8) | 11.5 | 11.5 | 12.0 | 14.8 | 14.8 | 18.8 |
| camp-rack-pays (≥ 15) | 60.8 | 61.5 | 61.3 | 58.8 | 57.0 | 52.0 |
| camp-shelter-pays (≥ 5) | 14.0 | 13.3 | 12.5 | 10.8 | 13.5 | 14.3 |
| s3-criterion-a (largest bucket, ≤ 50) | 44.0 | 44.0 | 45.3 | 45.7 | 47.4 | 49.5 |
| s3-rachel-drama (≥ 20) | 34.9 | 34.8 | 33.7 | 34.3 | 33.6 | 32.4 |
| move-meal-work-share (≥ 70) | 100.0 | 92.4 | 85.9 | 75.1 | 59.9* | 42.3* |
| move-meal-runaway (≤ 5.86) | 0.9 | 0.8 | 0.9 | 1.1 | 1.3 | 2.1 |

- **Default: 1.** Every gate passes there. The first failure is at 4, on the work-share gate. So meals could be about twice as tense per hour as now before they stop being the minor source.
- **The work-share gate binds first.** Grudges don't run away even at 8 (2.1% of pairs at refusal heat, against 0.9% with meals off). The triangle's largest story bucket creeps toward its limit of 50 as meals get stronger.
- **The oracle's lead grows with meal intensity** (11.5 → 18.8 points). Meal grudges are hidden, so a player who reads hidden state gains. Stage 4's signals (eating alone) are meant to give the fair player a way to see them.
- **At intensity 1,** for the detective on 400 standard seeds: grudge gains are work 67%, breakfast 4%, dinner 7% and other (hunger, covering) 21%. Friendship gains are work 85%, breakfast 3%, dinner 5% and rest 7%.

**What the gates measure:**
- `move-meal-work-share` counts pressures-step grudge gains only: friction, the Surly penalty, and the crew and meal terms. Grudge from flirting, jealousy and affairs isn't counted, and neither is "other".
- `move-meal-runaway` measures after day 30, on the runs that got there (355 of 400 at intensity 1). Its baseline with meals off is 0.86%. The +5-point margin is loose against so small a base, and can be tightened once later stages show what a real runaway looks like.

Old saves made before this stage replay under "The rules have changed".

## Build stages

Each stage is built and checked on its own, so a failing gate can be traced to one change.

1. **The meeting record, with every new weight at 0.** Check: event fingerprints identical to the code before it, on 400 standard and 2,000 triangle seeds (static player). **Done 2026-12-27: 0 differences in 2,400 runs; all design gates pass with unchanged output.**
2. **Meals.** **Done 2026-12-28; see "Stage 2 results".** The contact model: the day schedule and per-rule intensities in tuning, with breakfast and dinner switched on. A tally of grudge and friendship gains by setting, and the runaway guard from the brief. Check: the camp gates still pass, and at least 70% of gains come from work.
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
