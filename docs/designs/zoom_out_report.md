# Stage 5: Initial Zoom Out Review

**Target:** `docs/designs/barn_spike.md` (lines 1–1049, full file)
**GoldfishContext:** `concepts_brief.md`, `spike_*.py` (9 models), `docs/brainstorm-input.md`, `docs/paper-notes.md`

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed (the persona allows only Major or Nit in REVIEW mode; two Majors are marked blocker-grade) |

Reuse search: the repository has no production code, only the throwaway Python models in `docs/designs/`. Building everything new is therefore accurate. The real reuse question is how faithfully the design ports those models.

---

## Part A: Zoom Out (Skeptical Architect)

### 🔴 B1. The "frozen snapshot per phase" model conflicts with the document's own rule list
**Where:** "The day: phases" (L192–207), "Deltas, clamping and merges" (L209–220); files 26, 27, 33, 34, 35, 36.

The design says every rule in a phase reads the same frozen morning state and that rule order inside a phase does not matter (a shuffle test enforces this). But many of the listed rules depend on another rule in the same phase or in a later one:
- **Attendance (file 26):** `leisure-spot` needs to know who skipped. `skip-work` decides that randomly in the same phase.
- **Attraction (file 35):** `flirt-response` needs today's `flirt`. `harassment` needs the rejection count after the response. `couple-form` and `affair` need the bond after the flirt. `breakup` runs "after a discovery" in the same phase.
- **Incidents (file 34):** `favour` "cancels the cover grievance", which pressures has already added.
- **Jealousy (file 33, pressures):** it fires on "flirted today", but flirts happen in incidents, which runs later. As written, it never fires on the same day. Python runs flirting before jealousy (`spike_stage3.py` L132–175).
- **Social output (file 27, work):** it uses that morning's cold shoulder, argument or fight, but incidents run after work. Python computes the cold shoulder inside work, from current grievance (L76).
- **Eating (file 36):** `eat` subtracts food in wrap-up, although rationing is said to be the only step that owns food (L203).

**Recommendation:**
- Make each phase a typed function `(state, ctx) → state`, with its steps written out in order (flirt → response → harassment → couple/affair → discovery → breakup).
- Keep fairness across colonists inside each step: compute every colonist's result from the step's input, then apply all the results together.
- Check each rule's phase against the day order in `spike_stage3.py`.

### 🔴 B2. Success criterion (a) relies on a "named cast" in `spike_stage3.py` that does not exist
**Where:** Goal 6 (L82–87), file 40 (L840), file 41, file 49 stage 3 (L902), CUJ 3 (L154).

`spike_stage3.py` draws each colonist's traits at random for each seed (L17–25). The triangle only overrides types and preferences, and Rachel's attraction to Hector is a 50% roll (L42), not "set by the scenario" (L847). The spread in Analyses 20–21 comes from random casts. If the TypeScript triangle uses a fixed `cast.json`, the 400 seeds differ only in weather, catches and social rolls, so the spread of stories collapses and criterion (a) cannot pass.

**Recommendation:** Run criterion (a) with the triangle overlay on a random cast from `castgen.ts`, and keep Rachel's attraction as a 50% roll. Remove the false source claim in file 40. If the player's game should have a fixed named cast, make that a separate scenario with no criterion attached.

### 🟡 M1. The ported rules quietly differ from the model they are meant to reproduce
**Where:** files 28–36; L469 ("Every number comes from spike_stage3.py").

These differences from Python are not marked as intentional:
- **Favour:** Python shares food in rationing (L95–98). The document has the favour cover a crew-mate who skipped, in incidents (L791).
- **Argument:** Python argues only on a 30% roll at ≥6, and it costs wood (L125–129). The document makes it certain.
- **Fight:** Python adds +1 strain to both and takes 3 off grievance (L123–124). The document drops both.
- **Bond fade:** Python fades bond by 0.05 a day when apart (L115). The document has no fade.
- **Grudging crew:** Python adds +0.1 strain per cold-shoulder pair in the crew (L191). The document leaves this out.
- **Flirting:** Python also lets two colonists who rest on the same day flirt (L131). The document allows it only at a shared site.
- **Rejected flirt:** Python raises grievance in both directions (L149). The document only counts the rejection.
- **Emergency fishing:** Python switches wood sites to fishing when food falls below the reserve (L57–58). The document has no such rule.

**Recommendation:** Add an "Intentional deviations from spike_stage3.py" table and port everything else unchanged. Otherwise goal 9's escape clause ("the gap is explained") becomes the normal path.

### 🟡 M2. Stage 0's runner targets come from the wrong model
**Where:** file 49 (L900), build order stage 0 (L296).

The stage 0 targets (detective perish 5–10%, static 10–20%, rush ≥60%) are full-personality results (Analysis 21). In the economy-only model at 120 food, rushing is nearly risk-free (Analysis 12), so the stage 0 check fails by design and blocks stage 1. All the `spike_*.py` models also default to `start=96`.

**Recommendation:** Take stage 0's targets from `spike_econ_rationing.py` run at start=120 with the 1–2 day storm cap. Say start=120 in the rerun instruction for stages 1 and 2 (L901).

### 🟡 M3. The score formula drops Python's base of 150
**Where:** Goal 1 (L51–54), file 17 (L641).

Python scores `max(0, 150 − 2·days) + 5·food/24 + 10·happy` (`spike_stage3.py` L199). The document has "−2 per day" with no base and "+5 per full 24 food". The scores will not line up with the tuned range of 130–171, and they can go negative.

**Recommendation:** Port the formula exactly, or record the change as a deviation.

### 🟡 M4. The save system is over-built and contradicts the rejection of Alternative B
**Where:** Goal 13 (L78), "Saves and reproducibility" (L263–271), files 22, 23, 55, 65.

Alternative B was rejected partly because "saves are an open question rather than a goal" (L325). Yet goal 13 commits to a snapshot, a content hash plus a hand-bumped `RULES_VERSION`, separate exact and stale load paths, a background `verifySave`, an autosave plus three named slots, and a replay-or-discard prompt. Replaying a 40-day run takes well under 50 ms.

**Recommendation:** Save only `{seed, scenario, contentVersion, orders[]}` and always rebuild by replay. Drop the snapshot, `verifySave`, the exact/stale split and the hand-kept version number.

### 🟡 M5. The generic Delta/claim/merge engine is a home-made rules language
**Where:** L209–220; files 9, 14, 59, 60.

Deltas that name a field by a string path give up the type safety that motivated the hybrid design. They also carry the same "home-made language" risk the document cites when it rejects Alternative C. Only two outcomes are exclusive (partner and whereabouts), so a general claim framework is more than the spike needs. Floating-point sums in shuffled order are not associative, so the shuffle test will fail intermittently (see C1).

**Recommendation:** Fold this into the B1 fix: typed phase functions that apply results in sorted order.

### 🟡 M6. The plan drops to code level and creates three sources of truth for the numbers
**Where:** files 13 and 29–35 (L598–812); Goals 2 and 4.

The coefficients appear in this document, in `concepts_brief.md` and in `spike_stage3.py`, and they have already drifted apart (see M1). Helper names such as `partnerOf`, `sameSite` and `isSurly` are implementation detail, not architecture.

**Recommendation:** Make `tuning.json` the single source, taken from the Python constants. In the document, list each rule's ID, phase, reads and writes, and point to the Python model for the values.

### 🟡 M7. The fixed cast in the player's game undercuts Problem 3
**Where:** Non-Goals, "Generated content" (L122); Future Improvements (L461); file 46.

With fixed traits, every run has the same hidden personalities, and the end-of-run reveal spoils later runs. `castgen.ts` is being built anyway.

**Recommendation:** Let the web build use `randomCast(seed)` (fixed names, random traits), and drop this non-goal.

### 🟢 Nits
- **N1:** The developer "why" web view (file 56, goal 12) is a third consumer of the event log, after `log --why` and `replay --why`. Cut it from the spike.
- **N2:** `registerRule` uses a global side-effect registry. A plain array of rules per phase is simpler.
- **N3:** Goal 11 (L100) overclaims. A new trait row does nothing until some rule reads it.
- **N4:** File 50 (L913) has App hold `State`, while a lint rule bans components from importing `State`. Exempt App or move the state into a hook.
- **N5:** `randInt` and `stochasticRound` called with the same keys return correlated values. Add a draw index to the key.
- **N6:** Goal 13 sits between goals 5 and 6. The leisure spot "woods" is easy to confuse with the wood work sites; consider "the treeline".
- **N7:** Alternative B's rejection reason (L325) is out of date.
- **N8:** `docs/designs/design_draft.md` duplicates this document. Delete one copy.

**Keep as is:** the pure step function and named seeded streams; `playerView` as the only projection the UI reads; runner first, UI last; a runner check at each build stage; one package guarded by lint; the rejection of Ensemble Engine; no worker threads.

---

## Part B: Inventive Catalyst (TRIZ)

False compromises were found.

### 🟡 C1. Summing deltas in a different order changes the result
**Where:** L209–220, merge.ts (L614–615), shuffle test (L978–981), L594.

In floating point, `(0.1+0.2)+0.3 ≠ (0.3+0.2)+0.1`. Grievance and strain deltas are fractional, and the thresholds are exact (≥ 8). The result is either a flaky shuffle test or a fight that depends on rule order.

**Resolution (Preliminary Action):** Sort each field's deltas by (path, ruleId, actors) before summing, or store pressures as whole numbers in thousandths. **Trade-off:** Whole numbers add rounding drift compared with Python, which goal 9's tolerance must absorb.

### 🟡 C2. The lint whitelist bans what the RNG hash needs (blocker-grade)
**Where:** L271, eslint config (L510), rng.ts (L575).

FNV-1a and murmur3 need exact 32-bit multiplication (`Math.imul`), which the whitelist bans. Plain `*` loses the low bits. The `**` operator is not a `Math` property, so the rule misses it.

**Resolution (Extraction):** Give rng.ts alone a lint exception for `Math.imul` and the bitwise operators. Ban `**` in `src/core` with `no-restricted-syntax`. Add golden `rand()` output tests. **Trade-off:** One exempt file that needs careful review.

### 🟡 C3. The phase order lets rules read events that have not happened yet
**Where:** L192–207, work.ts (L724), jealousy.ts (L780), incidents.ts (L786), `happened()` (L603).

This overlaps B1 (work output and jealousy). Python runs jealousy after flirts, against flirts from the whole run (L172).

**Resolution:** Each rule declares the event types it reads. `checkRegistry` rejects a same-day read of an event from the same or a later phase; such rules must use explicit `yesterday()` or `ever()` accessors. **Trade-off:** Each rule carries a declaration, and the one-day lag needs explaining in content-guide.md.

### 🟡 C4. Stage 0's targets cannot pass (blocker-grade)
**Where:** L296, targets.json (L900), players.ts static (L876).

This overlaps M2 and adds a second cause: every Python player, static included, switches to fishing automatically when food falls below 48 (`spike_stage3.py` L57–58). The TypeScript static player "never reorganizes", so its numbers will not match even with the personality model included.

**Resolution (Beforehand Cushioning):** Give each stage targets from the model that matches it. Decide whether emergency fishing is a game rule or a scripted-player behaviour, then rerun Python to match. **Trade-off:** As a game rule, emergency fishing is a hidden automatic behaviour that sits awkwardly with Goal 3's "three levers".

### 🟡 C5. The fairness argument is undone where food is shared out
**Where:** L317, L194, rationing.ts (L731–733), claims (L617).

Ties for greed, workers-first top-ups and hungriest-first are broken by ID, and so are partner claims. Hunger feeds strain, so the bias builds up over a run. With a fixed cast, the same colonists win or lose every time.

**Resolution:** Use a keyed random value as the last sort key: `rand(seed,"social",day,"ration-tiebreak",id)`. **Trade-off:** This departs from Python's tie-break by index, so the baselines move.

### 🟡 C6. Saves keep two sources of truth and rely on a version number bumped by hand
**Where:** L265–269, L325, Goal 13, save.ts (L686–690), `RULES_VERSION` (L596).

This overlaps M4. When the snapshot and the replay disagree, the player keeps the wrong state, and the only signal is a console log and a small warning. If someone forgets to bump `RULES_VERSION`, a stale snapshot loads as "exact".

**Resolution (Cheap Dispensables + Self-Service):** Make replay the only truth. Work out the rules version automatically by hashing the event logs of a set of golden seeds at build time. **Trade-off:** Load time grows with run length, and the golden seeds miss behaviour they do not exercise.

### 🟢 C7. Digest wording depends on event order
**Where:** digest.ts (L674–675).

The template variant is chosen by event index. **Fix:** Key the variant on the event's type and sorted actors, and sort events before adding them to `today`.

### 🟢 C8. Bond symmetry holds only by convention, and the Python bond is not symmetric
**Where:** types.ts `Pair` (L559), bond.ts (L773).

`B_CREW` scales with the warmth of the colonist who feels the bond, so the "kept equal in both directions" claim is false. **Fix:** Store bond under an unordered pair key, or drop the claim.

### 🟢 C9. The performance targets do not add up
**Where:** L442–443.

400 seeds × 40 days × 1 ms is 16 s, which breaks the 10 s target. **Fix:** Set the per-day budget at 0.6 ms or below.
