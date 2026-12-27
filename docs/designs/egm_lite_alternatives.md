# Stage 2 of all-day movement: how meals are measured against work

> **BLUF:** Recommend option A. Work rules stay exactly as they are, and a meal counts as a fraction of one work shift: (meal hours ÷ shift hours) × intensity ÷ (group size − 1). It is the only option that meets "work comes out the same at intensity 1" exactly, and it can be proved with stage 1's fingerprint check. The cost is that work is the reference unit rather than a term in the formula, so crew size still doesn't dilute work contact.

(The stage 1 version of this file is in git history at commit c4849b4.)

## Alternatives Considered

### A. Work is the unit; meals are measured against it (recommended)

- **How:** every existing work rule is untouched. A meal gain is the work amount × (meal hours ÷ 9) × intensity ÷ (group size − 1). At a table of 8, breakfast and dinner together count as 0.024 of a shift per pair at intensity 1.
- **Pros:**
  - Work behaviour is identical by construction.
  - With meal intensities at 0, the run fingerprints must match today's exactly, which is a strong, cheap check.
  - Intensities stay readable: 1 means "an hour at a meal is as tense as an hour at work".
- **Cons:** a crew of 3 still gets a full shift per pair, as today. The formula is applied in full only to the new settings.
- **Measured** (400 standard seeds, static player, intensity 1): work is 85% of the contact where grudges can form (work and meals), and 70% if rest-day spots are counted too.

### B. The formula applies to work too, then retune

- **How:** work contact becomes 9 × intensity ÷ (crew size − 1), so a crew of 3 halves each pair's friction and bond.
- **Pros:** one formula everywhere. It suits the finished game, which will have larger crews.
- **Cons:**
  - It changes work at intensity 1: crews of 3 change, crews of 2 don't. That breaks the stage requirement and moves every gate.
  - It mixes a work retune with the meal change, so a failing gate has two possible causes.

### C. Scale the roll instead of the amount

- **How:** a meal makes friction rarer (chance × factor) but keeps its full size (1.0).
- **Pros:** gains are the same size as at work.
- **Cons:** at a factor of about 0.01, meal friction becomes a rare one-point jolt rather than a steady small cost. That reads as noise the player can't respond to. Scaling the amount (A) keeps it smooth. Either way, each meal gets its own rule ID and draw, so no work roll moves.
