// Run setup. See docs/designs/barn_spike.md, file 17.
import { keyedShuffle, randomCast } from "./castgen";
import { num, type Content } from "./content";
import { rand } from "./rng";
import { emptyToday } from "./step";
import type { CastFlavour, Colonist, Id, Pair, PairKey, SiteId, State } from "./types";
import { pairKey } from "./types";

const SIZE = 8;

function crewsFor(rule: "standard" | "triangle", seed: number): Record<SiteId, Id[]> {
  const ids = Array.from({ length: SIZE }, (_, i) => i);
  if (rule === "standard") {
    // Ports Python's fish[0::2], fish[1::2], wood[0::2], wood[1::2] after a shuffled cast order.
    const order = keyedShuffle(ids, seed, "crew-order");
    const fish = order.slice(0, 5);
    const wood = order.slice(5);
    const every = (list: Id[], start: number) => list.filter((_, k) => k % 2 === start);
    return { fish1: every(fish, 0), fish2: every(fish, 1), wood1: every(wood, 0), wood2: every(wood, 1) };
  }
  const others = keyedShuffle(ids.slice(3), seed, "crew-order");
  return { fish1: [0, 1, 2], fish2: others.slice(0, 2), wood1: others.slice(2, 4), wood2: others.slice(4) };
}

export function createRun(scenarioId: string, content: Content, seed: number, cast: CastFlavour = "random"): State {
  const scenario = content.scenarios.find((s) => s.id === scenarioId);
  if (!scenario) throw new Error(`unknown scenario ${scenarioId}`);
  const fixedNames = Object.values(scenario.names ?? {});
  const members = randomCast(seed, content, cast, fixedNames, SIZE);

  const colonists: Colonist[] = members.map((m, id) => ({
    id,
    name: scenario.names?.[id] ?? m.name,
    quoteKey: m.quoteKey,
    traits: m.traits,
    prefers: m.prefers,
    type: scenario.types?.[id] ?? m.type,
    likesType: scenario.likesType?.[id] ?? m.likesType,
    // Matches Python's rule that colonist i rests when (i + day) % 7 == 0.
    restDays: [(7 - (id % 7)) % 7],
    strain: 0,
    daysSinceRest: 0,
    shortStreak: 0,
    fullStreak: 0,
    noFoodStreak: 0,
    wetNights: 0,
    level: "normal",
    complained: false,
    benchedOn: null,
    partner: null,
    lastBreakup: null,
    mood: { word: "Content", kind: "none", target: null, templateKey: "mood.neutral", variant: 0, targetId: null, job: null },
  }));

  const roll = scenario.likesTypeRoll;
  if (roll) {
    const c = colonists[roll.id];
    if (c) c.likesType = rand(seed, "cast", 0, "likesTypeRoll", roll.id) < roll.p ? roll.yes : roll.no;
  }

  const pairs: Record<PairKey, Pair> = {};
  for (let a = 0; a < SIZE; a++) {
    for (let b = 0; b < SIZE; b++) {
      if (a !== b) pairs[pairKey(a, b)] = { grievance: 0, bond: 0, scar: 0, rejections: 0, flirted: false };
    }
  }
  for (const [a, b, bond] of scenario.partners ?? []) {
    const ca = colonists[a];
    const cb = colonists[b];
    if (!ca || !cb) throw new Error(`scenario ${scenarioId}: unknown partner`);
    ca.partner = b;
    cb.partner = a;
    (pairs[pairKey(a, b)] as Pair).bond = bond;
    (pairs[pairKey(b, a)] as Pair).bond = bond;
  }

  return {
    seed,
    scenario: scenarioId,
    cast,
    day: 0,
    food: num(content, "economy", "startFood"),
    wood: 0,
    stormDaysLeft: 0,
    stormDays: 0,
    rainDays: 0,
    wetNights: 0,
    starvation: "workers-first",
    crews: crewsFor(scenario.crewRule, seed),
    colonists,
    pairs,
    affairs: [],
    structures: [],
    shelters: [],
    today: emptyToday(),
    ended: null,
  };
}
