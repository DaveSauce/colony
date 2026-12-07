# Stage 9: Implementation Readiness Test

**Target:** `docs/designs/barn_spike.md`, DetailedRange L467–1049 (Detailed Implementation Plan and Verification Plan)
**Mode:** uninterrupted, single pass
**Standards:** `implementation-readiness-standard` (readiness, codebase details); none for style

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-implementation-readiness` (IR) | completed. Verdict: not ready |
| `egm-codebase-details` (CD) | completed. Verdict: not ready |
| `egm-style` (Sy) | completed |

All three reviewers say the same thing. The scaffolding (files 1–8) and the web layer (files 50–57) are mostly buildable. The rule files (25–36) and the stage gates (file 49) are not. CD confirmed that these match `spike_stage3.py`: the threshold formulas in file 13 (surly, skip, disobey, the grievance ladder, favourAt), strain-fade, the storm rule, and the friction and surly-crewmate rules.

---

## 🔴 Blockers

### R1. The Stage 0 gate cannot pass (IR B1, CD B2, Sy 1)
**Where:** file 49, L900; L296.

The targets "detective 5–10%, static 10–20%, rush ≥ 60%" are results from the full model (Analysis 21). Stage 0 is economy only. In that model rushing at 120 food "almost never fails" (brief L238, L658).

**Fix:** Run `spike_econ_rationing.py` with `start=120, storm_max=2` and use its results as the Stage 0 targets. Move the Analysis 21 numbers to Stage 3.

### R2. The "named" cast does not exist, and the triangle is underspecified (IR B2, CD B1)
**Where:** files 40, 41, 44, 49 (L840, L847, L902).

`spike_stage3.py` draws every trait at random for each seed. The triangle overrides only these:
- types: Sally and Rachel are type 2, Hector is type 3;
- preferences: Hector prefers 2, Sally prefers 3, and Rachel prefers 3 with probability 0.5 (otherwise 1);
- Sally and Hector are partnered, with bond 7.0 in both directions;
- crews: [Sally, Hector, Rachel], plus the other five shuffled.

**Fix:** Define `triangle` exactly as above. State that criterion (a) runs with `--cast random`. Make `cast.json` web-only content marked *new guess*, or use random traits there too (Stage 8 X4).

### R3. The work-phase multipliers cannot be built as separate delta rules (IR B3, IR B4, CD M7)
**Where:** file 27 (L719–725), file 14, file 34.

`hunger-output` (×0.5), `surly-output` (×0.75) and `social-output` are separate rules. The delta model has only `add`, `set` and `claim`, so their multipliers cannot combine. `fish-catch` reads the morning state and never sees the multipliers. Python applies `sr(randint(3,7)·mult)` to each colonist. `social-output` reads incidents that are created later, in phase 7. "Values from `spike_sites.py`" is not a value.

**Fix:** Write one `work-output` rule per colonist: `mult = hunger × surly × social`, then `sr(base × mult)`. Also record the unpenalized output for `site-debuff`. Compute the cold shoulder inside work from the morning's grievance: ×0.9 at most once per colonist, triggered by grievance ≥ 4 − 2·temper − 1.5·surly toward a crew-mate who is present. An argument costs 1 wood for each arguing woodcutter.

### R4. Incident and attraction constants are missing, so `tuning.json` cannot be written (IR B5, CD M8, CD M11, Sy 3)
**Where:** files 33–35 and 38; L469 vs L724, 774, 788, 791, 797–803, 825.

These are the values from Python:

| Rule | Python value |
| --- | --- |
| argue | 30% chance (social stream) at grievance ≥ 6, evaluated once per unordered same-site pair using max(G); −1 grievance in both directions, floored at the scar |
| fight | ≥ 8; G = max(scar, G − 3) in both directions; +1 strain to each fighter |
| flirt | the pair is "near" (same site **or both resting**); skipped if b is already a's partner; the factor uses the flirter's morality |
| flirt accepted | +1 bond in both directions |
| flirt rejected | target → flirter +1.0 grievance; flirter → target +0.5 |
| harassment | target +2.0 more; the target's partner +1.0 toward the harasser |
| couple | forms only from an accepted flirt |
| affair | rand < max(infidelity of the partnered colonists) AND rand > min(morality) |
| discovery | +5 grievance toward both, scar 3, the affair ends; breakup if rand > forgiveness |

**Fix:** Put every constant on its rule line, matching Python or marked *new guess*. File 38 must list them.

### R5. `npm run check` has no pass/fail definitions (IR B6, Sy 2)
**Where:** file 49, L1040.

The Stage 1–2 targets are "record later". "Separating crews clears the debuff" has no metric. Stage 3 says "clearly higher" and "a changed bucket mix" with no thresholds. "Fight rate" has no unit.

**Fix:** Add a table to file 49 with one row per check: scenario, cast, player, seed count, metric formula, and pass range. Use ±5 pp tolerance throughout (Stage 8). For the Stage 1–2 reruns, give the exact Python call (`start=120`, `cast="random"`, seed count).

### R6. Summing floating-point deltas breaks the shuffle test (CD B3; also S5 C1, S7 K8)
**Where:** files 14 and 60 (L615, L981).

**Fix:** If the frozen-phase design stays, sort each path's deltas by (rule ID, actor IDs, index) before summing, and sort events into a fixed order. If Stage 8 X1 is adopted, this finding goes away.

### R7. The RNG needs `Math.imul`, which the lint rule bans (CD B4; also S5 C2)
**Where:** files 4 and 10 (L510, L575), L271.

**Fix:** Allow `imul` and the bitwise operators in `rng.ts`. Apply `>>> 0` before dividing by 2³².

### R8. The TypeScript config will not resolve packages or build cleanly (CD B5, IR N2)
**Where:** files 1 and 2 (L483–494).

There is no `module` or `moduleResolution`, so TypeScript falls back to classic resolution and does not search node_modules. There is no `noEmit`, so `tsc -b` writes `.js` files next to the sources. `tsc -b --noEmit` is rejected before TypeScript 5.6.

**Fix:** Set `"module":"ESNext"`, `"moduleResolution":"bundler"`, `"noEmit":true`, `"isolatedModules":true`, `"lib":["ES2022","DOM"]` and `"types":["node","vite/client"]`. Set `typecheck` to `tsc --noEmit`, and `build` to `tsc --noEmit && vite build`.

---

## 🟡 Major

### R9. Scripted players do not match Python (IR M1, CD M16, Sy 4)
**Where:** file 45 (L876–879).

These Python behaviours are missing:
- Every player, including static, switches every site to fishing when food falls below 48.
- Players move a colonist whose job preference has been revealed to a site doing that job.
- The detective swaps one colonist at a time (round-robin pointer, partner picked at random from the player stream) from a debuffed site, with a 2-day cooldown.
- No player changes rest days, which follow `(i+d)%7`.
- moveRachel swaps Rachel with the first member of crew 1 on the evening of day 4.

"No rest" for rush cannot be expressed. "Rests Tired/Surly colonists" reads hidden state and does not work at Stage 0.

**Fix:** Port the players exactly from `run()`. Rush = 1 fisher with reserve 0.

### R10. The hunger state machine (IR M2, CD M12)
**Where:** files 9 and 29.

`starvingDays` is undefined. In Python a colonist becomes disabled after 7 consecutive short days while on half output. Transitions are checked in this order: zero ≥ 2 first, then normal→half, half→disabled, disabled→half, half→normal. Recovery resets the full streak.

**Fix:** Define each counter and the order of transitions. Drop `starvingDays`.

### R11. Rationing and favours (IR M3, CD M9, CD M13)
**Where:** files 28 and 34.

Python details:
- A greedy colonist takes 3 only if at least 3 food remain; otherwise they get 0.
- Colonists are taken in index order, including disabled ones.
- The workers-first sort key is `(not working, status, id)`.
- A favour is a food transfer inside rationing: when bond ≥ 6 − 2·warmth, the giver passes 1 food; the receiver gets +1 bond and −1 grievance toward the giver.

The plan's "cover a skip" favour is a different mechanic.

**Fix:** Spell out the rationing algorithm. Pick one favour mechanic.

### R12. Attendance precedence and disobey (IR M4, CD M14, CD M6)
**Where:** file 26 (L707–713), file 14.

Precedence is not stated, and two `set` deltas on one field throw. Python's disobey requires disliking the current job, and the colonist leaves the crew entirely. Benched colonists count as skipped for cover grievance. `prefers` cannot be null, but a third of Python colonists have no preference.

**Fix:** Order the checks rest > disabled > benched > skip > disobey. Make it `prefers: JobId | null`. Name the stream for each random roll.

### R13. Pressure rules differ from the model (IR M5, CD M1–M5, CD M10)
**Where:** files 30–33.

- `grievance-hungry` targets **every** fed colonist, not only crew-mates.
- `rationing-resentment` counts G_HUNGRY twice. Delete it and the Open Question at L134.
- Bond is asymmetric: `bond-crew` uses the actor's own warmth. Remove the symmetry claim.
- `bond-good-catch` applies to fishers only, when the colony-wide catch is ≥ 5 × the number of fishers.
- These are missing: bond decay of −0.05 a day when apart (floor 0); the bond cap of 10; +0.1 strain per grudging crew-mate; +1 strain on a fight.
- Jealousy reads flirts from the whole run (not just today), plus bond ≥ 4. The jealous colonist must share a site with one of the pair.
- `bond-shared-rest` excludes pairs who share a site.
- Fix the cross-reference "Decision 2 example".

### R14. Fights over ordered pairs double up (IR M6, CD M8)
**Where:** file 34.

**Fix:** Evaluate once per unordered pair at the same site, both present, using max(G). Emit one event.

### R15. The fixed clamp cannot enforce the scar floor (IR M7)
**Where:** files 14 and 31.

**Fix:** Clamp grievance per pair to the morning's scar value after merging.

### R16. Paths, PairKey and event order are undefined (IR M8, CD N3)
**Fix:** Specify the path syntax (array form, `Record<Id, Colonist>`) and `PairKey = "${a}|${b}"`. Require events to be sorted into a fixed order.

### R17. One key gives only one random draw (IR M9, CD N1; also S7 K9)
**Fix:** Add a `draw` index. Specify the hash's input order and the type of the seed.

### R18. Events are lost after a step or a save load (IR M10)
**Where:** files 15, 18, 19, 23, 50.

`step` clears `today`, but `playerView` needs the digest of the day that just finished. `revealView` needs the whole run's events. The Heartbroken mood needs the last 7 days.

**Fix:** Do one of these: add `lastDayEvents` and `recentBreakups` to State; pass events to `playerView`; or rebuild the events by replay on load.

### R19. Barn and perish on the same day throws (IR M11, CD N4)
**Where:** file 36.

**Fix:** Check perish before barn, as Python does, inside one end-check rule.

### R20. The score formula and the missing day cap (IR M12, CD M15)
**Where:** file 17 (L641).

**Fix:** Use `max(0, 150 − 2·(d+1)) + 5·food/24 + 10·happy`, where happy = short streak 0, status normal, not Surly. End the run at day 150 with a score of 0. Without the cap, the runner can loop forever.

### R21. Files are not assigned to stages (IR M13)
`checkRegistry` requires a rule for every tuning block, so `tuning.json` and `rules/index.ts` must grow stage by stage.

**Fix:** Add a stage column to each file entry.

### R22. The test list does not match the coverage rule (IR M14, CD M21)
There are no tests for work, bond, jealousy, orders, wrapup, incidents, score, digest, replay or step. The broken-JSON fixture is missing. There is no `tests/helpers/state.ts`.

**Fix:** List every test file with its full path, and include the fixtures.

### R23. Lint, the global declaration and web wiring (IR M15, CD M19, CD M21, Sy 5)
- `no-restricted-properties` cannot express "every Math function except a few". Use `no-restricted-syntax` with ``MemberExpression[object.name='Math'][property.name!=/^(min|max|floor|round|abs|sqrt|imul)$/]``.
- Import patterns must match relative paths (`**/web/**`).
- Add the rule that keeps `State` out of components (exempt App.tsx).
- Add a `.d.ts` for `__DEV_TOOLS__`.
- Use `defineConfig` from `vitest/config`.
- The web build has no scenario picker or seed source, so CUJ 3 cannot be reached from the UI.

### R24. The labeler needs event types and roles (IR M16, CD M18)
**Fix:** Define the `Event.type` enum (`cold`, `argue`, `fight`, `jealous`, `flirt_ok`, `rejected`, `harass`, `affair`, `couple`, `discovered`, `breakup`) and map each type to the rule that emits it. Change the signature to `label(events, roles)`. Use Python's bucket strings.

### R25. Package versions are not pinned, and the check commands conflict (CD M20, CD M22)
**Fix:** Pin the major versions of React, zod, ESLint and TypeScript. Make `check` → `tsx src/runner/cli.ts check`, so that `-- --all` and `-- --stage N` cannot both be passed.

### R26. The mood-word mapping is ambiguous (IR M17)
**Where:** file 20.

**Fix:** Add a decision table mapping (kind, sub-kind, Surly) to a word and a template key.

### R27. Untestable wording in the verification plan (Sy 6, Sy 7)
- L971: "roughly uniform". Fix: 100k draws, 10 buckets, each 10% ± 1%.
- L1047: the playtest has no pass condition. Fix: an untrained tester names the pair; pass if it is the top-grievance pair or one of the top 2.

---

## 🟢 Nits

- **Storm start day (IR N1):** is the first day stormy, and what is the countdown value then?
- **Canonical JSON and zod shapes (IR N5):** define both for the content files.
- **Digest priority order (IR N6):** state the order of digest lines explicitly.
- **localStorage (IR N8):** give the key names and slot names.
- **Random streams (IR N9):** name the stream for each probabilistic rule.
- **Default scenario (IR N10):** give the site spread.
- **`parseArgs` (CD N2):** needs `allowPositionals` and `multiple` for `--set`.
- **`mood-line` (Sy 9):** listed twice; L667 and L826 disagree.
- **L486 and L875 (Sy 10):** these overclaim.
- **Wording (Sy 8, Sy 11, Sy 12):** "a design bug" (L616), "order doesn't matter" (L594), "staying quiet" (L1041), "a small warning" (L952), "black-and-white without colour" (L964), and bold used both for rule IDs and for stage names.

---

**Next step (uninterrupted mode):** no resolution pass was run. Findings carry forward to `consolidated_review_report.md`.
