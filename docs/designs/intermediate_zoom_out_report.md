# Stage 8: Intermediate Zoom Out

**Target:** `docs/designs/barn_spike.md` (full file, L1–1049), not edited since Stages 5–7.
**Inputs:** `zoom_out_report.md`, `comprehension_report.md`, `critic_report.md`, and the GoldfishContext.

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

## Verdict

The document is **not buildable as written**, but it needs far less than Stages 6 and 7 propose. Applied together, those fixes would roughly double the spec. They would also harden the machinery that Stage 5 flagged for removal. Three Blockers stand in the way: phase timing, the cast under criterion (a), and emergency fishing with the starting crews. Most other findings shrink to a one-line rule or a pointer to `spike_stage3.py`.

The main conflict is between stages. Stage 5 says to remove the frozen-snapshot and merge engine and the snapshot saves. Stage 7 proposes fixes that keep both and make them bigger. Settle these two questions first, and about ten later findings go away.

---

## Part 1: Stage 5 findings that later stages contradicted or made obsolete

### 🔴 X1. Stage 5 B1/M5 vs Stage 7 K13, C3 and K8: phase engine
K13 (a merge list), C3 (rules declare which events they read) and K8 (sort deltas) all patch problems that the frozen-phase design itself creates. Together they grow the home-made rules engine that the document rejects as Alternative C (L333).

**Recommendation:** Adopt B1. Each phase becomes an ordered list of sub-steps in the same order as `spike_stage3.py`'s day:

1. work (cold shoulder computed from current grievance)
2. rationing and favours
3. grievance and bond
4. fights and arguments
5. flirts
6. couples, affairs and harassment
7. discovery and breakup
8. jealousy and strain from being apart
9. hunger and strain
10. end checks

Inside each sub-step, compute every colonist's result from the step's input, then apply all the results together. That keeps fairness between colonists. Delete the claim groups in `merge.ts`, the shuffle test (file 60), the path-string `Delta` (file 9) and K13's merge list. Do not add C3's read declarations. Keep the determinism test (file 61).

**Author decision:** This is close to Alternative A, which the author rejected (L317). The stated reason was fairness between colonists, and this approach keeps it. Put the choice to the author explicitly.

### 🟡 X2. Stage 5 M4 vs Stage 7 K4 and K21: saves
Replaying 40 days takes milliseconds. Replay-only saves make K21's "replay wins" rule and its rebuilt event log free.

**Recommendation:** Adopt M4.
- Drop the snapshot, `verifySave`, the exact/stale split, `RULES_VERSION`, the code hash and the golden-seed hash.
- Keep the zod import check. Keep `contentVersion` only to show a "story may change" warning.
- Keep one autosave plus export/import.
- Rewrite Alternative B to say that replay from orders is already chosen. Do not use K4's wording.

### 🟡 X3. Stage 5 M6 vs Stage 6 #4/#19 and Stage 7 K10/K11/K20: numbers in the text
The Stage 6 reviewer had no access to the Python files. Its "missing amounts" findings come from that isolation.

**Recommendation:** Add one sentence: "Unstated constants are the `spike_stage3.py` values; `tuning.json` is the single source." Write a number into the document only where it differs from Python (the M1 deviations).

### 🟡 X4. Stage 5 M7 vs Stage 7 K1's option (a′): cast
**Recommendation:** Use fixed names with traits from `randomCast(seed)` in both the runner and the web game. This also solves K1's problem with criterion (b), since the author no longer knows the traits. Delete the false named-cast claim (L840). Keep Rachel's attraction as a 50% roll. Drop the non-goal at L122 and the future item at L461.

### 🟢 X5. Stage 5 N3 vs Stage 7 K19: traits and rules
K19's trait-to-pressure schema brings back Alternative C's effect vocabulary. Make only the rewording: "traits and tuning are data; rules are code".

### 🟢 X6. Duplicates and open items
- Stage 5 N6 duplicates K3.
- Stage 5 M2 and C4 duplicate K15.
- Stage 5 N8 is still open: `docs/designs/design_draft.md` still duplicates the document.

### 🟢 X7. Stage 6 #7 rests on a partly wrong premise
Moving a rest day later in the week already makes a gap of more than 6 days. The only real gap is the rush player's "no rest", which is solved by defining rush as the model does. `restDay` does not need to be nullable.

---

## Part 2: Proposed additions, sorted by need

### Necessary (small)

| ID | Severity | Change |
| --- | --- | --- |
| N-K2 | 🔴 | Author decides whether emergency fishing below 48 food is (a) an engine rule with `reserve: 48` in tuning or (b) a scripted-player behaviour shared by all three players. Option (b) keeps "three levers" true. Put the starting crews (5 fishers, 3 wood) in `scenarios.json`. Cut K2's crew-size limits, which the model does not enforce. |
| N-K12 | 🟡 | Disobey = works their preferred job, output counts, leaves the crew for the day; skip is checked first (Python L68). Fix L201 to match. |
| N-K11, S6 #5/#8 | 🟡 | No glossary and no state table. Rewrite Goal 2's hunger bullet in two sentences: short < 3 food, full = 3, none = 0. Disabled after 2 no-food days in a row, or 7 short days in a row while at half output. Disabled colonists are still rationed and return at half output after 2 full days. Surly = strain ≥ 4 + 2·grit. "Ends fed" = Python's `happy`. |
| N-K20 | 🟡 | Port `max(0, 150 − 2·days) + 5·food/24 + 10·happy` exactly. **New gap:** there is no day cap, so a run where everyone fishes never ends. Add "the run ends at day 150, scoring 0". |
| N-K18 | 🟡 | **Cut, don't port.** Python's `G_HUNGRY` is already ported as `grievance-hungry` (L760). `rationing-resentment` (L764–766) counts the same grievance twice. Delete it and the Open Question at L134. |
| N-K9, C2 | 🟡 | Give each separate draw inside a rule its own key (affair-infid / affair-moral, `sr` after `randInt`, storm start and length). Exempt `rng.ts` from the Math whitelist for `Math.imul` and the bitwise operators. Optional: ban `**` and add golden-output tests. |
| N-K10 | 🟡 | One line: output uses `sr()` on the fish stream (Python L83–84). |
| N-K15, M2 | 🟡 | Players port `run()`: rush = 1 fisher with reserve 0. The detective uses the preference swap plus rotation out of a debuffed crew, with a 2-day cooldown. Remove "rests strained colonists" (L284, L877). Stage 0 targets come from `spike_econ_rationing.py` at start=120 with a 2-day storm cap. |
| N-K5, K6, S6 #9 | 🟡 | Criterion (c): static perish rate ≥ detective + 5 pp, and moving Rachel by day 5 shifts one bucket by ≥ 10 pp. Apply the ±5 pp tolerance at L901 to every target. **Cut:** the digest-only bot (marked *proposed* in brief L84; defer it) and K6's process for recording target changes. |
| N-K7, S6 #1 | 🟡 | One sentence on `label()` precedence: affair > harassment > rejected-then-fight/breakup > jealousy-acting-out > content > everyday friction > other. Use Python's bucket names. **Do not** change criterion (a) to "3 named buckets", because the author accepted the current target (brief L665). Raise it as an Open Question instead. |
| N-K17 | 🟡 | Author decision only: hide leisure spots on workdays, or accept that they reveal skipped shifts and note the difference from the model. |
| N-K16 | 🟡 | Make the playerView list (L239–243) match file 18: add whereabouts and hunger/disabled status. Templates get the event type, actors and job, never `cause`. Deny-list = trait labels and pressure names, case-insensitive, whole word. **Cut** the separate projection layer and the matching of derived word forms. |
| N-K3 | 🟢 | Renumber the goals and fix the references at L287, L292 and L532. |

### Cut or defer

- **K22 Risks section:** cut it, or keep 3 rows at most (Python drift, determinism, new-guess values), each pointing to the mechanism that already covers it.
- **K23 trade-offs, links and new alternatives:** cut. This is documentation work with no effect on the build.
- **K13, C3 and K8:** made unnecessary by X1. If the author keeps frozen phases, K8 alone is required.
- **K21 code hash, C6 golden-seed hash, overrides in exports:** made unnecessary by X2.
- **K19 schema:** cut (X5).
- **K24 reference machine and streamed logs:** cut. Delete the 1 ms/day figure and keep the 10 s sweep target.
- **K14 and C5 tie-breaks:** one line, either `rand(seed,"social",day,"ration",id)` or "ID order is acceptable". The author chooses.
- **Stage 5 N1 web "why" view:** defer. `log --why` covers the need.
- **Stage 5 N2 registry:** becomes a typed array plus a key check against `tuning.json`, once X1 is adopted.
- **Stage 5 M1 deviations table:** keep, but list only the deviations the author actually wants.
- **Cosmetic nits** (section names, headings, colons, code-fence tag, links, figurative wording, "why now"): defer.
- **K25 overclaims:** fix only L43 and L304.
- **Stage 6 #12, #13, #14 and Stage 5 N4:** one-line syncs. For the App/State lint conflict, exempt `App.tsx`.
- **Stage 6 #15, #16, #17, #21:** a parenthetical each at most. PairKey can be dropped.

---

## Part 3: Smallest set of changes that makes the document buildable

1. **Phases:** ordered sub-steps in `spike_stage3.py`'s day order, applied to all colonists at once within each step. Delete claims and merges and the shuffle test. **Confirm with the author** (Alternative A).
2. **Constants:** `spike_stage3.py` values by default, with `tuning.json` as the single source. Add a short list of deliberate deviations.
3. **Cast:** random traits per seed everywhere, Rachel's attraction as a 50% roll, and remove the false named-cast claim.
4. **Food and crews:** decide emergency fishing. Put the starting crews in the scenario.
5. **Players:** port them from `run()`. Take the stage 0 targets from the economy model at 120 food.
6. **Hunger and score:** two-sentence hunger and Surly definitions, the exact score formula, and an end at day 150.
7. **Gates:** numbers for criterion (c), ±5 pp on every target, and the labeler's precedence.
8. **Rules:** fix disobey, delete `rationing-resentment`, and use `sr()` rounding.
9. **RNG:** a separate key per draw, and an `imul`/bitwise exemption for `rng.ts`.
10. **Saves:** replay-only, with Alternative B rewritten to match.
11. **Leisure spots:** one author decision.
12. **Views:** make playerView match file 18, keep templates free of `cause`, and define the deny-list.
13. **Numbering:** renumber the goals and fix their cross-references.
