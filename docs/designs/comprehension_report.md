# Stage 6: Comprehension Test

**Target:** `docs/designs/barn_spike.md`: FeatureRange L1–466, DetailedRange L467–1049. The reviewer read the document alone, with no other files and no document standard.

| Reviewer | Status |
| --- | --- |
| `egm-comprehension` | completed |

## What this proposes

The document plans a small playable test build ("spike") of Colony, a colony sim whose bet is that the economy and the colonists' hidden social life are one coupled system. Eight shipwrecked colonists must cut 100 wood to build a barn before they all become disabled by hunger. They work at 2 fishing and 2 wood sites, eat 3 food a day, and storms sometimes stop fishing. Hidden traits drive three pressures (strain, grievance, bond). When a pressure crosses a threshold it causes an incident (skips, fights, flirts, affairs). The player sees only who is involved, never why. Their only levers are site assignment, rest days and a starvation rule.

The build is a deterministic TypeScript simulation core: a pure, phase-ordered `step` function in which every rule reads a frozen snapshot and returns deltas. On top of the core sit two front ends. A headless runner plays thousands of seeded runs with scripted players and checks success criteria against numbers from earlier Python models. A React web UI is built last. The work happens in stages 0–4, each gated by a runner check.

## How the existing system works, per this document

There is no existing code. Everything is created new (line 469). What exists is a brainstorm brief (`concepts_brief.md`) and throwaway Python models (`spike_*.py`, with `spike_stage3.py` holding the latest constants). The tuned numbers come from these, and the TypeScript build must reproduce their perish rates, fight rates and story-bucket spreads. The Python models already contain a "detective" scripted player, a `label()` story labeler, an `sr()` helper and a "named" cast, all of which are to be ported.

> Elephant note: the reviewer's paraphrase repeats the document's claim that `spike_stage3.py` holds a "named" cast. Stage 5 (B2) found that it does not. The paraphrase is accurate to the document, and the document is wrong.

## Findings

### 🟡 Major

1. **Story buckets are never defined (L82–92, 286, 889).** Criterion (a) sorts runs into buckets: content, everyday friction, jealousy, affair, harassment, rejected flirt, other. The document never says which events put a run into which bucket, or which bucket wins when a run has both a fight and an affair. It only says the labeler ports `label()`. **Fix:** Add a table that maps each bucket to its event conditions, with the precedence order.
2. **It is unclear what varies between triangle runs (L152–154, 840, 847, 865).** If cast.json pins the traits, only the dice vary across the 400 seeds, and that changes what criterion (a) proves. The `--cast named|random` flag adds to the doubt. **Fix:** Say whether the triangle uses fixed or random traits, and which values the scenario pins.
3. **"Disobey" has two definitions (L199–201 vs L713).** One says the colonist ignores a reassignment and stays put. The other says they work their preferred job at the first site of that job. **Fix:** Pick one.
4. **Social penalties read events from a later phase (L202, 724 vs L192–207).** Work (phase 3) uses argue and cold-shoulder states from "that morning", but incidents (phase 7) create them. The penalty sizes are given only as "values from `spike_sites.py`". **Fix:** Say that work reads the previous day's state, say how long each penalty lasts, and give the multipliers inline.
5. **Hunger and mood terms are used but never defined (L54, 59–61, 202, 297, 605, 750–753).** The undefined terms are short, full, starving, no food, fed day and ends fed. It is not said whether "7 starving days" is cumulative or in a row. "Surly" has no definition beyond `surlyAt`. **Fix:** Add a glossary, and define Surly as "strain ≥ surlyAt".
6. **The saves section contradicts the rejection of Alternative B (L325 vs L78, 263–269).** B is rejected because saves are "an open question", yet Goal 13 makes them a goal. **Fix:** Update the rejection reason.
7. **Rest days cannot be switched off, yet the rush player takes "no rest" (L65, 283–285, 560, 878).** `restDay: 0..6` is not nullable, so the 6-days-without-rest strain rule can never fire. **Fix:** Make `restDay` nullable, or explain how a colonist goes 6 or more days without rest.
8. **It is unclear whether disabled is permanent (L61, 106, 731, 744, 810).** Recovery ("returns at half output after 2 full days") appears only in the detailed plan. It is not said whether disabled colonists are fed, and "perished" needs a definition consistent with recovery. **Fix:** Say whether disabled colonists are fed, and put recovery in Goal 2.
9. **The stage 3 targets are vague (L89–92, 902).** "Perishes clearly more often" and "changes the story mix" give the runner nothing to check. **Fix:** Give numbers, for example "static perish ≥ detective + 5 pp" and "a bucket share moves by ≥ 10 pp".

### 🟢 Nit

10. Goal numbering runs out of order (1–5, 13, 6–9 also labelled (a)–(c), 10–12) (L51–101).
11. L780 says "as in the Decision 2 example", but the example is in "Deltas, clamping and merges" (L211).
12. The content file list (L230) leaves out `sites.json`, `places.json` and `cast.json`.
13. The App.tsx lint rule (L913) is missing from eslint.config.js (file 4, L504–512).
14. `step` has three parameters in Decision 1 (L168) but four in file 15 (L624).
15. "EGM" is never defined (L25, 1049).
16. `sr()` is never defined (L576).
17. "Attraction type" is defined late (first used at L18 and L70; defined at L383 and L603).
18. "Score is 0 if perished" appears only at L641. Add it to Goal 1.
19. Some rules have no amounts (L797–803): how much bond rises after a flirt response, the affair scar, the forgiveness check, and whose morality counts in harassment. L825 claims these are "listed".
20. The Non-Goals line about grudges built off-shift (L117) does not match L775, where shared rest builds only bond.
21. The `PairKey` format is undefined (L546).
