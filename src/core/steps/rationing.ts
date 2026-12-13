// Step 5: rationing. See docs/designs/barn_spike.md, file 31. Favours come in stage 2.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { GameEvent, HungerLevel, Id, StepResult, Write } from "../types";
import { pairKey } from "../types";
import { colony, event, pair } from "../write";

const RULE = "ration";
declareRules("rationing", [RULE, "favour", "drying", "spoil"]);

const LEVEL_RANK: Record<HungerLevel, number> = { normal: 0, half: 1, disabled: 2 };

/** The starvation rule's order for the 1-food pass and the top-ups. */
export function starvationOrder(snap: Snapshot, ids: readonly Id[]): Id[] {
  const list = [...ids];
  if (snap.state.starvation === "hungriest-first") {
    return list.sort((a, b) => snap.colonist(b).shortStreak - snap.colonist(a).shortStreak || a - b);
  }
  const key = (i: Id) => [snap.working(i) ? 0 : 1, LEVEL_RANK[snap.colonist(i).level], i] as const;
  return list.sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2];
  });
}

export function rationingStep(snap: Snapshot): StepResult {
  const need = snap.num(RULE, "need");
  const greedAbove = snap.num(RULE, "greedAbove");
  // Today's fresh catch and the stores form one pool; fresh fish is eaten first.
  const caught = snap.state.today.catch;
  let food = snap.state.food + caught;
  const rations: Record<Id, number> = {};
  for (const i of snap.ids()) rations[i] = 0;

  const greedy = snap
    .ids()
    .filter((i) => snap.trait(i, "greed") > greedAbove)
    .sort((a, b) => snap.trait(b, "greed") - snap.trait(a, "greed") || a - b);
  for (const i of greedy) {
    if (food >= need) {
      rations[i] = need;
      food -= need;
    }
  }
  const others = starvationOrder(
    snap,
    snap.ids().filter((i) => !greedy.includes(i)),
  );
  for (const i of others) {
    if (food >= 1) {
      rations[i] = 1;
      food -= 1;
    }
  }
  for (const i of others) {
    if (rations[i] === 1 && food >= need - 1) {
      rations[i] = need;
      food -= need - 1;
    }
  }
  const eaten = snap.state.food + caught - food;
  const eatenFresh = Math.min(caught, eaten);
  const eatenStores = eaten - eatenFresh;
  // drying: leftover fish goes on the rack, up to its capacity; spoil: the rest goes bad overnight.
  const leftover = caught - eatenFresh;
  const dried = snap.built("rack") ? Math.min(leftover, snap.num("drying", "capacity")) : 0;
  const meals = { caught, eatenFresh, eatenStores, dried, spoiled: leftover - dried };
  const writes: Write[] = [colony("food", dried - eatenStores, RULE, "colony", "sum")];
  const events: GameEvent[] = [];
  // Local chain: the rations feed the favours. Favours move food between colonists, so the total eaten is unchanged.
  if (snap.stage >= 2) favours(snap, rations, writes, events);
  return { writes, events, today: { rations, meals } };
}

/**
 * favour: a fed colonist gives 1 food to a friend who came up short. A possible gift needs the giver holding a full
 * ration, the receiver holding less, and bond(giver, receiver) ≥ base − warmth·warmth(giver). Gifts are matched by
 * descending bond, ties by (giver, receiver); each giver gives once and each receiver receives once.
 */
function favours(snap: Snapshot, rations: Record<Id, number>, writes: Write[], events: GameEvent[]): void {
  const need = snap.num(RULE, "need");
  const gifts: { g: Id; r: Id; bond: number }[] = [];
  for (const [g, r] of snap.orderedPairs()) {
    const bond = snap.bond(g, r);
    if ((rations[g] ?? 0) >= need && (rations[r] ?? 0) < need && bond >= snap.num("favour", "base") - snap.num("favour", "warmth") * snap.trait(g, "warmth")) {
      gifts.push({ g, r, bond });
    }
  }
  gifts.sort((x, y) => y.bond - x.bond || x.g - y.g || x.r - y.r);
  const gave = new Set<Id>();
  const got = new Set<Id>();
  for (const { g, r, bond } of gifts) {
    if (gave.has(g) || got.has(r)) continue;
    gave.add(g);
    got.add(r);
    rations[g] = (rations[g] ?? 0) - 1;
    rations[r] = (rations[r] ?? 0) + 1;
    writes.push(
      pair(pairKey(r, g), "bond", snap.num("favour", "bond"), "favour", "sum"),
      pair(pairKey(r, g), "grievance", -snap.num("favour", "grievance"), "favour", "sum"),
    );
    events.push(event(snap.day, "favour", [g, r], "favour", { bond }));
  }
}
