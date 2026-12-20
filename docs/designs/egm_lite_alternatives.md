# Stage 1 of all-day movement: where the meeting record lives

> **BLUF:** Recommend option A: the attendance step writes the day's meetings into `today.meetings`, next to `whereabouts`. Later stages decide eating alone and sleeping out in that same step, the log and the why-view can print the record, and event hashes stay unchanged because the record is state, not events. The cost is a little more state per day and one more field for `emptyToday()` and the commit paths.

## Alternatives Considered

### A. Stored in `today.meetings`, written by the attendance step (recommended)

The attendance step already settles everyone's whereabouts from the frozen start-of-day snapshot ([attendance.ts](../../src/core/steps/attendance.ts)). It would also write one list of meetings per setting:

- work: crew-mates present at the same site;
- breakfast and dinner: everyone who attends;
- night: the fire group, or shelter groups later;
- rest spot: colonists at the same beach or woods spot.

- **For:** stages 3 and 4 add eat-alone and sleep-out choices, and those belong in the same step. Writing them into the same list keeps one source of truth. The single-seed log and the end-of-run reveal can read the list directly. It costs no extra computation in later steps.
- **Against:** the list is stored in every day's state, so there is a new path in `commit.ts` and a new field in `Today`.

### B. Worked out on demand by a Snapshot helper

`snap.meetings()` would derive the list from whereabouts and structures each time a step asks.

- **For:** no new state, and no commit path.
- **Against:** the eat-alone and sleep-out choices in later stages are decisions with random draws. They must be made once and stored, so the list would move into state in stage 4 anyway. Several steps would repeat the work.

### C. A new step straight after attendance

A separate "meetings" step builds the list.

- **For:** attendance stays as it is.
- **Against:** the step order and the stage switch both change for no behaviour gain. The precedence rules (disabled, benched, resting) would be split across two files.
