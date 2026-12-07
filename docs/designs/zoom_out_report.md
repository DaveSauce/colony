# Stage 5: Initial Zoom Out Review (round 2)

**Target:** `docs/designs/barn_spike.md` (L1–1282, revised 2026-12-07). Full file plus GoldfishContext.
**Mode:** uninterrupted. Direct dispatch, run in parallel.

| Reviewer | Standard | Verdict |
| --- | --- | --- |
| `egm-zoom-out` (Z) | `zoom-out-standard` | Revise: 0 Blocker, 7 Major, 3 Nit. The context is sufficient. |
| `egm-inventive-catalyst` (F) | Mode: REVIEW | 0 Blocker, 4 Major, 1 Nit |

**False compromise:** the catalyst found trade-offs it could remove (F1–F4 below), but no false compromise in the core architecture. These held up:
- the ordered steps;
- the keyed RNG streams;
- the `Math` whitelist;
- the single package;
- the hybrid content/rules split.

**What holds up (zoom-out):**
- the pure `step`, replay-only saves, and `playerView`/`revealView` as the only paths to the UI;
- the core lint rules and the keyed streams;
- runner first, then UI;
- the explicit non-goals, and a short Future Improvements list.

The earlier round's over-building is gone. What remains is mostly about whether the **measuring tools** (labeler, gates, scripted players, visible signals) can be trusted.

## Major: zoom-out

### Z-M1. The labeler would count events Python never counted, so the bucket gates fail even with a faithful port
**Where:** file 51 (L1113–1123), rules 5–6; `EventType` (L654); favour (L873–877); gate rows L1087–1088.

Python's `label()` reads only pair social incidents:
- cold, argue, fight;
- flirt_ok, rejected, harass;
- couple, affair, discovered, breakup, jealous.

The TypeScript labeler reads the whole log, which also holds `favour`, `skip`, `disobey`, `complaint`, `disabled` and `recovered`. Sally and Hector start at bond 7, which always clears the favour threshold, so in-triangle `favour` events are common. They would push "content" and "everyday friction" into "other". It is also unclear whether a one-actor event counts as "among the three".

**Fix:**
- List the event types the labeler considers (the Python `pe` set). It considers only two-actor events with both actors in the triangle.
- Add a test: a run whose only in-triangle event is a Sally→Hector `favour` is labelled "content".

### Z-M2. The effect contract contradicts the fight rule and can't express the affair list
**Where:** L228–232, L240, file 15, file 10 `affairs`/`FieldRef`, files 33–34, test at L1239.

A colonist who fights two crew-mates gets two `set`s on `benchedOn`, so the step throws. Yet file 64 requires a test for exactly this case. Also, `affairs` is a colony-level list that `FieldRef` can't address.

**Fix:**
- Allow idempotent sets, and throw only on conflicting values.
- Replace the `affairs` list with `inAffair: boolean` on the unordered pair record.
- State the contract once.

*(The same issue as D-M1 in `critic_report.md` and B1 in Stage 9.)*

### Z-M3. Constants are written down a third time, with no rule for which copy wins
**Where:** L226, L343, files 27–40 (L819–992).

Three copies exist: Python, the prose, and `tuning.json`. Two drifts in the prose are already not listed as deviations:
- **couple-apart** uses "present", meaning at a site; Python uses `did`, which also counts disobeyers.
- **jealousy "seen"** counts rejections in either direction; Python counts only (q, x).

**Fix:**
- **(a)** Add "Python wins unless listed under Intentional deviations", and fix the two drifts.
- **(b)** Better: cut files 27–40 to a table of (rule ID, step, Python line, deviation).

### Z-M4. The gates are too tight for seed noise
**Where:** Goals 9–10, file 49 (L1075–1092), L331, L1273.

TypeScript and Python draw different samples. These checks sit within about 1–2 SE:
- the detective band (9.5% in 5–10%, SE ≈ 1.5 pp);
- the (c) gap (+7.3 against ≥ +5);
- the rush band;
- seven ±5 pp buckets that must all pass together.

Goal 10's escape hatch then trains target-moving.

**Fix:**
- Run 2,000 seeds.
- Derive each band from Python's spread across disjoint seed blocks (±3 SE plus an allowance for the deviations).
- Keep the design targets apart from the port-fidelity gates.

*(Same as catalyst F1 and D-M2.)*

### Z-M5. Stages 0–1 are gated on Python models with different mechanics
**Where:** build order (L333–339), file 49 stage 0–1 rows, L1092, L512.

**`spike_econ_rationing`** differs in four ways:
- fishers are re-picked daily, so the rush fisher never rests;
- every worker fishes below the reserve;
- half-output uses `x//2`;
- there is one stream, and greed is a sampled count.

**`spike_strain`** has no sites or crews, reassigns jobs daily, and has no `emergency_mode="move"`.

These are structural differences, not "small differences" that ±5 pp can absorb.

**Fix:** add `stage=0..3` switches to `spike_stage3.py`, re-measure the stage 0–2 rows from it with `emergency_mode="move"`, and keep the older models as history.

### Z-M6. The counterfactual site debuff is noisier than Python's flag and hides the main clue
**Where:** Goal 5 (L86), file 30 (L853–856), detective (L1105–1110), stage 2 gate (L1084), CUJ 2.

`debuffPct` compares stochastically rounded outputs:
- a lone woodcutter at 1.8 usually rounds back to 2, so the debuff reads 0;
- storm-day fishing reads 0 either way.

Python flags any cold shoulder at the site. So the detective's trigger and the player's clue often vanish.

**Fix:** derive the debuff from the multipliers, for example 10% per colonist giving the cold shoulder, or a yes/no "crew isn't pulling together". It is deterministic, visible in storms, and matches Python.

### Z-M7. Criterion (b), the untested risk, is checked last, and only for leaks
**Where:** Problems 2 and 5, criterion (b), build order, L1104, the "new guess" mood floors, L1280.

Python already covers failure modes 1, 3 and 4. Two things are untested:
- whether a human can tell who is in conflict;
- whether the new information layer (mood floors, strongest pressure wins, the debuff) carries enough signal.

The detective now depends on mood lines, so a stage 3 (c) failure could come from the information layer, and the plan can't tell which.

**Fix:** these work within runner first:
1. From stage 1, read `log` without `--why` for a few seeds, guess the conflicts and dislikes, then check them with `--why`.
2. Add a runner metric: the share of revealed complainers named in a mood line within N days.
3. Optionally, compare against a detective that reads `complained` directly.

## Major: inventive catalyst

### F1. The gate tolerances are below sampling noise at 400 seeds
Same root as Z-M4.

**Fix:**
- Keep port gates (does TypeScript match Python?) apart from design criteria (does the game do what we want?).
- Size the seed count to about 3 SE of the tightest band (2,000–4,000 seeds).
- Measure the (c) gap as a paired difference on the same seeds, which cancels most of the noise.

### F2. The detective reads mood-line text, which is narrower than Python's `known`
The mood line is lossy (see Z-M7 and D-M4).

**Fix:**
- Add a structured, persistent `grumbledAbout: JobId[]` to `playerView`, filled when a complaint is revealed. The UI can show it as "has grumbled about fishing".
- Add a test that every `mood.strain.job` template contains `{job}`.

The detective then sees what the player sees, with no text parsing.

### F3. Replay-only saves have no fallback
If a rule or content change makes replay throw or diverge, the save is lost.

**Fix:**
- Store the content and tuning diff, or a hash of each, in the save.
- If replay throws on day k, truncate to day k−1 and show a notice.
- Handle a replay that ends early (perish or win before the last order).
- Define what the runner's `replay` command does on a version mismatch.

### F4. ID tie-breaks still favour low IDs
- The workers-first sort key ends in ID.
- The triangle trio are IDs 0–2.
- The rest-day formula gives IDs 0 and 7 the same day.

Together these break L228's "no one is favoured by ID".

**Fix:** use a rotating tie-break `(id + day) % 8` or a keyed draw, or drop the claim.

## Nit

- **Z-N1.** The generic per-subject rule dispatch duplicates each step's own control flow. Let each step be a plain function `(snapshot, tune) → {effects, events}`, and keep `registerRule` only as the name-to-tuning index.
- **Z-N2.** `jobs.json`, `sites.json` and `places.json` repeat closed TypeScript unions. Keep the IDs as constants, and put display names in `text.json`.
- **Z-N3.** A hand-bumped `RULES_VERSION` will be forgotten. Stamp a build ID automatically, or always warn when the build differs.
- **F5.** Add a disposable generic `PlayerView` renderer from stage 1, a plain text dump, so the information layer can be read before the React UI exists. This supports Z-M7.

## Priority (zoom-out's order)
1. Z-M1, Z-M2 and Z-M6 are one-paragraph fixes.
2. Z-M5 and Z-M4 (plus F1) change how the gates are measured, not the design.
3. Then Z-M3 and Z-M7 (with F2 and F5).
4. Then F3, F4 and the Nits.
