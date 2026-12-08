// Random casts. All draws come from the cast stream, with day 0. See docs/designs/barn_spike.md, file 18.
import type { Content } from "./content";
import { rand, randInt } from "./rng";
import type { CastFlavour, JobId, TraitId } from "./types";
import { TRAIT_IDS } from "./types";

export interface CastMember {
  name: string;
  traits: Record<TraitId, number>;
  prefers: JobId | null;
  type: number;
  likesType: number;
  quoteKey: string;
}

const r = (seed: number, rule: string, a: number, draw = 0) => rand(seed, "cast", 0, rule, a, -1, draw);

/** Sorts items by a keyed draw, so the order is random but fixed by the seed. */
export function keyedShuffle<T>(items: readonly T[], seed: number, rule: string): T[] {
  return items
    .map((item, k) => ({ item, k, x: r(seed, rule, k) }))
    .sort((p, q) => p.x - q.x || p.k - q.k)
    .map((p) => p.item);
}

export function randomCast(
  seed: number,
  content: Content,
  flavour: CastFlavour = "random",
  excludeNames: readonly string[] = [],
  size = 8,
): CastMember[] {
  const names = keyedShuffle(
    content.names.filter((n) => !excludeNames.includes(n)),
    seed,
    "names",
  );
  if (names.length < size) throw new Error("names.json has too few names");
  const cast: CastMember[] = [];
  for (let i = 0; i < size; i++) {
    const traits = {} as Record<TraitId, number>;
    TRAIT_IDS.forEach((t, k) => {
      traits[t] = r(seed, "trait", i, k);
    });
    if (flavour === "quick-tempered") {
      traits.temper = 0.6 + 0.4 * traits.temper;
      traits.forgiveness = 0.4 * traits.forgiveness;
      traits.warmth = 0.4 * traits.warmth;
    } else if (flavour === "gentle") {
      traits.temper = 0.4 * traits.temper;
      traits.forgiveness = 0.6 + 0.4 * traits.forgiveness;
      traits.warmth = 0.6 + 0.4 * traits.warmth;
    }
    const prefRoll = randInt(0, 2, seed, "cast", 0, "prefers", i);
    const prefers: JobId | null = prefRoll === 0 ? "fish" : prefRoll === 1 ? "wood" : null;
    let farthest: TraitId = "grit";
    for (const t of TRAIT_IDS) if (Math.abs(traits[t] - 0.5) > Math.abs(traits[farthest] - 0.5)) farthest = t;
    cast.push({
      name: names[i] as string,
      traits,
      prefers,
      type: randInt(1, 4, seed, "cast", 0, "type", i),
      likesType: randInt(1, 4, seed, "cast", 0, "likesType", i),
      quoteKey: `${farthest}.${traits[farthest] >= 0.5 ? "high" : "low"}`,
    });
  }
  return cast;
}
