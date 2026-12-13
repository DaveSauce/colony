// Core types. See docs/designs/barn_spike.md, file 10.

/** A colonist's index, 0 to 7. */
export type Id = number;
export type SiteId = "fish1" | "fish2" | "wood1" | "wood2";
export type SpotId = "beach" | "woods" | "tent";
export type JobId = "fish" | "wood";
/** 0 to 6, `day % 7`. */
export type Weekday = number;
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

export interface Today {
  stormy: boolean;
  whereabouts: Record<Id, Whereabouts>;
  output: Record<Id, number>;
  catch: number;
  debuff: Record<SiteId, number>;
  rations: Record<Id, number>;
  skipped: Id[];
  resting: Id[];
}

export interface State {
  seed: number;
  scenario: string;
  cast: CastFlavour;
  day: number;
  food: number;
  wood: number;
  stormDaysLeft: number;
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
}

export type Path =
  | { colony: "food" | "wood" | "stormDaysLeft" | "starvation" | "ended" }
  | { colonist: Id; key: keyof Colonist }
  | { pair: PairKey; key: keyof Pair }
  | { crews: SiteId }
  | { affairs: true };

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
  "disabled",
  "recovered",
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
  "storm",
  "recovered",
];

export interface GameEvent {
  day: number;
  type: EventType;
  actors: Id[];
  job?: JobId;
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
