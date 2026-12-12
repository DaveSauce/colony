import { describe, expect, it } from "vitest";
import type { GameEvent } from "../../src/core/types";
import { label } from "../../src/runner/labeler";

const ev = (type: string, ...actors: number[]): GameEvent => ({ day: 1, type, actors, rule: "test", values: {} }) as unknown as GameEvent;

describe("labeler (Sally 0, Hector 1, Rachel 2)", () => {
  it("labels each bucket", () => {
    expect(label([])).toBe("content");
    expect(label([ev("argue", 0, 1), ev("cold", 2, 0)])).toBe("everyday friction");
    expect(label([ev("jealous", 0, 2), ev("fight", 2, 0)])).toBe("jealousy, acting out");
    expect(label([ev("affair", 1, 2)])).toBe("affair");
    expect(label([ev("harass", 2, 1)])).toBe("harassment");
    expect(label([ev("rejected", 1, 2), ev("fight", 0, 1)])).toBe("rejected flirt, then fight/breakup");
    expect(label([ev("flirt_ok", 0, 1)])).toBe("other");
  });
  it("applies precedence: affair beats harassment beats jealousy", () => {
    expect(label([ev("jealous", 0, 2), ev("fight", 0, 2), ev("harass", 1, 2), ev("affair", 1, 2)])).toBe("affair");
    expect(label([ev("jealous", 0, 2), ev("fight", 0, 2), ev("harass", 1, 2)])).toBe("harassment");
  });
  it("ignores couples, favours and events outside the triangle", () => {
    expect(label([ev("couple", 0, 1), ev("favour", 0, 1), ev("fight", 3, 4), ev("argue", 0, 5)])).toBe("content");
  });
  it("needs a Sally–Rachel clash before jealousy counts", () => {
    expect(label([ev("jealous", 0, 2)])).toBe("other");
  });
});
