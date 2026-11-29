# Brainstorm Input: Proof-of-Concept Slice

* **Author:** DaveSauce
* **Date:** 2026-11-29
* **Status:** Step 1 (clarification) in progress. Not yet reviewed by Goldfish reviewers.

Context gathered before running `/egm:egm-brainstorm`. Source notes: [paper-notes.md](paper-notes.md).

## What we are brainstorming

The **proof-of-concept slice** only: the smallest playable build that shows the resource game and the hidden soap opera are one system. Everything else in the full vision goes into Non-Goals, listed as fully as possible.

## Full vision (context, not slice scope)

- Island colony, settlers with very limited supplies. Roughly 18th-century tech: shovels and tents, not computers and bulldozers. Not committed to the era.
- About 8 settlers to start. They may not be human (undecided; reasons not yet decided either).
- Resource management with indirect control. The player directs work, not individual characters.
- Characters are detailed and develop personalities, grudges and romances. The player cannot control these directly, only by limiting who spends time with whom.
- The relationship sim runs from the start. The player just can't see or act on it fully early on.
- Starts black and white, low resolution, simple menus. Resolution, color and menu detail increase as the game progresses.
- Late game: groups of characters stand in for the originals (like Seveneves, where individuals represent tribes after generations).
- Primary resources: fishing, mining, foraging, farming. Industry comes later.
- Land is randomly generated for each game.
- Failure state undecided. Leaning open-ended, with possible external stressors that can flatten a colony that isn't strong enough at certain stages. Concern: open-ended with no failure may be a weak experience; the soap opera might carry it.
- "Tethical" (tech + ethics): not unethically addictive, no harm to players, but monetized somehow. A store selling upgrades for in-game money ("bucks") is one idea; it is unresolved how that avoids paying to skip the resource pressure.
- Tech: TypeScript + React Native. Prove it on the web first; Mac, iPad and iPhone later.

## Answers from clarification so far

- **How the player senses the drama early:** a colony advisor writes a newspaper-style digest each morning or night, e.g. "7 fish harvested. Sally is avoiding Hector." It reports what happened, not why. The player has to stay curious about the why.
- **Main lever on relationships:** jobs and work crews. All characters interact somewhat, but two characters on fishing duty together interact much more. Other levers may come later.
- **Small-cast concern:** 8 characters may be too few for drama; may need more characters or fast reproduction.
- **How we'll know the slice works:** unclear. The author will play it a lot. Add a **headless simulator** to the first pass so different outcomes can be tested without a real player (many seeded runs, compare results).
- **Constraints:** solo, weekend project for fun, built with AI assistance ("vibe coding"). No deadline.
- **Non-human colonists:** undecided.

## Weak points raised so far (to carry into review)

1. A hidden soap opera can make the early game feel like a thinner version of existing colony sims. Mitigation so far: the advisor digest.
2. Physical separation is weak with 8 people in tents. Mitigation: work crews are the main lever.
3. A small cast needs each relationship to feel authored, not statistical.
4. A store selling upgrades may conflict with "tethical" if it lets players skip resource pressure.
5. An open-ended game and stressors that can end it pull against each other.
