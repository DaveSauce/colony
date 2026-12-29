// The save format. Storage itself lives in src/web. See docs/designs/barn_spike.md, file 25.
import { z } from "zod";
import type { Content } from "./content";
import { fingerprint, replay, type Fingerprint, type RunRecord } from "./replay";
import type { GameEvent, State } from "./types";
import { SITE_IDS } from "./types";

const ids = z.array(z.number().int().min(0));
const ordersSchema = z
  .object({
    crews: z.object(Object.fromEntries(SITE_IDS.map((s) => [s, ids])) as Record<(typeof SITE_IDS)[number], typeof ids>).strict().optional(),
    restDays: z.record(z.string(), z.array(z.number().int().min(0).max(6))).optional(),
    starvation: z.enum(["workers-first", "hungriest-first"]).optional(),
    build: z.enum(["rack", "shelter"]).optional(),
    sleep: z.record(z.string(), z.number().int().min(0).nullable()).optional(),
  })
  .strict();

export const saveSchema = z
  .object({
    format: z.literal(1),
    seed: z.number().int().min(0),
    scenario: z.string().min(1),
    cast: z.enum(["random", "quick-tempered", "gentle"]),
    orders: z.array(ordersSchema),
    fingerprint: z.object({ day: z.number(), food: z.number(), wood: z.number(), eventsHash: z.number() }).strict(),
  })
  .strict();

export interface SaveFile extends RunRecord {
  format: 1;
  fingerprint: Fingerprint;
}

export function makeSave(run: RunRecord, state: State, events: readonly GameEvent[]): SaveFile {
  return { format: 1, ...structuredClone(run), fingerprint: fingerprint(state, events) };
}

/** Parses a save, from a JSON string or an already-parsed value. Throws a readable error on a bad file. */
export function parseSave(json: unknown): SaveFile {
  let data = json;
  if (typeof json === "string") {
    try {
      data = JSON.parse(json);
    } catch {
      throw new Error("The save is not valid JSON.");
    }
  }
  const r = saveSchema.safeParse(data);
  if (!r.success) {
    const issue = r.error.issues[0];
    throw new Error(`The save is not a Colony run: ${issue ? `${issue.path.join(".") || "file"}: ${issue.message}` : "unknown problem"}.`);
  }
  return r.data as SaveFile;
}

export type ReplayCheck =
  | { kind: "match"; state: State; events: GameEvent[] }
  | { kind: "differs"; state: State; events: GameEvent[] }
  | { kind: "endedEarly"; day: number; state: State; events: GameEvent[] }
  | { kind: "error"; message: string };

/** Replays the orders and compares the result with the saved fingerprint. */
export function checkReplay(file: SaveFile, content: Content): ReplayCheck {
  try {
    const { state, events } = replay(file, content);
    const f = fingerprint(state, events);
    const want = file.fingerprint;
    if (state.day < want.day) return { kind: "endedEarly", day: state.day, state, events };
    if (f.day !== want.day || f.food !== want.food || f.wood !== want.wood || f.eventsHash !== want.eventsHash) {
      return { kind: "differs", state, events };
    }
    return { kind: "match", state, events };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : String(e) };
  }
}
