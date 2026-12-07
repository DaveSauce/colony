# Stage 7: Critic Review (round 2)

**Target:** `docs/designs/barn_spike.md`, FeatureRange L1–525 (revised 2026-12-07).
**Mode:** uninterrupted, single pass. Standards: `feature-spec-standard` (design, structural); none for style.

| Reviewer | Status | Verdict |
| --- | --- | --- |
| `egm-design` (D) | completed | Revise before build: 0 Blocker, 7 Major, 6 Nit |
| `egm-structural` (St) | completed | Needs revision: 0 Blocker, 4 Major, 8 Nit |
| `egm-style` (Sy) | completed | 0 Blocker, 6 Major, 17 Nit |

What held up, according to the reviewers:
- the 14-step day matches `spike_stage3.py`'s loop order;
- the earlier round's fixes are in;
- the heading hierarchy, tables and links are well-formed;
- the build-order summaries match the gate table.

## Major

### D-M1. Frozen input breaks the chained steps 7–9, and the single-set rule throws on legal states
**Where:** L181, L216–220, L228–240, L346.

**The chain problem.** Step 8 is a chain: flirt → response → harassment → couple/affair. Every link reads the one before:
- the couple check reads the bond after today's +1;
- harassment counts today's rejection;
- affair formation reads `partner[]`.

With frozen input, couples form a day or more late, and harassment needs a third rejection. That moves the triangle buckets.

**Throws on legal states.** "A second set throws" fires in two cases the game allows:
- a colonist who fights two crew-mates gets `benched` set twice;
- two affairs involving the same partner, discovered on the same day, set `partner = null` twice.

**Fix:**
- Split steps 8 and 9 into explicit sub-steps (8a rolls, 8b responses, 8c harassment, 8d couples/affairs; then discovery, then breakup). Alternatively, state that they run in sequence within the step.
- Allow idempotent sets, or give each field a combine rule (`benched` = set-if-any, `scar` = max).
- Add both cases to the fairness test.

*(The Stage 9 style reviewer raised the same issue from the implementation side, as B1.)*

### D-M2. The criterion (c) bands sit at the edge of the Python reference
**Where:** L104, L338.

The detective's Python reference is 9.5%, inside a 5–10% band, with a standard error of about 1.5 pp at 400 seeds. A faithful port fails about a third of the time. The +7.3 pp gap clears its threshold by about 1 SE. The 5–10% band came from Analysis 21, which used the old emergency mode.

**Fix:** make the bands SE-based, or raise the seed count to about 2,000. Keep 5–10% as a reported design target, and state the seed count. *(The inventive catalyst raised this as F1.)*

### D-M3. Python is no longer a like-for-like oracle, and goal 10's escape hatch lets gates drift
**Where:** L43, L106–108, L341–353.

The deviations change behaviour but aren't sized:
- frozen input;
- favour matching, which caps receivers at one gift (a cap, not just a reordering);
- Greed ordering;
- hungriest-first;
- keyed RNG.

Nothing tells a porting bug apart from an intended deviation.

**Fix:** add these deviations to `spike_stage3.py` as options and re-measure the gates before Stage 0. After that, only gaps with a named cause may move a target. Also correct L347 ("favours are capped").

### D-M4. The detective's only clue, the mood line, loses the complaint signal
**Where:** L280–290, L318–324.

The mood line names the job only when strain is the top pressure. The sticky rule also keeps an old strain line after a complaint is revealed, and Heartbroken hides it for 7 days. So the TypeScript detective is less informed than Python's, which reads `known` directly.

**Fix:** either a complaint refreshes or overrides the mood line, or (from the Stage 5 catalyst, F2) give it a structured, persistent `grumbledAbout` field in `playerView`. Record it as a deviation.

### D-M5. Two of the three levers have no check that they matter
**Where:** L68–73, L104–105, L349.

No player varies rest days or the starvation rule. Hungriest-first was never modelled and might cause a spiral, by feeding disabled colonists before workers.

**Fix:** add reported runner comparisons (workers-first versus hungriest-first; default rest versus one alternative). Put any problems in Open Questions.

### D-M6. The automated check for criterion (b) is weaker than claimed
**Where:** L102, L270.

- The whole-word match misses adjective forms (jealous, greedy, forgiving…).
- Profile quotes and mood lines may not be rendered by an event-template test.

**Fix:** use a lemma deny-list for each trait, run the test over every play-time string table, and reword "checks mechanically" to "guards against leaks".

### D-M7 / St-M1. The Risks & Mitigations content is missing
**Where:** document structure.

The standard says "must". The earlier round declined it (A31), and both reviewers say that should go back to the author. These risks are unaddressed:
- gate flakiness;
- oracle drift;
- a forgotten `RULES_VERSION` bump making a replay differ silently;
- localStorage loss;
- scope creep.

**Fix:** add a table of at most 5 rows. For the version bump, the cheap mitigation is a small checksum of the final state (food, wood, day, event count) stored in the save and checked after replay.

### St-M2 / Sy-M2. Wrong or opaque "file N" cross-references
**Where:** L101 ("file 47" should be file 51), L317 ("file 45" should be file 50). The "file N" scheme is also unexplained before its first use (L94).

**Fix:** correct the numbers, and cite the path alongside each number.

*(The comprehension report raised the same as C1, and also found L686 "file 38", which should be 43.)*

### St-M3. Rejections credited to "the author" have no linked decision record
**Where:** Alternatives, L370–500.

Sixteen of the twenty say "Rejected by author" with no link. Alternatives I and K restate the decision instead of the trade-off.

**Fix:** link the brief's analysis headings or the review reports, or drop "by author" and state the trade-off.

### St-M4. The rejection lines use seven different label forms
**Fix:** use one form, for example `<trade-off>. Decided: <date>, <link>.`

### Sy-M1. Mechanics terms are not defined in the FeatureRange
Surly, cold shoulder, favour, benched, scar and short-day streak are used but not defined. The score formula depends on "Surly".

**Fix:** a short glossary. *(The comprehension report raised the same as C2.)*

### Sy-M3. "Both women" contradicts "no genders"
**Where:** L94.

**Fix:** "Hector's preferred type matches both Sally's and Rachel's."

### Sy-M4. A garbled sentence in CUJ 1
**Where:** L154, "adjusts crews or a site shows a debuff". *(Also raised by St-N8 and D-N6.)*

### Sy-M5. Criterion (b) has no pass threshold in the Goals
The playtest half has no protocol in the Goals. The Verification Plan defines one, but the goal doesn't point to it.

### Sy-M6. Unverified performance claims
**Where:** "A 150-day replay takes milliseconds" (L300) justifies replay-only saves. "Under 10 seconds on a laptop" (L504) names no machine.

**Fix:** state each as a bound with a gate, and name the Node version.

## Nit

- **D-N1:** criterion (a) passes only because "other" is one of its 3 buckets. This is already an Open Question; settle it before Stage 3.
- **D-N2:** same-day resters shown at different leisure spots still bond or flirt, which could mislead CUJ 2. Either give same-day resters the same spot, or say that spots are cosmetic.
- **D-N3 / Sy-N11:** "7 short days in a row while at half output" is ambiguous; Python counts the whole streak. "Higher mutual bond" is undefined.
- **D-N4:**
  - what a greedy colonist gets with fewer than 3 food left (0, and skipped by the 1-food pass);
  - a tie-break for equal Greed;
  - the favour tie-break;
  - canonical (min, max) RNG keys for unordered pairs.
- **D-N6:**
  - the barn condition is a wood stock of at least 100, not "cut 100";
  - the mapping from hunger states to condition words;
  - `contentVersion` should hash canonical JSON.
- **St-N2:** the Goals use bold pseudo-headings and two numbering schemes (7–10 and (a)–(c)). *(Also Sy-N8.)*
- **St-N3:** the `playerView` and `registerRule` signatures disagree (L197 vs L261, L255 vs L684). *(Also comprehension C5.)*
- **St-N4:** the data-flow diagram's connector is misaligned, and the fence has no `text` info string.
- **St-N5:** the alternative entries don't follow one template, and H, L, M and R each bundle several options.
- **St-N6:** Open Questions sits mid-document and overlaps Future Improvements.
- **St-N7:** the "Analysis N" references are unlinked.
- **St-N8:** inconsistent bullet punctuation in Goal 5. Additional Resources omits the other review reports.
- **Sy-N1–N17:**
  - the detective 5–10% figure: is it a gate or an observation?
  - the goal 10 heading overclaims;
  - the "calm workers" rationale appears twice;
  - redundancy at L20;
  - a genre generalization at L31;
  - "partly answered" at L37;
  - "cliff or cakewalk";
  - the "content" bucket name collides with the content layer;
  - L73 wording;
  - "fails loudly";
  - "*new guess*";
  - "every engine" should be "every ECMAScript-conformant engine";
  - hyperbole in the Alternatives ("perfect replay", "just adds", "fiddling");
  - absolute modelling claims that should quote numbers;
  - "proven model";
  - "the fun part";
  - "Security and privacy: none".
