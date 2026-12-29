// Core types. See docs/designs/barn_spike.md, file 10.

/** A colonist's index, 0 to 7. */
export type Id = number;
export type SiteId = "fish1" | "fish2" | "wood1" | "wood2";
export type SpotId = "beach" | "woods" | "tent";
export type JobId = "fish" | "wood";
/** 0 to 6, `day % 7`. */
export type Weekday = number;
export type StructureId = "rack" | "shelter";
export const STRUCTURE_IDS: readonly StructureId[] = ["rack", "shelter"];
export type CastFlavour = "random" | "quick-tempered" | "gentle";
export type Starvation = "workers-first" | "hungriest-first";
export type Ended = null | "barn" | "perished" | "timeout";
export type HungerLevel = "normal" | "half" | "disabled";
export type TraitId =
  | "grit"
  | "diligence"
  | "greed"
  | "temper"
  | "forgiveness"
  | "warmth"
  | "jealousy"
  | "infidelity"
  | "morality";

export const SITE_IDS: readonly SiteId[] = ["fish1", "fish2", "wood1", "wood2"];
export const TRAIT_IDS: readonly TraitId[] = [
  "grit",
  "diligence",
  "greed",
  "temper",
  "forgiveness",
  "warmth",
  "jealousy",
  "infidelity",
  "morality",
];

/** `${from}|${to}` for an ordered pair. */
export type PairKey = `${number}|${number}`;
export const pairKey = (a: Id, b: Id): PairKey => `${a}|${b}`;
/** Unordered key, lower ID first. */
export const unorderedKey = (a: Id, b: Id): PairKey => (a < b ? pairKey(a, b) : pairKey(b, a));

export type MoodKind = "none" | "strain" | "grievance" | "bond" | "heartbroken";

export interface Mood {
  word: string;
  kind: MoodKind;
  /** What the line is about, for deciding when it changes: a colonist ID, or for strain the sub-kind and job. */
  target: string | null;
  templateKey: string;
  variant: number;
  /** The colonist the line names, if any. */
  targetId: Id | null;
  /** The job the line names, if any. */
  job: JobId | null;
}

export interface Colonist {
  id: Id;
  name: string;
  quoteKey: string;
  traits: Record<TraitId, number>;
  prefers: JobId | null;
  type: number;
  likesType: number;
  restDays: Weekday[];
  strain: number;
  daysSinceRest: number;
  shortStreak: number;
  fullStreak: number;
  noFoodStreak: number;
  /** Rainy nights this colonist spent at the fire, for the end screen. */
  wetNights: number;
  level: HungerLevel;
  complained: boolean;
  benchedOn: number | null;
  partner: Id | null;
  lastBreakup: { day: number; ex: Id } | null;
  mood: Mood;
}

export interface Pair {
  grievance: number;
  bond: number;
  scar: number;
  rejections: number;
  flirted: boolean;
}

export type Whereabouts =
  | { kind: "site"; site: SiteId }
  | { kind: "spot"; spot: SpotId }
  | { kind: "alone"; job: JobId }
  | { kind: "disabled" };

/**
 * The day's meeting points, where colonists can affect each other. See docs/designs/movement.md. In stage 1 only
 * work and rest have any effect; the others are recorded but weigh 0.
 */
export const SETTING_IDS = ["work", "breakfast", "dinner", "night", "rest"] as const;
export type SettingId = (typeof SETTING_IDS)[number];
/** Where a grudge or friendship gain came from: a setting, or "other" (hunger and covering, which need no meeting). */
export type GainKey = SettingId | "other";
export const GAIN_KEYS: readonly GainKey[] = [...SETTING_IDS, "other"];
export interface Gain {
  grudge: number;
  friendship: number;
}
export function emptyGains(): Record<GainKey, Gain> {
  return Object.fromEntries(GAIN_KEYS.map((k) => [k, { grudge: 0, friendship: 0 }])) as Record<GainKey, Gain>;
}

export interface Meals {
  caught: number;
  eatenFresh: number;
  eatenStores: number;
  dried: number;
  spoiled: number;
}

export interface Today {
  stormy: boolean;
  /** Rain falls on every storm day, and on some other days too. */
  rainy: boolean;
  /** Fish caught, food eaten (fresh first), fish dried into stores, and fish that spoiled. */
  meals: Meals;
  whereabouts: Record<Id, Whereabouts>;
  output: Record<Id, number>;
  catch: number;
  debuff: Record<SiteId, number>;
  rations: Record<Id, number>;
  skipped: Id[];
  resting: Id[];
  /** Who was together today, per setting: groups of two or more, each sorted by id. Written by attendance. */
  meetings: Record<SettingId, Id[][]>;
  /** Grudge and friendship gained today in the pressures step, by where it came from. See docs/designs/movement.md. */
  gains: Record<GainKey, Gain>;
}

export interface State {
  seed: number;
  scenario: string;
  cast: CastFlavour;
  day: number;
  /** Stable food: the starting stores plus dried fish. Fresh fish is only in `today.catch`, and spoils overnight. */
  food: number;
  wood: number;
  stormDaysLeft: number;
  /** Run tallies for the end screen: storm days (no fishing), rainy days, and wet nights spent without a shelter. */
  stormDays: number;
  rainDays: number;
  wetNights: number;
  /** The rack, once built. Shelters are kept in `shelters`. */
  structures: StructureId[];
  /** One list per built shelter: who sleeps there. Anyone in no list sleeps at the fire. See docs/designs/movement.md. */
  shelters: Id[][];
  starvation: Starvation;
  crews: Record<SiteId, Id[]>;
  colonists: Colonist[];
  pairs: Record<PairKey, Pair>;
  affairs: PairKey[];
  today: Today;
  ended: Ended;
}

export interface Orders {
  crews?: Record<SiteId, Id[]>;
  restDays?: Record<Id, Weekday[]>;
  starvation?: Starvation;
  /** Spend wood on a camp structure. Shelters may be built more than once; the rack only once. */
  build?: StructureId;
  /** Where colonists sleep from tonight: a shelter's index, or null for the fire. Applied after today's build. */
  sleep?: Record<Id, number | null>;
}

export type Path =
  | { colony: "food" | "wood" | "stormDaysLeft" | "stormDays" | "rainDays" | "wetNights" | "starvation" | "ended" }
  | { colonist: Id; key: keyof Colonist }
  | { pair: PairKey; key: keyof Pair }
  | { crews: SiteId }
  | { affairs: true }
  | { structures: true }
  | { shelters: true };

export type Combine = "sum" | "same" | "max" | "insert" | "remove";

export interface Write {
  path: Path;
  value: unknown;
  rule: string;
  /** The canonical key of the colonist or pair the write was computed for. */
  subject: string;
  combine: Combine;
}

export const EVENT_TYPES = [
  "storm",
  "skip",
  "disobey",
  "cold",
  "argue",
  "fight",
  "refuse",
  "favour",
  "flirt_ok",
  "rejected",
  "harass",
  "couple",
  "affair",
  "discovered",
  "breakup",
  "jealous",
  "complaint",
  "surly",
  "disabled",
  "recovered",
  "built",
  "barn",
  "perished",
  "timeout",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** The event types the digest reports, in its priority order. */
export const SIGNIFICANT: readonly EventType[] = [
  "barn",
  "perished",
  "timeout",
  "disabled",
  "fight",
  "refuse",
  "discovered",
  "breakup",
  "harass",
  "couple",
  "built",
  "storm",
  "recovered",
  "surly",
];

export interface GameEvent {
  day: number;
  type: EventType;
  actors: Id[];
  job?: JobId;
  /** The structure, for `built` events. */
  what?: StructureId;
  rule: string;
  cause: Record<string, number>;
  significant: boolean;
}

export interface StepResult {
  writes: Write[];
  events: GameEvent[];
  /** Fields of `today` this step fills in. `today` is rebuilt every day and read only by later steps. */
  today?: Partial<Today>;
}
