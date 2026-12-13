// Content loading. One zod schema per JSON file. See docs/designs/barn_spike.md, file 12.
import { z } from "zod";
import { EVENT_TYPES, SIGNIFICANT, STRUCTURE_IDS, TRAIT_IDS } from "./types";

const traitSchema = z.object({
  id: z.enum(TRAIT_IDS as [string, ...string[]]),
  label: z.string().min(1),
  range: z.tuple([z.number(), z.number()]),
  hint: z.string().min(1),
});

const tuningValue = z.union([z.number(), z.tuple([z.number(), z.number()])]);
const tuningSchema = z.record(z.string(), z.record(z.string(), tuningValue));

const jobsSchema = z.array(z.object({ id: z.enum(["fish", "wood"]), name: z.string().min(1) }));
const sitesSchema = z.array(
  z.object({
    id: z.enum(["fish1", "fish2", "wood1", "wood2"]),
    name: z.string().min(1),
    job: z.enum(["fish", "wood"]),
  }),
);
const placesSchema = z.array(z.object({ id: z.enum(["beach", "woods", "tent"]), name: z.string().min(1) }));
const namesSchema = z.array(z.string().min(1)).min(40);

const typeNum = z.number().int().min(1).max(4);
const scenarioSchema = z.object({
  id: z.string().min(1),
  names: z.record(z.string(), z.string()).optional(),
  types: z.record(z.string(), typeNum).optional(),
  likesType: z.record(z.string(), typeNum).optional(),
  likesTypeRoll: z.object({ id: z.number().int(), p: z.number(), yes: typeNum, no: typeNum }).optional(),
  partners: z.array(z.tuple([z.number().int(), z.number().int(), z.number()])).optional(),
  crewRule: z.enum(["standard", "triangle"]),
});
const scenariosSchema = z.array(scenarioSchema).min(1);

/** Template keys every text file must have. */
export const REQUIRED_TEXT_KEYS: readonly string[] = [
  ...SIGNIFICANT.map((t) => `digest.${t}`),
  ...TRAIT_IDS.flatMap((t) => [`quote.${t}.high`, `quote.${t}.low`]),
  "mood.neutral",
  "mood.strain.job",
  "mood.strain.hungry",
  "mood.strain.tired",
  "mood.strain.general",
  "mood.grievance",
  "mood.bond.partner",
  "mood.bond.friend",
  "mood.heartbroken",
  ...EVENT_TYPES.map((t) => `reveal.${t}`),
  ...TRAIT_IDS.map((t) => `reveal.trait.${t}`),
  ...STRUCTURE_IDS.map((t) => `structure.${t}`),
];
const textSchema = z.record(z.string(), z.array(z.string().min(1)).min(1)).superRefine((text, ctx) => {
  for (const key of REQUIRED_TEXT_KEYS) {
    if (!(key in text)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "missing template key" });
  }
});

const SCHEMAS = {
  traits: z.array(traitSchema).length(TRAIT_IDS.length),
  tuning: tuningSchema,
  jobs: jobsSchema,
  sites: sitesSchema,
  places: placesSchema,
  names: namesSchema,
  scenarios: scenariosSchema,
  text: textSchema,
} as const;

export type ContentFile = keyof typeof SCHEMAS;
export type RawContent = Record<ContentFile, unknown>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type Tuning = z.infer<typeof tuningSchema>;

export interface Content {
  traits: z.infer<typeof SCHEMAS.traits>;
  tuning: Tuning;
  jobs: z.infer<typeof jobsSchema>;
  sites: z.infer<typeof sitesSchema>;
  places: z.infer<typeof placesSchema>;
  names: string[];
  scenarios: Scenario[];
  text: Record<string, string[]>;
}

/** Parses every content file. Throws an error naming the file and field of the first problem. */
export function loadContent(raw: RawContent): Content {
  const out: Record<string, unknown> = {};
  for (const file of Object.keys(SCHEMAS) as ContentFile[]) {
    const result = SCHEMAS[file].safeParse(raw[file]);
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue && issue.path.length > 0 ? issue.path.join(".") : "(root)";
      throw new Error(`${file}.json: ${field}: ${issue?.message ?? "invalid"}`);
    }
    out[file] = result.data;
  }
  return out as unknown as Content;
}

/** Reads one tuning number. Throws if the rule or key is missing, or the value is not a number. */
export function num(content: Content, rule: string, key: string): number {
  const v = content.tuning[rule]?.[key];
  if (typeof v !== "number") throw new Error(`tuning.json: ${rule}.${key} is missing or not a number`);
  return v;
}

/** Reads one tuning range. */
export function range(content: Content, rule: string, key: string): [number, number] {
  const v = content.tuning[rule]?.[key];
  if (!Array.isArray(v)) throw new Error(`tuning.json: ${rule}.${key} is missing or not a range`);
  return v;
}

/** Returns a copy of the content with some tuning numbers replaced. Each key is "ruleId.key" and must already exist. */
export function withOverrides(content: Content, overrides: Record<string, number>): Content {
  const tuning: Tuning = { ...content.tuning };
  for (const [path, value] of Object.entries(overrides)) {
    const dot = path.indexOf(".");
    const rule = path.slice(0, dot);
    const key = path.slice(dot + 1);
    const block = tuning[rule];
    if (dot < 1 || !block || !(key in block)) throw new Error(`unknown tuning key: ${path}`);
    if (typeof block[key] !== "number") throw new Error(`tuning key is not a number: ${path}`);
    tuning[rule] = { ...block, [key]: value };
  }
  return { ...content, tuning };
}
