# Stage 3 of all-day movement: how shelters and sleeping places are stored

> **BLUF:** Recommend option A. Keep "shelter" as one structure that can be built more than once, and store each built shelter as a list of who sleeps there (`state.shelters: Id[][]`). A new shelter takes everyone who was at the fire, so building the first shelter keeps everyone dry, as it does today, and the static player needs no assignment logic. The cost is that a player who wants to split people must move them after building. Option B, where a new shelter starts empty, is more literal to "unassigned sleep at the fire", but it makes forgetting to assign people a silent, wet trap.

(The stage 2 version of this file is in git history at commit 8575e36.)

## Alternatives Considered

### A. A list of shelters; a new shelter takes everyone at the fire (recommended)

- **How:**
  - `state.shelters` holds one list of colonist IDs per built shelter. Anyone in no list sleeps at the fire.
  - `orders.build: "shelter"` may repeat, with the cost of the first and of each later shelter set in tuning.
  - A new order, `orders.sleep`, moves colonists between shelters and the fire. It is validated like crews: each colonist at most once.
  - When a shelter is built, everyone at the fire moves into it.
- **Pros:**
  - The first shelter behaves as today: everyone dry, one group, crowded above 4.
  - The static player and the web player's first build need no extra step.
  - The night meeting groups are the lists themselves.
  - Saves stay readable: an old `build: "shelter"` order still means "build a shelter".
- **Cons:**
  - Splitting people takes a second action after the second build. The plan panel has to make that obvious.
  - `structures` is no longer the single record of what is built. The rack stays there; shelters move to their own field.

### B. A map from colonist to shelter; a new shelter starts empty

- **How:** `state.sleepAt: Record<Id, number | "fire">`, with an empty shelter on each build.
- **Pros:** it matches the brief's wording exactly ("unassigned colonists sleep at the fire").
- **Cons:**
  - Building the first shelter changes nothing until the player assigns people. A web player who builds and forgets stays wet, with no sign why.
  - Every scripted player needs assignment logic, even static.
  - The first-shelter gate would measure the assignment policy as much as the shelter.

### C. Keep one shelter, and add "capacity" upgrades

- **How:** the shelter gains room in steps rather than becoming several buildings.
- **Pros:** a smaller change.
- **Cons:** there's nothing to assign, so it can't split people. That defeats the point of the stage, and it can't feed stage 4 (sleeping out) or stage 5 (couples apart).
