// Mood selection: the strongest pressure above its floor picks the line. See docs/designs/barn_spike.md,
// "Mood lines (strongest pressure wins)" and file 20.
import type { Snapshot } from "./snapshot";
import type { Id, JobId, Mood, MoodKind } from "./types";

const RULE = "mood-line";
const KIND_ORDER: Record<string, number> = { grievance: 0, strain: 1, bond: 2 };

interface Candidate {
  kind: Exclude<MoodKind, "none" | "heartbroken">;
  value: number;
  targetId: Id | null;
}

/** Word table: the word, and the word when Surly. */
const WORDS: Record<string, [string, string]> = {
  "mood.neutral": ["Content", "Surly"],
  "mood.strain.job": ["Fed up", "Surly"],
  "mood.strain.hungry": ["Hungry", "Surly"],
  "mood.strain.tired": ["Tired", "Surly"],
  "mood.strain.general": ["Worn out", "Surly"],
  "mood.grievance": ["Sore", "Surly"],
  "mood.bond.partner": ["In love", "In love"],
  "mood.bond.friend": ["Fond", "Fond"],
  "mood.heartbroken": ["Heartbroken", "Heartbroken"],
};

export const MOOD_TEMPLATE_KEYS: readonly string[] = Object.keys(WORDS);

/** The line colonist i would show today, before the "keep it until it changes" rule. */
function choose(snap: Snapshot, i: Id): Omit<Mood, "word" | "variant"> {
  const c = snap.colonist(i);
  if (c.lastBreakup !== null && snap.day - c.lastBreakup.day < 7) {
    return { kind: "heartbroken", target: String(c.lastBreakup.ex), templateKey: "mood.heartbroken", targetId: c.lastBreakup.ex, job: null };
  }
  const others = snap.ids().filter((o) => o !== i).sort((a, b) => a - b);
  const candidates: Candidate[] = [];
  if (c.strain > snap.num(RULE, "strain")) candidates.push({ kind: "strain", value: c.strain, targetId: null });
  let grudge: Id | null = null;
  for (const o of others) if (grudge === null || snap.g(i, o) > snap.g(i, grudge)) grudge = o;
  if (grudge !== null && snap.g(i, grudge) > snap.num(RULE, "grievance")) {
    candidates.push({ kind: "grievance", value: snap.g(i, grudge), targetId: grudge });
  }
  let friend: Id | null = c.partner;
  if (friend === null) for (const o of others) if (friend === null || snap.bond(i, o) > snap.bond(i, friend)) friend = o;
  if (friend !== null && snap.bond(i, friend) > snap.num(RULE, "bond")) {
    candidates.push({ kind: "bond", value: snap.bond(i, friend), targetId: friend });
  }
  candidates.sort(
    (a, b) => b.value - a.value || (KIND_ORDER[a.kind] ?? 0) - (KIND_ORDER[b.kind] ?? 0) || (a.targetId ?? -1) - (b.targetId ?? -1),
  );
  const top = candidates[0];
  if (!top) return { kind: "none", target: null, templateKey: "mood.neutral", targetId: null, job: null };
  if (top.kind === "grievance") return { kind: "grievance", target: String(top.targetId), templateKey: "mood.grievance", targetId: top.targetId, job: null };
  if (top.kind === "bond") {
    const sub = c.partner !== null ? "partner" : "friend";
    return { kind: "bond", target: `${sub}:${top.targetId}`, templateKey: `mood.bond.${sub}`, targetId: top.targetId, job: null };
  }
  // Strain: name the disliked job once a complaint has been shown, then hunger, then tiredness, then weariness.
  const job: JobId | null = snap.jobToday(i);
  const need = snap.num("ration", "need");
  let sub: "job" | "hungry" | "tired" | "general" = "general";
  if (c.complained && job !== null && snap.dislikes(i, job)) sub = "job";
  else if ((snap.state.today.rations[i] ?? 0) < need) sub = "hungry";
  else if (c.daysSinceRest > snap.num("strain-no-rest", "days")) sub = "tired";
  return {
    kind: "strain",
    target: sub === "job" ? `job:${job}` : sub,
    templateKey: `mood.strain.${sub}`,
    targetId: null,
    job: sub === "job" ? job : null,
  };
}

/**
 * The mood colonist i ends the day with. The line is kept until its kind or target changes, or the colonist is in a
 * significant event today; a new variant is drawn only when the line changes. The word follows today's Surly state.
 */
export function pickMood(snap: Snapshot, i: Id): Mood {
  const c = snap.colonist(i);
  const next = choose(snap, i);
  const inEvent = snap.dayEvents.some((e) => e.significant && e.actors.includes(i));
  const same = next.kind === c.mood.kind && next.target === c.mood.target && !inEvent;
  const words = WORDS[next.templateKey] ?? ["Content", "Surly"];
  const word = snap.isSurly(i) ? words[1] : words[0];
  if (same) return { ...c.mood, word };
  const variants = snap.content.text[next.templateKey]?.length ?? 1;
  const variant = Math.floor(snap.rand("social", RULE, i) * variants);
  return { ...next, word, variant };
}
