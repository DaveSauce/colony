# EGM-lite alternatives: shelter test suites (stage 3A, revised)

> **BLUF:** Measure what shelters are for, morale, with the wood taken out of the picture. Hand the shelters out free in three paired arms: one shelter of 8, two shelters split evenly without clues, and two shelters split by the detective's clues. The two effects are the differences between neighbouring arms. Price the shelter separately: at its real cost, building it should change the barn rate by an amount inside a band, neither a must-buy nor a never-buy. Option A for the morale measure and option C1 for the cost test are recommended.

The storage alternatives for stage 3 (option A, shelters as lists of who sleeps where) are in git history at `fd516e6`.

## Context

The barn-rate gate for the second shelter failed at every tuning (stage 3A sweep, pass 1). A probe showed that splitting people helps (+5 points with a free shelter), and that the 50 wood is what turns it into a loss. The author's view: the barn is a somewhat arbitrary yardstick for the early stages, so a barn gate shows a trend, not an item's value. Each item should get its own effect and cost suites.

## Alternatives Considered

### Isolating the effect from the wood

- **Free shelters in the effect arms (recommended).** A run spec gains per-run tuning overrides. The effect arms set both shelter costs to 0 and build two shelters on days 0 and 1, so wood never enters the comparison. The same override field serves later items' suites.
- **Start the scenario with shelters standing.** Cleaner days 0–1, but it needs a new scenario field and is less reusable.
- **Keep real costs and subtract the wood's effect.** The two effects would get tangled again; rejected.

### The morale measure

- **A. Surly share (recommended).** Surly colonist-days per 100 colonist-days over days 0–29, or until the run ends if sooner. It is visible to the player, and it is what crowding strain and grudge strain feed. The window and the per-day rate keep runs of different length comparable.
- **B. Mean strain.** Smoother, but hidden, and a small strain change below the Surly line means nothing to a player.
- **C. Hot pairs at day 30 (refusal heat).** It measures grudges, not morale, and it is null for runs that end early. Good as a second gate for "separate shelters", not as the main one.

### The arms

| Arm | Shelters | Split |
|---|---|---|
| one | 1 (all 8) | none |
| even | 2 | 4 and 4, in id order, ignoring clues |
| clues | 2 | the detective's split by fight and refusal pairs |

- **Crowding effect** = one − even: Surly share falls with less crowding.
- **Separation effect** = even − clues: Surly share falls when people with grudges sleep apart.
- **All arms:** the detective's crews and the same seeds (paired).

### The cost test

- **C1. A choice band (recommended).** At the real price, the barn-rate difference with and without that shelter lies inside a band, such as −5 to +10 points, for the first shelter and for the second. Below the band nobody should build it; above it, building it is a must. It keeps the barn as a trend check, which is what it is good for.
- **C2. Value per wood against the rack.** It needs a shared unit for morale and food; there is none yet.
- **C3. A break-even price.** Sweep the price to find where the barn effect crosses 0, and require the real price within a set distance of it. It is the most informative, but it means a sweep in every check run.

### What changes in the main gates

- `camp-second-shelter-improves` (≥ 3) becomes the second shelter's cost band.
- `camp-first-shelter-improves` (≥ 5) becomes the first shelter's cost band.
- `camp-rack-improves` stays: the rack has no suite yet.
