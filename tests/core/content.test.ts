import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RAW_CONTENT } from "../../src/content";
import { loadContent, withOverrides, type ContentFile } from "../../src/core/content";
import { checkRegistry } from "../../src/core/registry";
import "../../src/core/steps";
import { content } from "../helpers/state";

const dir = join(import.meta.dirname, "../fixtures/bad-content");

describe("content", () => {
  for (const name of readdirSync(dir)) {
    const [file, kind] = name.split(".") as [ContentFile, string];
    it(`rejects ${name} with an error naming ${file}.json`, () => {
      const bad = JSON.parse(readFileSync(join(dir, name), "utf8"));
      const load = () => {
        const c = loadContent({ ...RAW_CONTENT, [file]: bad });
        checkRegistry(c);
      };
      expect(load).toThrow(new RegExp(`${file}(\\.json)?`));
      if (kind === "missing-field") expect(load).toThrow(/hint/);
      if (kind === "missing-key") expect(load).toThrow(/digest\./);
    });
  }

  it("withOverrides changes only the named key", () => {
    const c = withOverrides(content, { "storm.chance": 0.5 });
    expect(c.tuning.storm).toEqual({ ...content.tuning.storm, chance: 0.5 });
    expect(c.tuning["work-output"]).toBe(content.tuning["work-output"]);
    expect(content.tuning.storm?.chance).toBe(0.1);
    expect(() => withOverrides(content, { "storm.nope": 1 })).toThrow(/unknown tuning key/);
  });
});
