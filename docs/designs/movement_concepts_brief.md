# All-day movement

* **Author:** DaveSauce
* **Date:** 2026-12-14
* **Status:** Brainstorm finalized by the author on 2026-12-20, after one Goldfish round. Seven reviewers ran in parallel: design, codebase details, zoom-out, comprehension, implementation readiness, structural and inventive catalyst. All decisions from that round are taken; see "Key Decisions".

## Overview

This is a change to the barn spike (`docs/designs/barn_spike.md`). The 8 colonists, the 200-wood barn goal and the design gates all stay. Today colonists only affect each other at their job site, or at a leisure spot on a rest day. This feature has them meet at four points a day:

| When | Who is there | Who decides |
|---|---|---|
| Breakfast | the whole colony, minus anyone who eats alone | the colonists |
| Work and lunch | the crew at the job site, as today | the player (crews) |
| Dinner | the whole colony, minus anyone who eats alone | the colonists |
| Night | shelter-mates, or the people around the fire, minus anyone who sleeps out | the player (shelter assignment); the colonist may still sleep out |

The goal is to find out how moving through the day changes the colonists' behaviour. It is groundwork for the finished game, which will show the colonists moving about on a map.

- **Shelters:** they cost 50 wood each. The player builds them and assigns colonists to them. More than 4 in one shelter counts as crowded: they stay dry but are less happy. Until a shelter exists, everyone sleeps around one fire and gets wet when it rains.
- **Avoidance:** a colonist with a grudge or high strain may eat alone or sleep out. This is the player's signal. It gives some relief but does not remove the cause, so a colonist the player ignores keeps doing badly.
- **Romance:** couples in different shelters grow sad, and may break up if they spend too little time together. Two colonists having an affair may both sleep out on the same night, which is a clue.
- **Meals:** the player does not assign meals for now. Cook fires come later.

**Evidence from a probe this week:**

| Evening contact counted as (share of a work shift) | Detective barn rate | Oracle barn rate | What happened |
|---|---|---|---|
| 0 (today) | 67% | 79% | — |
| 0.25 | 55% | 78% | — |
| 0.5 | 22% | 57% | grudges grew faster than they faded, for every one of the 28 pairs |
| 1.0 | 1% | 12% | — |

The probe added whole-colony evening contact using the same friction and bond rules as work. In the standard scenario romance barely happens: about 0.1 couples per run and no affairs. Runs end at the barn, around day 50, and the author accepts that romance may take longer than that.

## Analysis

### 1. Every extra meeting adds grudges, and this concept adds up to three a day (raised by all seven reviewers)

- **The problem with the plan as written:**
  - In the early game every pair meets three times a day: breakfast, dinner, and the night fire before any shelter exists.
  - The probe tested only one extra meeting. At a quarter of a work shift it already put the detective at 55%, close to the 50% floor of the camp-fair-player gate.
  - Grudges fade by a fixed amount each day (0.05 + 0.15 × forgiveness). Every new meeting adds more chances to gain a grudge, while the fade stays the same.
  - The player has no control over meals, so grudges gained there are noise the detective cannot respond to.
- **It reverses two recorded decisions.** The spike's Non-Goals rule out "grudges that build off-shift (apart from shared rest days)", and Alternative Q was rejected on the grounds that "calm, productive workers are the intended reward for good management". This concept overturns both without saying so.
- **Three proposed fixes:**
  - **A. Forced contact creates grudges; chosen contact does not** (inventive catalyst, zoom-out, design).
    - The useful split is who chose the meeting, not how much it counts. Work and shelter nights are arranged by the player, so new friction can arise there. Meals are chosen by the colonists, so they only build friendship and show existing grudges through who avoids whom.
    - Leisure spots already work this way: shared rest builds bond with no friction, and `chooseSpots` keeps people with grudges apart.
    - Every grudge then has a cause the player can fix, there is no weight to tune per meal, and the off-shift non-goal stays true for meals.
  - **B. A fixed daily contact budget** (design, synthesizer).
    - All non-work meetings together add at most one work-shift's worth of friction per pair per day. A simpler version: one friction roll per pair per day, at the most intense meeting they shared.
  - **C. Contact that thins out in large groups** (inventive catalyst, synthesizer).
    - Each pair's share of contact shrinks as the group grows, for example 1 ÷ (group size − 1), or meals are served at tables of about 4.
    - This also suits the finished game, where a larger colony would otherwise have many more pairs at every meal (190 pairs at 20 colonists).
- **Whatever the choice:**
  - Record a dated author decision that reverses the off-shift-grudge Non-Goal, or keep it.
  - Add a gate that catches a runaway, for example the share of pairs at refusal level by day 30. The probe shows a cliff between a quarter and a half of a work shift.

### 2. Which rules apply at which meeting is not decided (comprehension, structural, codebase, readiness)

- **Today every social rule asks one question,** `sameSite(a, b)`: were these two at the same work site today? That covers:
  - friction;
  - the Surly crew-mate penalty;
  - bond from working together;
  - arguments and fights;
  - flirting;
  - affair discovery;
  - jealousy;
  - couple-apart;
  - grudge strain;
  - teamwork;
  - the cold shoulder.
- **The design needs a table with one row per rule and one column per setting:** work, meal, shelter night, sleeping out, leisure spot. Each cell is either a weight or "does not apply". Questions the table must answer:
  - Can a fight happen at dinner?
  - Can an affair be discovered at breakfast?
  - Does grudge strain count at every meal?
- **Proposal (structural, inventive catalyst, codebase):**
  - Leave `sameSite` meaning "worked together". That way no existing rule quietly starts counting meals.
  - Add a list of the day's meetings, built once early in the day. Each entry is a pair, a setting and a weight.
  - Each rule reads that list through its row of the table. The future map would produce the same data.
- **Random draws:** today they are keyed by day, rule and pair. If meal friction reused the work rule's ID, the pair would get the same roll at work and at dinner. Each setting needs its own rule ID, or a separate draw index.

### 3. "Relief that slows the damage without undoing it" needs a rule

- **Proposed principle** (structural, inventive catalyst): relief is only the contact that didn't happen. A colonist who eats alone misses that meal's contact, both the good and the bad. Nothing else changes. There is no separate relief number to keep in step. The cause, friction at work or in a shared shelter, keeps running until the player moves someone.
- **When does a colonist withdraw?** The threshold and order need deciding.
  - Proposed: reuse the existing leisure-spot avoidance rule (`chooseSpots`, a grudge of 3 or more in either direction), with strain as a second trigger.
  - The signal must come before work suffers, so the order would be: avoid (3), then cold shoulder (heat 5), then argument (6), then refusal (7).
- **The signal may flicker.** Avoiding lowers the grudge, so the colonist comes back and the grudge rises again. Either use a band (start withdrawing at X, stop only below X − d), or rely on scars, which already keep a floor under grudges.
- **Rain could spiral.** A strained colonist sleeps out in the rain, gains more strain, and sleeps out again. Decide whether that is intended. If not, colonists could stay in on rainy nights, crowded or not.
- **Who is being avoided?** Eating alone avoids the whole table, not one person, so the signal tells the player that someone resents someone, but not whom.

### 4. Several shelters need a new data model, and change what the wood buys (all reviewers)

- **Today the shelter is a single yes-or-no flag.** It is one of two structure types, and it keeps all 8 colonists dry. Several shelters with assignments need:
  - an identity and occupants for each shelter;
  - a new order to assign people, which stays in force until changed, like crews;
  - a default for anyone not assigned (back to the fire?);
  - crowding as its own rule with a number;
  - rain counted for each colonist, not for the whole colony;
  - a new save format, since the save schema is strict.
- **Wood and gates:**
  - Two uncrowded shelters cost 100 wood: half the barn. With the rack that is 310 wood per run.
  - The two camp gates (today's IDs `camp-rack-pays` and `camp-shelter-pays`) assume one shelter covers everyone, so they need restating or retiring by author decision. Decision 8 under "Key Decisions" restates them.
  - Reviewers suggested making later shelters cheaper, for example lean-tos at about 25 wood, so splitting people at night costs about as much as moving a crew.
- **Players:** every scripted player (idle, static, detective, oracle, signal reader) needs a shelter policy. The oracle has to use hidden feelings for its policy, or it stops being the upper bound and the order detective ≤ oracle can flip.
- **A recorded decision is changed:** Goal 3 of the spike says the player has three levers "and only these". Shelter assignment is a fourth, and should be recorded as an author decision.

### 5. Couples and affairs

- **Reuse what exists first** (structural):
  - friendship fades without contact;
  - the couple-apart strain applies per setting (work, night);
  - breakups use the existing rules.
  Add a "time together" counter only if the triangle runs show those pieces can't produce a breakup when a couple is kept apart.
- **A drift-apart breakup** would be a new kind of breakup. It needs its own rule ID, its own reveal line, and a check of the triangle story buckets (gates s3-criterion-a and s3-rachel-drama).
- **The affair clue** (both sleeping out on the same night) should raise the chance the affair is discovered. Then the clue the player sees is also a real risk to the pair. The digest must not say "affair".
- **These rules can only be judged on the triangle scenario.** It needs a way to give Sally and Hector a shelter, because the static player assigns none. The zoom-out reviewer suggests leaving couples and affairs to a second step, after avoidance itself has been shown to work.

### 6. Measuring success

- **Signal reader:** this new scripted player needs a written policy. For example: "when X ate alone or slept out twice in 3 days, move X away from the crew-mate or shelter-mate with the most shared signals". It keeps the same low-food move and build plan as the other players.
- **The detective:** decide whether it also reads the new signals. A fair player would.
- **Gates need numbers.** "Slightly below" isn't testable, and with 400 seeds the noise is about ±2.5 points. Proposed gate rows, using paired seeds:
  - signal reader − static ≥ 10 points;
  - detective − signal reader between 0 and 10 points;
  - oracle − detective ≥ 8 points (the existing camp-insight gate).
- **The signal ranking may follow from the levers** (inventive catalyst):
  - Sleeping out points at the shelter-mates. They are known and the player can move them, so that signal can be acted on.
  - Eating alone only says that someone is resented, and meals have no lever, so it's a hint, not an action.
  - Both sleeping out for an affair looks like a grudge.
  - So a player reading only the signals should naturally fall between static and the detective.
- **"Visibly avoid" as a number:** among pairs with a grudge of 3 or more, the share of meals and nights they spend together should drop by at least X points with avoidance on compared to off.
- **"Richer digest and reveal"** is best judged in the author's playtest, not as a gate.
- **A cheaper alternative** (zoom-out): instead of building a new player, measure the detective with the signals on against the detective with them off, the way existing gates switch off builds or move Rachel.

### 7. Seeing what happened (codebase, design)

- **Grudge and friendship changes are summed into one write per pair per day.** They produce no events, so `--why` cannot show whether breakfast or the night pushed a grudge past refusal.
  - Give each setting its own rule ID and write.
  - Add a per-run tally of grudge and friendship gained by setting. That tally is the instrument for the weight sweep.
- **New events are needed** for eating alone, sleeping out, crowded nights and nights apart for couples. Each records whom the colonist avoided in its cause record. These events let the log, the reveal and the runner count them.
- **The digest shows at most 6 lines, by priority.** Eight colonists withdrawing daily would flood it, or be cut on busy days and starve the signal reader. Options:
  - show meal and night locations in the day report the way leisure spots are shown now, which is location only;
  - put only streaks in the digest ("has slept out three nights running").
- **The single-seed log needs a meals line and a night line,** showing who was in each shelter, who was crowded and who slept out.
- **Rain needs splitting:**
  - The wet-nights count and the Surly "rain" cause become per colonist, split into "no shelter" and "slept out".
  - The colony-wide count becomes "rainy nights".

### 8. The day's order and fairness

- **Steps:** decide where meals and nights sit among the 14 daily steps. The likely shape is that the attendance step becomes "whereabouts" and settles every slot for the day at once, from the frozen start-of-day state.
- **Night contact:** say whether tonight's contact counts today or tomorrow.
- **Choices:** they must not react to other colonists' same-day choices. Use the keyed random order that `chooseSpots` already uses, and extend the order-shuffle fairness test.
- **Edge cases:** say what disabled, benched and resting colonists do at meals and at night.

### Contradictions and how the reviewers propose to resolve them

| Contradiction | Proposed resolution |
|---|---|
| More meetings mean more drama, but each one costs the player control (the probe) | Author decision: meals cut both ways but weigh far less than work, held by a check that work supplies at least 70% of social change; eating alone is the release valve |
| Meals bring everyone together, which also seats enemies at one table | Seat by the existing avoid-grudges, seek-friends rule; eating alone means every seat was closed |
| Avoidance should help the avoider, yet ignoring it should hurt | Relief is only the missed contact; the cause keeps running at work or in the shelter |
| Signals must be visible yet not tell the player why | Signals give who and where, never why; the reason stays hidden until the reveal |
| Shelters must be worth their wood, yet the barn needs it | The first shelter costs 50; later ones are cheap lean-tos, or crowding is the only cost |
| Romance needs time, yet runs end around day 50 | Judge couples and affairs on the triangle scenario only |

### Ideal final result

Colonists move through slots of limited size:
- the player assigns the forced slots: crews and shelters;
- colonists choose the free slots: their seat at a meal, and whether to sleep out, using the existing avoid-grudges, seek-friends rule.

All social rules read from one list of who met whom. Most friction comes from contact the player arranged, so most grudges have a cause the player can fix. Meals add a smaller share of both friction and friendship, and show grudges through who avoids whom, with no separate relief rule. Where colonists eat and sleep is the readout: it shows the player who to separate, but not why, until the reveal. The existing gates hold after re-measuring, not after a fresh grievance retune.

## Goals vs. Non-Goals

**In-scope goals:**
- Colonists meet at breakfast, work (with lunch), dinner and night, and those meetings change friendships, grudges and strain.
- More than one shelter, assignment by the player, crowding above 4, and everyone at the fire before the first shelter.
- Colonists with a grudge or high strain eat alone or sleep out. The player can see it, and it gives partial relief.
- Couples kept apart at night grow sad and may break up, and lovers having an affair may both sleep out. Both are tested on the triangle scenario.
- A signal-reader player, or a with-and-without-signals comparison for the detective, with numeric gates.
- The existing design gates still pass after retuning, with re-worded gates for the shelter.

**Out-of-scope non-goals:**
- Player-assigned meals, dinner tables and cook fires (dinner tables are a likely later lever, working like shelters).
- A visual map or positions.
- Play past the barn.
- Making romance dominate the standard scenario (it should become possible before the barn, held by a measured couples-per-run check).

## Alternatives Weighed

- **Count other meetings as a fixed share of a work shift (0.25, 0.5, 1.0).**
  - Probed this week: 1.0 dropped the detective from 67% to 1%. At 0.5 or more, grudges outran fade for all 28 pairs. At 0.25 the detective fell to 55%.
  - Raised by every reviewer as not viable without a budget or a split by setting.
- **Smallest version (zoom-out):** one shelter only, a night meeting and a dinner meeting that build friendship only, and avoidance through the existing leisure-spot rule. No multiple shelters, assignment, crowding or romance rules.
  - Not yet decided. It conflicts with the author's stated wish for multiple shelters.
- **Meals build friendship only, with friction only from contact the player arranges** (inventive catalyst, zoom-out, design).
  - Rejected by the author: meals must cut both ways so the player can see a colonist struggling. The balance comes from weighting work more heavily instead.
- **Avoidance as a signal only, with no relief** (synthesizer). Simplest to tune. Not yet decided.
- **A separate avoidance rule for meals and nights.** Reviewers recommend extending `chooseSpots` instead.
- **Widening `sameSite` to cover meals and nights.** Reviewers advise against it: it would silently change clashes, flirting, affair discovery, jealousy, teamwork and cold-shoulder rules.

## Key Decisions & Staging for Next Steps

**Decided by the author (2026-12-14):**

1. **Meals cut both ways.** Friction and friendship can both arise at breakfast and dinner, because meals are where the player sees a colonist struggling.
   - **Reverses a recorded decision.** This reverses the spike's Non-Goal "grudges that build off-shift (apart from shared rest days)" and Alternative Q. Mark both as superseded in the design doc.
   - **Most interaction stays at work.** Colonists spend more hours working than eating, and work is more stressful, so it counts for more. Each meal's weight is tuned to keep that true; it is not fixed up front.
   - **Proposed check:** at least 70% of grudge and friendship gains, summed over the standard runs, come from work. This needs the per-setting tally from section 7.
   - **Still applies:** the runaway guard from section 1 and the separate rule IDs from section 2.
2. **Shelter cost is a tuning result.** The 50-wood price is a first guess, and finding the right cost is part of this work. Sweep the cost of the first shelter and of later ones, judged by the restated shelter gates.
3. **Dinner tables come later.** Like shelters, they would let the player control who eats together. They are out of scope for this pass.
4. **Avoidance only for a serious problem** (2026-12-19). Colonists should not eat alone or sleep out over a minor grudge.
   - **Threshold:** the grudge trigger is tested at two levels on the grudge scale. One is about 3, the existing rest-day avoidance level, early, before work suffers. The other is about 5, the cold-shoulder level, so the signal comes with a work penalty already in place. The sweep shows which gives a clearer signal without flooding the digest.
   - **Strain:** colonists close to their Surly line also withdraw, even with no grudge.
   - **No flicker:** once a colonist withdraws, they keep doing so until the grudge or strain is clearly below the trigger.
   - **Least-stress choice.** A colonist who passes the trigger picks whichever option is less stressful. For the night, that is staying in (stress from each resented shelter-mate present, plus crowding) or sleeping out (rain strain if it is raining, little or nothing if it is dry). For meals, it is the table (stress from each resented person present) or eating alone (the friendship and company they miss).
   - **Rain:** on a dry night one serious grudge is enough to sleep out. On a wet night the rain usually wins unless the colonist resents several shelter-mates, or one very badly. The rule produces that without a special case. Calibrate it so that one ordinary serious grudge does not outweigh rain.
5. **Romance is part of this pass** (2026-12-19). It is built as the last stage, after avoidance is shown to work, so a failing gate can be traced to one change.
   - **Reuse first:** a couple's time together comes from the meeting list. Friendship fades when they don't meet, and the existing couple-apart strain applies per setting (work, and now night). A separate time-together counter is added only if the triangle runs show these pieces can't produce a breakup.
   - **Drift-apart breakups** get their own rule ID, cause record and reveal line, and the triangle story buckets are re-checked (gates s3-criterion-a and s3-rachel-drama).
   - **The affair clue:** both lovers sleeping out on the same night raises the chance the affair is discovered. The digest never says "affair".
   - **Tested on the triangle scenario.** Its scripted player needs a shelter policy so Sally and Hector can be kept together or split on purpose. Suggested check: the breakup rate when they are split is at least X points higher than when they share a shelter, over 2,000 triangle seeds.
6. **Flirting happens everywhere** (2026-12-20): at work, on rest-day spots, at meals and in a shared shelter.
   - **Weighted like friction.** Flirting at a meal counts for less than flirting during a shift, so the share of romance that starts at work stays the larger part. Flirting rules get their own row in the rule-by-setting table and their own rule IDs.
   - **Side effects:** more flirting also means more rejections, harassment, jealousy and affairs. Whole-colony meals put every attracted pair together twice a day. The runaway guard and the 70% work-share check should count these events as well as friction.
   - **New romance check:** couples now have a real chance to form before the barn in standard runs. Add a measured check on couples per run (target to be set from the first sweep), so romance neither stays absent nor takes over.
7. **A new signal-reader player** (2026-12-20). It sees only who ate alone and who slept out, and acts on nothing else.
   - **Proposed policy:** when a colonist ate alone or slept out on 2 of the last 3 days, move them away from the crew-mate or shelter-mate they shared the most signals with. It keeps the same low-food move and build plan as the other players, so the comparison is fair.
   - **Proposed gates** (paired seeds, 400 standard runs):
     - signal reader − static ≥ 10 points;
     - detective − signal reader between 0 and 10 points;
     - oracle − detective ≥ 8 points (the existing camp-insight gate).
   - **The detective also reads the new signals,** as any attentive player would. The signal reader falls short of it because it lacks the detective's other clues (complaints and output debuffs).
8. **Shelter defaults** (2026-12-20).
   - **Unassigned colonists** sleep at the fire: one shared group, wet when it rains.
   - **Crowding** adds a little strain each night, more for each person over 4. The amount is tuned.
   - **Scripted players' shelter policies:**
     - idle builds nothing;
     - static builds the rack, then one shelter, and puts everyone in it (crowded);
     - detective splits people using the clues it can see;
     - signal reader moves anyone who slept out;
     - oracle splits people using hidden feelings, so it stays the upper bound.
   - **Camp design checks.** Each check plays the detective 400 times with and without a building and requires the barn rate to improve by a set margin. The old word "pays" in their names is replaced by "improves results":
     - **The rack improves results** (today's `camp-rack-pays`): the rack and shelters against no buildings. Unchanged apart from the name.
     - **The first shelter improves results:** one shelter against none, so getting everyone out of the rain is worth the wood. This replaces `camp-shelter-pays` (rack + shelter against rack only, ≥ 5 points), which assumes a single shelter.
     - **A second shelter improves results:** two shelters against one crowded shelter, so splitting people up is worth the wood.
     
     The gate IDs are renamed to match, for example `camp-rack-improves`, `camp-first-shelter-improves` and `camp-second-shelter-improves`.
     
     The second check is the measure for tuning shelter cost and the crowding penalty.
9. **A new design doc,** `docs/designs/movement.md`, linked from `barn_spike.md`. The spike decisions this reverses (the off-shift-grudge Non-Goal, Alternative Q, and "three levers and only these") are marked as superseded, not deleted.

**Decisions the author still needs to make:** none from this round. Numbers marked "tuned" or "X" are set during the build by sweeps against the checks above.

**Suggested build stages** (implementation readiness), each closed by design gates:

1. **The meeting list with every new weight at 0.** Gate: event hashes identical to today on 400 standard and 2,000 triangle seeds, so the rework provably changes nothing and the change can be rolled back in one line.
2. **Meals.** Gate: the camp gates still pass, and a contact tally is reported.
3. **Multiple shelters**, assignment, crowding, per-colonist rain, and a shelter policy for every player. Gate: the camp gates and the restated shelter gate.
4. **Eating alone and sleeping out, the signals, and the signal reader.** Gate: the order static < signal reader < detective ≤ oracle, with margins.
5. **Couples and affairs at night, on the triangle scenario.** Gate: the new triangle checks, plus s3-criterion-a and s3-rachel-drama.

**Housekeeping:**
- Old saves will replay under "the rules have changed".
- The oracle has the Surly and heat numbers written into its code. It should read them from tuning, so a retune doesn't quietly change its behaviour.
- New digest lines must pass the test that play-time text never names a trait or hidden pressure.
