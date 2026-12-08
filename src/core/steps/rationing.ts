// Step 5: rationing. See docs/designs/barn_spike.md, file 31. Favours come in stage 2.
import { declareRules } from "../registry";
import type { Snapshot } from "../snapshot";
import type { HungerLevel, Id, StepResult } from "../types";
import { colony } from "../write";

const RULE = "ration";
declareRules("rationing", [RULE]);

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
  let food = snap.state.food;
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
  return {
    writes: [colony("food", food - snap.state.food, RULE, "colony", "sum")],
    events: [],
    today: { rations },
  };
}
