# Stage 7: Critic Review

**Target:** `docs/designs/barn_spike.md`, FeatureRange L1–466
**Mode:** uninterrupted, single pass (no review loop)
**Standards:** `feature-spec-standard` (design, structural); none for style

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed (verdict: NOT READY) |
| `egm-structural` | completed (verdict: not a pass) |
| `egm-style` | completed |

The lens column gives which reviewer reported a finding: D = design, St = structural, Sy = style. Findings that two or more reviewers reported are merged into one entry.

---

## 🔴 Blockers

### K1. Criterion (a) is measured on a different game from the one the player plays (D)
**Where:** L82–87, 122, 150–154, 281, 461.

In `spike_stage3.py`, each seed draws fresh traits and Rachel's preferred type at random, so the 400-seed spread comes from 400 different casts. The player game uses one fixed cast, so only the social dice vary between runs. That fixed cast could put 80% of runs in one bucket and still pass (a). CUJ 3's "depending on hidden traits" cannot happen with fixed traits. After the first end-of-run reveal, every later run is spoiled (L461 admits this). For criterion (b), the only playtester is the author, who wrote the traits.

**Fix:** Either draw each named colonist's traits per run from ranges the author sets, or add a criterion (a′) that runs the shipped cast over 400 seeds with its own thresholds. State which scenario the web UI ships with. (Same issue as Stage 5 B2 and M7.)

### K2. The tuned numbers depend on an emergency fishing rule and policy settings the spec never states (D)
**Where:** L63–66, 89–91, 196–203, 292–296.

In `spike_stage3.py` (L57–58), every site switches to fishing for every player, static included, when food falls below the reserve of 48. The model also assumes 5 starting fishers. The spec fixes site jobs, allows "only these" three levers, and gives no starting crew split. A faithful build of the spec will have a much deadlier static baseline, and goal 9 fails with no explanation.

**Fix:** Decide whether emergency fishing is an engine rule (threshold in `tuning.json`), a fourth lever, or dropped with the Python models re-run. Specify the starting crew split, the crew-size limits (Analysis 18: 3 or fewer per crew), and whether a site's job can change. (Same issue as Stage 5 C4.)

---

## 🟡 Major

### K3. Goal numbering is broken, and other sections cite goals by number (D, St, Sy)
**Where:** L49–101; references at L287, 292, 532.

The goals run 1–5, 13, 6–9 (also labelled (a)–(c), but 9 has no letter), then 10–12.

**Fix:** Renumber "Save and resume" as 6 and the rest as 7–13. Update the references at L287 and L292 to "goal 10", and at L532 to "goal 12". Use one labelling scheme for the criteria.

### K4. Alternative B's rejection contradicts Goal 13 (D, St, Sy)
**Where:** L325 vs L78, 263–271, 300.

The rejection reason "Saves are an open question rather than a goal" is out of date. The Con "rule changes invalidate saves" applies equally to the chosen design.

**Fix:** "The pure step function already replays from seed and orders. Snapshots plus the order list give fast loads without making the event stream the only source of truth." Drop the Con.

### K5. Criteria (b) and (c) cannot be measured (D, Sy, St N4)
**Where:** L88–92, 287, 299.

Criterion (b) has no tester count, scenario or success rate, and its tester knows the answers. Criterion (c) says "clearly more often" and "changes the story mix", gives no numbers, and is "not yet formally accepted" even though it gates stage 3.

**Fix:** Give numbers, for example "static perish rate ≥ detective + 5 pp" and "moving Rachel on day 5 shifts one bucket by ≥ 20 pp". Accept (c), or move it to Open Questions. Bring back the brief's digest-only bot (Analysis 2) as the automated check for (b).

### K6. The goal 9 escape hatch makes every gate unfalsifiable (D)
**Where:** L95, 292.

**Fix:** Set a numeric tolerance for each metric, for example perish rate within ±3 points at 400 seeds. Require any change to a target to be written down here, with the model run that backs it.

### K7. Criterion (a) passes only because "other" counts as a story, and the labeler is undefined (D)
**Where:** L82–87, 286.

At 120 food the buckets are friction 30%, jealousy 30% and other 22%. The bucket rules and their priority order exist only in `label()`.

**Fix:** Require at least 3 *named* buckets above 10%, or split "other" into named buckets. Put the labeler's rules and priority order in the spec. (Same issue as Stage 6 finding 1.)

### K8. Floating-point deltas summed in shuffled order break the shuffle test (D)
**Where:** L211–213, 220.

**Fix:** Sort the deltas before summing them, or store pressures as integers. Add a fast-check property test for NaN and out-of-range values. (Same issue as Stage 5 C1.)

### K9. The keyed random function has no draw index (D)
**Where:** L226, 271.

The affair gate, the catch with stochastic rounding, and the storm each need two draws under one key. A single shared value turns the affair gate into `Morality < u < Infidelity`, which is a different distribution from the tuned one.

**Fix:** Add a `drawIndex` parameter, name the hash, and allow `Math.imul` and the bitwise operators in the RNG. (Same issue as Stage 5 C2 and N5.)

### K10. The output rounding rule is unspecified (D)
**Where:** L56, 202.

The model uses `sr()` (stochastic rounding). Surly wood output is 1.5, which floors to 1 but averages 1.5 under `sr()`.

**Fix:** State the rounding rule and the random stream it draws from.

### K11. The hunger state machine is incomplete (D)
**Where:** L59–61, 205.

Recovery from disabled is missing. It is not said whether the 7 starving days must be consecutive, or whether disabled colonists eat.

**Fix:** Add a table of states, transitions and counter resets. (Same issue as Stage 6 findings 5 and 8.)

### K12. Disobedience is defined wrongly (D, Sy)
**Where:** L197–201, 214–216.

The model's colonist works their preferred job, the output counts, and they are removed from every crew. The spec lists disobeying under "does not work".

**Fix:** Use the model's definition, say which site the colonist goes to and the effect on crew and debuff, and state that skip is checked first. (Same issue as Stage 6 finding 3.)

### K13. Frozen per-phase snapshots change the model's timing, and more outcomes need merge rules (D)
**Where:** L168, 194–207, 214–216, 317.

Favours now come after Hunger, and cold shoulders affect output the next day. The claim that "only two outcomes need merges" is false. These are also exclusive: fight vs argument, couple vs affair, one discovery per affair, a giver's two favours, and the cold-shoulder penalty.

**Fix:** List every exclusive outcome with its merge rule. State the timing change for each rule. Re-run `spike_stage3.py` with the ported phase timing. (Same issue as Stage 5 B1 and C3.)

### K14. Rationing tie-breaks bring back "lowest ID wins" (D)
**Where:** L62, 194, 203, 215.

**Fix:** Break ties with a seeded random draw, or state plainly that ID order is acceptable. (Same issue as Stage 5 C5.)

### K15. The scripted players do not match the model, and stage 0 has no reference numbers (D)
**Where:** L282–285, 296.

"Rush: all wood" is certain death, while the model's rush keeps 1 fisher. The detective reads hidden strain, which breaks "who, not why". The model's detective instead rotates rest days and swaps one colonist at a time with a 2-day cooldown. Stage 0 has no personalities, so there is nothing to detect.

**Fix:** Define each player in enough detail to port it from `run()`. Generate the stage 0 targets with the economy-only model at 120 food. (Same issue as Stage 5 M2.)

### K16. The playerView contract contradicts goal 5, and the trait-name test is weak (D, Sy)
**Where:** L75, 88, 207, 237–245.

playerView leaves out whereabouts and hunger or disabled status. The digest is written from the full state, so a template can print a cause. The brief's observable-event layer (Analysis 7) was dropped without discussion. The trait-name test flags harmless words such as "temper" and "jealous", and misses leaks that use no trait name.

**Fix:** Add the missing fields. Build the digest and mood lines from an observable-event projection. Define the deny-list: case, whole-word matching, derived forms, and where it lives.

### K17. Showing whereabouts reveals skipped shifts (D)
**Where:** L75.

This reverses Analysis 18, and the model's players never had this information.

**Fix:** Hide leisure spots on workdays, or add this information to the model's detective and re-run.

### K18. The open question on rationing resentment is wrong (D)
**Where:** L134.

The model already has it (`G_HUNGRY = 0.3*(1+greed)`, `spike_stage3.py` L10 and L104).

**Fix:** Port the modelled value and close the question.

### K19. Goal 11 contradicts Decision 2, and traits have no defined link to rules (D, Stage 5 N3)
**Where:** L100, 169, 228–233, 389.

**Fix:** Reword goal 11 as "traits and tuning are data; incidents are code". Specify the schema that maps trait weights to pressures.

### K20. The score formula does not match the model (D)
**Where:** L51–54.

**Fix:** Use `max(0, 150 − 2·days) + 5·food/24 + 10·happy`. Define happy (full ration and full output). A perished colony scores 0. Add a 150-day cap. (Same issue as Stage 5 M3.)

### K21. Save versioning is manual, and the save is missing data it needs (D)
**Where:** L265–269.

**Fix:** Hash `src/core` at build time instead of bumping a version by hand. Let the replay win on a mismatch. Rebuild the event log for `revealView`. Include tuning overrides in exports. Validate imports with zod. (Same issue as Stage 5 M4 and C6.)

### K22. There is no Risks & Mitigations section (St, D)
**Fix:** Add `## Risks & Mitigations` between Alternatives Considered and Non-Functional Requirements, as a table with columns Risk | Likelihood/Impact | Mitigation. Cover: drift from the Python models, cross-engine determinism, the 5 failure modes from The Problem, untuned new-guess values, localStorage failure, frozen-morning violations, and scope creep.

### K23. Rejections are attributed to the author without links, and some rationales only restate the choice (St, D)
**Where:** L317–437 (about 16 entries).

J (L383), K (L389), P (L419) and R (L431) give no real trade-off. No alternatives are listed for the RNG design, the save scheme or the digest's event layer.

**Fix:** Lead each rejection with its trade-off and link the relevant analysis in `concepts_brief.md`. Add the missing alternatives.

### K24. The performance targets contradict each other (D, Sy; Stage 5 C9)
**Where:** L441–444.

400 seeds × 40 days at 1 ms per day is 16 s, which breaks the 10 s target.

**Fix:** Set the budget at 0.5 ms per day or below, name a reference machine, use "must", and stream logs to the labeler during sweeps.

### K25. Some claims are stated more strongly than the evidence supports (Sy)
- **L43:** "The spike exists to show… that each is avoided." Change to "tests whether each is avoided".
- **L406:** "Removed every decision." Change to "one fixed split (5 fishers, no reserve) won every run (Analyses 13, 15)".
- **L424:** "Good play barely beats doing nothing." Cite 2.7% vs 4% at 144 food.
- **L323:** "Perfect replay", "can never disagree". **L435:** "a proven model".
- **L271:** "Exactly defined in every engine." Change to "per the ECMAScript specification".
- **L304:** "Cannot be skipped by accident." Running `vitest` directly skips lint.

---

## 🟢 Nits

- **Section names** (St N1): rename to "Problem Statement" and "Proposed Architecture (Technical Plan)".
- **Goals subsection labels** (St N2): bold labels → `###` headings.
- **"Visible" bullet** (St N5): split it into sub-bullets.
- **Alternatives' shape** (St N6): give G–S a one-line description, like A–F.
- **Duplicate items** (St N7): Open Questions and Future Improvements both list the pacing director and the untruthful advisor.
- **Undefined term** (St N8): "gentle cast" (L130).
- **`step` signature** (St N9): it does not match file 15 (L168, 181 vs L624).
- **Runner command** (St N10): L279 is missing the `sweep` subcommand.
- **Content file list** (St N11): L230 leaves out `sites.json`, `places.json` and `cast.json`.
- **Code fence** (St N12): L177 has no language tag.
- **Bold label colons** (St N13): placement is inconsistent.
- **Prior work** (St N14): add links for RimWorld, CK, CiF, Ensemble and Talk of the Town.
- **Figurative wording** (Sy 11): L37–40, 220, 348, 368 ("cliff or cakewalk", "honest", "quietly becomes the game").
- **Line 202** (Sy 13): "argue and cold-shoulder states" gives no sizes.
- **Terminology** (Sy 14): death rate vs perish rate. The heading "Why now" never answers "why now".
- **Repetition** (Sy 15): the rationing rule appears three times; filler at L224 and L452.
- **Quirks in `spike_stage3.py`** (D N3): `or True` at L145, arguments that cost only wood, and the wrong script name in the header. Decide whether to replicate or fix each.
- **CUJ 2 and mood lines** (D N4): does Surly count toward the debuff? Is the debuff based on the actual catch or the expected one? Where does the mood word come from?

---

**Next step (uninterrupted mode):** no resolution pass was run. Findings carry forward to the consolidated report.
