# Stage 6: Comprehension Test (round 2)

**Target:** `docs/designs/barn_spike.md` (revised 2026-12-07). FeatureRange L1–525, DetailedRange L526–1282.
**Reviewer:** `egm-comprehension`. No document standard, no GoldfishContext. It read only the persona file and the target.

## Paraphrase of the FeatureRange (lines 1-525)

**What this proposes.** Colony is a colony sim built on one claim: the food-and-wood economy and a hidden "soap opera" between colonists are a single system. Feelings change output, and food and work pressure change feelings. The design is for a small TypeScript "barn spike":
- 8 random colonists start with 120 food, eat 3 food each per day, and must cut 100 wood within 150 days while storms sometimes stop fishing.
- They work in persistent crews across 2 fishing sites and 2 wood sites.
- The player has three indirect levers: crew assignment, weekly rest days, and a starvation rule (workers-first or hungriest-first).
- Hidden traits drive three pressures (strain, grievance, bond). These turn into incidents such as sulks, skipped shifts, arguments, fights, flirts and affairs.
- The player sees *who* is affected (whereabouts, conditions, site debuffs, mood lines, a digest) but never *why* until a full reveal at the end of the run.

One pure, deterministic core serves two front ends: a web UI, and a headless runner that sweeps thousands of seeded runs with scripted players (static, detective, rush) to check measurable gates. The gates cover story spread in a Sally/Hector/Rachel "triangle" scenario, whether the levers matter, and whether the port matches the Python models.

**How the existing system works, per this document.** No game code exists yet. What exists is a brainstorm brief (concepts_brief.md) produced with the Elephant-Goldfish Model, and a set of throwaway Python models (spike_*.py). spike_stage3.py is the reference for all constants and the day order. The Python models update state in loop order, so earlier colonists' changes affect later ones on the same day. They started with 96 food and originally switched every site to fishing when food was low. The port deliberately changes these (frozen input within each step, 120 food, crews moved instead of sites switching job) and lists the changes as intentional deviations.

## Paraphrase of the DetailedRange (lines 526-1282)

**What this proposes.** A single npm package, with these parts:
- **Layout:** `src/core`, `src/content`, `src/runner`, `src/web`, plus `tests`. ESLint rules keep UI code, Node code, clocks and non-whitelisted `Math` calls out of the core, and `npm test` runs lint, then typecheck, then Vitest.
- **Day loop:** the core is a 14-step day loop. Each step's rules read a frozen snapshot and return typed effects. `applyEffects` then sums the adds in a sorted order, rejects a second set on the same field, and clamps values (including the scar floor). Exclusive outcomes are settled inside the step that owns them: attendance precedence, couple conflicts, and favour matching.
- **Randomness:** keyed hashing (FNV-1a plus fmix32) over five named streams.
- **Rule files:** every step's rules are specified with their tuning numbers (rules files 27-40). Examples: work multipliers, rationing passes, grievance/bond gain and fade, the clash ladder (cold 4 / argue 6 / fight 8), flirt, couple and affair odds, discovery and breakup, jealousy, hunger transitions, strain, end check, mood.
- **Content:** JSON files hold scenarios, traits, tuning, names and text.
- **Runner:** sweep, log, replay and check commands. A gates table built from Python results at 120 food, scripted players, and a labeler that assigns story buckets in a fixed order.
- **Web UI:** React components that receive only `playerView` or `revealView` output. Replay-only saves in localStorage, with export and import. A dev-only "why" view behind `__DEV_TOOLS__`.
- **Tests:** unit tests for every rule (one case where it fires, one where it doesn't), plus fairness and determinism property tests.

**How the existing system works, per this document.** Every file is new and the design folder is left unchanged. The Python models are the oracle. Gate values were measured by calling specific Python functions with `start=120` and, for stages 2-3, `emergency_mode="move"`. The stage 0 Python model differs in small ways (it rotates fishers daily and halves fish with `//2`), and the gate tolerance is meant to absorb that.

## Findings

### Major

**C1. Numbered "file N" cross-references point to the wrong entries.**
- **Affected scope:** L101 ("The buckets are listed in file 47"), L317 ("ported from `run()` ... (file 45)"), L686 ("the global blocks in file 38").
- **Rationale:** the numbered entries don't contain what these lines promise:
  - file 47 is `src/content/index.ts`; the buckets are in file 51 (`labeler.ts`);
  - file 45 is `names.json`; the players are in file 50;
  - file 38 is `steps/strain.ts`; the global blocks are in file 43 (`tuning.json`).

  The "file N" scheme is also never introduced before its first use at L94.

**C2. Core mechanics are used in the FeatureRange but defined only in the DetailedRange.**
- **Affected scope:** "Surly" (L58, L214, L290), "cold shoulder" (L214, L338), "site debuff" (L86, L159, L214, L338), "favours" (L215, L238, L347).
- **Rationale:**
  - Surly is part of the score formula, but its definition appears only at L693.
  - Only L856 says that the debuff measures output lost to cold shoulders.
  - Favours are never described in the FeatureRange.

  Without these, a FeatureRange reader can't judge CUJ 2.

**C3. A null job preference is undefined for "dislikes" and for disobeying.**
- **Affected scope:** L76, L213, L693, L840, L976, L734.
- **Rationale:** the document never says how a preference turns into a dislike, or what a colonist with a null preference does when they "work their preferred job". This drives strain, disobedience, job complaints and the detective's clue.

**C4. The detective's preference move is ambiguous.**
- **Affected scope:** L1104.
- **Rationale:** it's unclear whether "candidates" are the swap partners, and whether "(has complained, ID)" puts complainers first or last. The detective is the baseline for criterion (c).

### Nit

- **C5. Two `registerRule` signatures:** L255 versus L684.
- **C6. The score formula is unexplained:** the 24 in `5 × food ÷ 24` (8 colonists × 3 food) isn't explained, and "no short day in their current streak" (L58) is hard to parse.
- **C7. The tolerance note doesn't match the gate:** the stage 0 static gate (0–9% around 3.8%) isn't ±5. `base_k` (L1077) is unexplained.
- **C8. Python internals are named without explanation:** `known` (L290) and `emergency_mode="move"` (L350).
- **C9. The daily need has two sources:** `economy.need` (L1022) and `ration.need` (L863), against "single source" (L343).
- **C10. Unclear wording in rules:**
  - the variable reuse in the affairs step (L937–941);
  - what "neither of the above" refers to in bond-fade (L894);
  - strain-no-rest uses `(1.5 − grit)`, but its tuning block has no `gritBase` (L975).
- **C11. When the rush player's starting crews take effect** is unclear, relative to the scenario's day-0 crews (L211, L1102).
- **C12. The criterion (b) playtest may have nothing to test.** It needs seeds where a site shows a debuff, but the seed choice is unspecified (L1280).
- **C13. Ensemble Engine and Comme il Faut are unlinked** (L496–500, L518).

No section was impossible to paraphrase, so there is no Blocker. C1 and C3 are the most likely to mislead an implementer.
