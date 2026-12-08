// Keyed, deterministic randomness. See docs/designs/barn_spike.md, "Randomness" and file 11.
// Each draw is a hash of its key, so adding a rule or reordering colonists never shifts another rule's dice.

export type Stream = "cast" | "weather" | "fish" | "social" | "player";

function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The murmur3 finalizer. */
function fmix32(x: number): number {
  let h = x >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

const prefixCache = new Map<string, number>();

/** A number in [0, 1) for this key. `a` and `b` are colonist IDs, −1 when unused. */
export function rand(
  seed: number,
  stream: Stream,
  day: number,
  ruleId: string,
  a = -1,
  b = -1,
  draw = 0,
): number {
  const prefix = `${stream}/${ruleId}`;
  let h = prefixCache.get(prefix);
  if (h === undefined) {
    h = fnv1a(prefix);
    prefixCache.set(prefix, h);
  }
  for (const x of [seed, day, a + 1, b + 1, draw]) {
    h = fmix32(h ^ Math.imul(x, 0x9e3779b1));
  }
  return (h >>> 0) / 4294967296;
}

export type Key = [seed: number, stream: Stream, day: number, ruleId: string, a?: number, b?: number, draw?: number];

/** A whole number from lo to hi, inclusive. */
export function randInt(lo: number, hi: number, ...key: Key): number {
  return lo + Math.floor(rand(...key) * (hi - lo + 1));
}

/** Stochastic rounding: floor(x), plus 1 with probability x − floor(x). Ports `sr()` from the Python model. */
export function sr(x: number, ...key: Key): number {
  const f = Math.floor(x);
  return f + (rand(...key) < x - f ? 1 : 0);
}

export function pick<T>(list: readonly T[], ...key: Key): T {
  if (list.length === 0) throw new Error("pick from an empty list");
  return list[Math.floor(rand(...key) * list.length)] as T;
}

/** FNV-1a over a string, as an unsigned 32-bit number. */
export function hashString(text: string): number {
  return fnv1a(text);
}
