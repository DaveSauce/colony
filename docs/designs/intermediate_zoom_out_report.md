# Stage 8: Intermediate Zoom Out (round 2)

**Target:** `docs/designs/barn_spike.md` (L1–1282), full file plus GoldfishContext. The reviewer also audited `zoom_out_report.md`, `comprehension_report.md` and `critic_report.md`.

**Reviewer:** `egm-zoom-out` with `zoom-out-standard`, direct dispatch.

## Verdict
**Revise, with a much smaller change set than Stages 6 and 7 add up to.** 0 Blocker, 7 Major, 5 Nit.

Applying every recommendation from Stages 5–7 would mean about 40 edits, including:
- three competing save-version mechanisms;
- two competing detective clue designs;
- per-field merge rules;
- four new sub-steps;
- a lemma deny-list;
- a Python rewrite;
- a Risks table;
- relabelling all 20 Alternatives;
- extra metrics and extra players.

Most of these are symptoms of four root problems:
1. The Python oracle doesn't follow the same rules as the build it gates.
2. A generic effect layer is more general than 14 fixed steps need.
3. The clue layer (the debuff and the mood line) is lossy, and the scripted players depend on it.
4. Save versioning relies on hand-maintained stamps.

## Findings

### ZO-1 (Major). One root problem behind eight gate findings: split the gates, and don't port the deviations back into Python
**Merges:** Z-M3, Z-M4, Z-M5, F1, D-M2, D-M3, Sy-N1, C7.

The author has already accepted that frozen input moves results (L346). So "matches Python ±5 pp" can't be the real test. Adding frozen input to Python would mean writing the simulation twice.

**Recommendation:**
- **Design gates** are hard gates: criteria (a) and (c), plus the detective's 5–10% band.
  - Run them at 2,000 seeds.
  - Measure the (c) gap as a paired difference on the same seeds.
- **Port checks** are the stage 0–3 rows. They are bug detectors, not hard gates.
  - Re-measure them once from `spike_stage3.py`, with cheap `if stage >= n` switches and `emergency_mode="move"`.
  - Set each band to ±3·√(p(1−p)/n).
  - A miss triggers an investigation with `log --why`, not a target edit.
- **Drop:**
  - D-M3's Python rewrite;
  - Z-M4's disjoint seed blocks;
  - Z-M3(b).
- **Reword goal 10:** deviations explain port-check misses, and design gates move only by author decision.
- **Non-functional requirements:** state 2,000 seeds and about 50 s per sweep.
- **Escalate:** this changes goal 10 and A5.

### ZO-2 (Major). The generic effect layer causes Z-M2 and D-M1: shrink it instead of patching it
**Merges:** Z-M2, Z-N1, D-M1 (the throw cases), St-N3, C5.

The `Effect`/`FieldRef`/`applyEffects` layer and the `kind` dispatch are left over from the rejected Alternative E. Three current Majors are contract bugs in this layer, not game bugs. Order dependence arises only where several subjects write one field:
- the food and wood totals;
- fight benching;
- harassment and discovery grievance;
- favours.

**Recommendation:**
- Each step is a plain function `(snapshot, tune, rand) → { state, events }`. It computes each subject's result from the frozen snapshot and writes the results in canonical ID order. A shared `clamp` applies the ranges and the scar floor.
- Drop `Effect`, `FieldRef`, `applyEffects` (file 15) and `kind`.
- Keep `registerRule` only as the index from rule ID to tuning block.
- The fairness test stays as it is.
- Author decision 1 (frozen input, applied together) holds.

*(This matches the Stage 9 consensus, B2: one `run` function per step.)*

### ZO-3 (Major). Recommend against D-M1's sub-step split
The doc already chains each pair's own links inside one rule:
- "a rejection takes the count to ≥ 2" (L923);
- "including today's +1" (L927).

Discovery and the breakup that follows are also in one rule. What frozen input changes is visibility *across* pairs, which is the deviation the author chose.

**Recommendation:** add one sentence. A pair's own chain (flirt → response → harassment → couple/affair) is evaluated inside its rule; other pairs see only the frozen input. List the effect across pairs under the frozen-input deviation.

### ZO-4 (Major). The information-layer fixes overlap: take two structural changes
**Merges:** Z-M6, Z-M7, F2, F5, D-M4, Sy-M5, C4, C12.

**Recommendation:**
- **Take Z-M6.** The debuff becomes a per-site count of cold shoulders, or a yes/no flag. This removes the counterfactual output.
- **Take F2.** Add `grumbledAbout: JobId[]` to `playerView`, and have the detective read it. Add it to Goal 5's visible list.
- **Drop:**
  - D-M4's alternative;
  - Z-M7 items 2–3. The mood line is off the critical path for (c) once the detective doesn't parse text.
- **Rewrite C4** once, against Python L217–221, with the target filter restored.
- **F5:** have `sim log` print the `playerView` each day; no new component. Keep Z-M7 item 1 (read logs without `--why` at stages 1–2).
- **C12:** use triangle seeds for the criterion (b) playtest.

### ZO-5 (Major, missed by Stage 5). One replay fingerprint instead of two version stamps
**Merges:** F3, Z-N3, D-M7 (checksum), D-N6 (canonical JSON), Sy-M6.

Replay takes milliseconds, so the cheapest exact check is to replay and compare.

**Recommendation:**
- The save stores `{ format, seed, scenario, orders[], fingerprint }`, where the fingerprint is `day`, `food`, `wood` and an FNV hash of the event log.
- On load, replay and compare:
  - on a match, resume;
  - on a mismatch or an early end, show the existing "replay under new rules / discard" prompt;
  - on a throw, offer discard.
- The runner's `replay` warns on a mismatch.
- Drop `contentVersion`, `RULES_VERSION`, `checkVersions`, F3's stored diffs and D-N6's canonical JSON.

### ZO-6 (Major). Rulings on conflicting recommendations
**Z-M3(b) against C10, D-N3 and D-N4.** Take Z-M3(a): Python wins unless a deviation is listed. Keep the prose, which is needed for the frozen-input semantics. Then:
- apply C9 (one `need`), C10 (`gritBase`) and D-N4 (tie-breaks);
- fix Z-M3's two drifts.

**F4 against D-N4.** Drop F4, since a rotating tie-break adds a deviation. Reword L228 to "nobody gains from processing order"; ID tie-breaks are deterministic and documented.

### ZO-7 (Major). Narrow or drop the process-only and scope-adding items
- **D-M5: narrow it.** Use one `--starvation hungriest-first` sweep comparison, because the spiral risk is real. Move the rest-day comparison to Open Questions.
- **D-M6: narrow it.** Scan the play-time sections of `text.json` (not reveal) for trait and pressure stems (`jealous`, `greed`, `forgiv`, `temper`, `moral`…). Reword "checks mechanically" to "guards against leaks".
- **D-M7/St-M1: author call** (declined earlier as A31). If it's mandatory, use at most 5 rows that point to existing mitigations.
- **St-M4: drop it.**
- **St-M3: narrow it.** Link analyses only where one exists; fix Alternatives I and K.
- **Sy-M6:** restate "milliseconds" as an estimate; no per-claim gates.
- **Sy-N1–N17:** keep only the items that change meaning (N1, the "content" bucket name, "ECMAScript-conformant"). Drop the rest.

## Nit
- **N1.** Cite file paths instead of "file N" everywhere. The numbering has drifted three times.
- **N2.** The glossary is the six terms only, placed in Overview. Define the debuff after ZO-4.
- **N3 (missed).** The detective omits Python's L220 target filter. Fix it in the C4 rewrite.
- **N4 (missed).** Same-day resters all count as "near" for bonding, but each draws a leisure spot on their own. Put same-day resters at the same spot, so that the visible information tells the truth. (This is the reverse of D-N2's "say spots are cosmetic" option.)
- **N5.** A null preference dislikes no job, so the colonist never disobeys or complains (`spike_stage3.py` L27). This settles C3.

## Recommended minimal change set
1. **Gates (ZO-1):**
   - design gates versus port checks;
   - 2,000 seeds and a paired (c) gap;
   - stage switches in `spike_stage3.py`;
   - goal 10 reworded;
   - escalate to the author.
2. **Steps (ZO-2, ZO-3):**
   - steps write their own results;
   - drop the effect layer;
   - add one sentence on the chain within a pair.
3. **Clue layer (ZO-4):**
   - the debuff becomes a cold-shoulder flag or count;
   - `grumbledAbout` in `playerView`;
   - the detective's target filter restored;
   - `sim log` prints the `playerView`.
4. **Saves (ZO-5):** a replay fingerprint.
5. **Small fixes:**
   - the labeler whitelist;
   - "Python wins" plus its two drifts;
   - C9, C10 and D-N4;
   - C1 (as paths), C2, Sy-M3 and Sy-M4;
   - N4 and N5.
6. **Narrowed:** D-M5 and D-M6.
7. **Dropped or deferred to the author:**
   - D-M3's rewrite;
   - Z-M4's blocks;
   - Z-M3(b);
   - F3's diffs;
   - F4;
   - D-M4's alternative;
   - Z-M7 items 2–3;
   - the rest-day comparison;
   - St-M4;
   - most of St-M3, Sy-M6 and the Sy nits;
   - D-M7, unless the standard forces it.
