import { describe, expect, it } from "vitest";
import { makeState, runStep } from "../../helpers/state";

describe("end check", () => {
  it("perished beats barn on the same day", () => {
    const s = makeState((x) => {
      x.wood = 120;
      for (const c of x.colonists) c.level = "disabled";
    });
    const r = runStep("endcheck", s);
    expect(r.state.ended).toBe("perished");
    expect(r.events.map((e) => e.type)).toEqual(["perished"]);
  });
  it("ends with a barn at 200 wood", () => {
    expect(runStep("endcheck", makeState((x) => (x.wood = 200))).state.ended).toBe("barn");
    expect(runStep("endcheck", makeState((x) => (x.wood = 199))).state.ended).toBe(null);
  });
  it("times out on the last day", () => {
    expect(runStep("endcheck", makeState((x) => (x.day = 149))).state.ended).toBe("timeout");
    expect(runStep("endcheck", makeState((x) => (x.day = 148))).state.ended).toBe(null);
  });
});
