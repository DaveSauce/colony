import { describe, expect, it } from "vitest";
import { DIGEST_LINES, digest } from "../../../src/core/digest";
import type { EventType } from "../../../src/core/types";
import { event } from "../../../src/core/write";
import { content, makeState } from "../../helpers/state";

describe("digest", () => {
  it("reports significant events only, in priority order, at most 6 lines", () => {
    const s = makeState();
    const types: EventType[] = ["recovered", "storm", "skip", "disabled", "barn", "disabled", "disabled", "disabled", "disabled"];
    const events = types.map((t, k) => event(3, t, t === "storm" || t === "barn" ? [] : [k % 8], "test"));
    const lines = digest(events, s, content);
    expect(lines).toHaveLength(DIGEST_LINES);
    const barn = content.text["digest.barn"] ?? [];
    expect(barn).toContain(lines[0]);
    for (const line of lines.slice(1)) expect(line).toMatch(/weak|collapsed/);
  });

  it("fills names from the colonists", () => {
    const s = makeState();
    const [line] = digest([event(1, "disabled", [2], "hunger-state")], s, content);
    expect(line).toContain(s.colonists[2]!.name);
  });
});
