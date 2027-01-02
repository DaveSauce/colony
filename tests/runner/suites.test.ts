// Item suites: run options, the morale metric and the suite filter. See docs/designs/movement.md, stage 3A.
import { describe, expect, it } from "vitest";
import { playerView } from "../../src/core/playerView";
import type { Id } from "../../src/core/types";
import { event } from "../../src/core/write";
import type { RunSummary } from "../../src/runner/game";
import { MORALE_DAYS, playRun } from "../../src/runner/game";
import { evenSleep, type Player } from "../../src/runner/players";
import { metric, runSchema, suiteTargets, TARGETS } from "../../src/runner/targets";
import { content, makeState } from "../helpers/state";
import { withOverrides } from "../../src/core/content";

const ALL: Id[] = [0, 1, 2, 3, 4, 5, 6, 7];
const summary = (surly: number, colonistDays: number) => ({ earlySurly: { surly, colonistDays } }) as RunSummary;

describe("earlySurlyShare", () => {
  it("is the per-run percent of colonist-days spent Surly, averaged over runs", () => {
    // A full 60-day run at 48 of 480, and a run that ended on day 10 at 40 of 80.
    expect(metric("earlySurlyShare", [summary(48, 480), summary(40, 80)])).toBeCloseTo((10 + 50) / 2);
  });

  it("counts the first MORALE_DAYS days of a real run, all 8 colonists each day", () => {
    const s = playRun({ scenario: "standard", cast: "random", player: "detective" }, 1, content).summary;
    expect(s.day).toBeGreaterThan(MORALE_DAYS);
    expect(s.earlySurly.colonistDays).toBe(8 * MORALE_DAYS);
    expect(s.earlySurly.surly).toBeLessThanOrEqual(s.surlyDays);
  });
});

describe("run options", () => {
  const base = { scenario: "standard", cast: "random", player: "detective", seeds: [0, 1] };

  it("accept per-run tuning and the detective's sleep policy", () => {
    expect(runSchema.parse({ ...base, sleep: "even", tuning: { "build.shelter": 0 } }).sleep).toBe("even");
  });

  it("match each sleep policy to its player", () => {
    expect(() => runSchema.parse({ ...base, player: "static", sleep: "even" })).toThrow(/sleep:/);
    expect(() => runSchema.parse({ ...base, sleep: "feelings" })).toThrow(/sleep:/);
    expect(() => runSchema.parse({ ...base, player: "oracle", sleep: "clues" })).toThrow(/sleep:/);
    expect(runSchema.parse({ ...base, player: "oracle", sleep: "even" }).sleep).toBe("even");
  });

  it("give the oracle the even control", () => {
    const free = withOverrides(content, { "build.shelter": 0, "build.shelterAfter": 0 });
    const run = (sleep: "even" | "feelings") =>
      playRun({ scenario: "standard", cast: "random", player: "oracle", builds: ["shelter", "shelter"], sleep }, 1, free).state.shelters;
    expect(run("even").map((s) => s.length)).toEqual([4, 4]);
    expect(run("even")).not.toEqual(run("feelings"));
  });

  it("free shelters go up on days 0 and 1", () => {
    const free = withOverrides(content, { "build.shelter": 0, "build.shelterAfter": 0 });
    const built: number[] = [];
    playRun({ scenario: "standard", cast: "random", player: "detective", builds: ["shelter", "shelter"], sleep: "even" }, 1, free, (d) => {
      // The record's view is the evening after the day, so the day the orders ran is one before it.
      if (d.orders.build === "shelter") built.push(d.view.day - 1);
    });
    expect(built).toEqual([0, 1]);
  });
});

describe("evenSleep", () => {
  it("splits 8 into 4 and 4 by id the day after a new shelter, ignoring a named pair", () => {
    const none: Player = () => ({});
    const view = playerView(makeState((x) => (x.shelters = [ALL, []])), [event(0, "fight", [0, 2], "fight")], content);
    const o = evenSleep(none)(view, { shelterCount: 1 }, 1);
    // Alternating fill: 0, 2, 4, 6 stay; 1, 3, 5, 7 move. The named pair 0 and 2 stays together.
    expect(o.sleep).toEqual({ 1: 1, 3: 1, 5: 1, 7: 1 });
    expect(evenSleep(none)(view, { shelterCount: 2 }, 1).sleep).toBeUndefined();
  });
});

describe("suites", () => {
  it("group the shelter gates", () => {
    expect(suiteTargets(TARGETS, "shelter-effect").map((t) => t.id)).toEqual(["shelter-less-crowding-lifts-morale", "shelter-sleeping-apart-lifts-morale", "shelter-sleeping-apart-works"]);
    expect(suiteTargets(TARGETS, "shelter-cost").map((t) => t.id)).toEqual(["shelter-first-price", "shelter-second-price"]);
  });
});
