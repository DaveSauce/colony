import { describe, expect, it } from "vitest";
import { withOverrides } from "../../src/core/content";
import { replay } from "../../src/core/replay";
import { checkReplay, makeSave, parseSave } from "../../src/core/save";
import type { Orders } from "../../src/core/types";
import { playRun } from "../../src/runner/game";
import { content } from "../helpers/state";

/** A static-player run's orders, cut at `days`. */
function played(seed: number, days = Infinity) {
  const orders: Orders[] = [];
  playRun({ scenario: "triangle", cast: "random", player: "static" }, seed, content, (d) => {
    if (orders.length < days) orders.push(d.orders);
  });
  const run = { seed, scenario: "triangle", cast: "random" as const, orders };
  const { state, events } = replay(run, content);
  return { run, state, events };
}

describe("saves", () => {
  it("round-trips through JSON and replay to the same state and events", () => {
    const { run, state, events } = played(3, 40);
    const file = parseSave(JSON.stringify(makeSave(run, state, events)));
    const r = checkReplay(file, content);
    expect(r.kind).toBe("match");
    if (r.kind !== "match") return;
    expect(r.state).toEqual(state);
    expect(r.events).toEqual(events);
  });

  it("returns differs after a tuning change that alters the run", () => {
    const { run, state, events } = played(3, 40);
    const file = makeSave(run, state, events);
    expect(checkReplay(file, withOverrides(content, { "flirt.chance": 0.9 })).kind).toBe("differs");
  });

  it("returns endedEarly when the run now ends before the saved day", () => {
    const { run, state, events } = played(3, 40);
    const file = makeSave(run, state, events);
    const r = checkReplay(file, withOverrides(content, { "economy.startFood": 0 }));
    expect(r.kind).toBe("endedEarly");
  });

  it("rejects malformed files with a readable message", () => {
    expect(() => parseSave("{not json")).toThrow(/not valid JSON/);
    expect(() => parseSave({ format: 2 })).toThrow(/not a Colony run/);
    const { run, state, events } = played(3, 5);
    const bad = { ...makeSave(run, state, events), orders: [{ crews: { fish1: [-1] } }] };
    expect(() => parseSave(bad)).toThrow(/orders/);
  });

  it("reports a replay that throws as an error", () => {
    const { run, state, events } = played(3, 5);
    const file = { ...makeSave(run, state, events), scenario: "no-such-scenario" };
    expect(checkReplay(file, content).kind).toBe("error");
  });
});
