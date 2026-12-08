import { describe, expect, it } from "vitest";
import { score } from "../../src/core/score";
import { content, makeState } from "../helpers/state";

describe("score", () => {
  it("scores a barn by speed, food left and happy colonists", () => {
    const s = makeState((x) => {
      x.ended = "barn";
      x.day = 20;
      x.food = 48;
      x.colonists[0]!.shortStreak = 1;
      x.colonists[1]!.level = "half";
    });
    // (150 − 2·20) + 5·48/24 + 10·6
    expect(score(s, content).total).toBe(110 + 10 + 60);
  });

  it("is 0 for a colony that perished or ran out of time", () => {
    expect(score(makeState((x) => (x.ended = "perished")), content).total).toBe(0);
    expect(score(makeState((x) => (x.ended = "timeout")), content).total).toBe(0);
  });
});
