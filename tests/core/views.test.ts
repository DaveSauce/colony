import { describe, expect, it } from "vitest";
import { playerView } from "../../src/core/playerView";
import { revealView, TIMELINE_TYPES } from "../../src/core/revealView";
import { replay } from "../../src/core/replay";
import type { Orders } from "../../src/core/types";
import { playRun } from "../../src/runner/game";
import { content, makeState } from "../helpers/state";

const STEMS = ["grit", "dilig", "greed", "temper", "forgiv", "warm", "jealous", "infidel", "moral", "strain", "grievance"];
const HIDDEN_FIELDS = ["traits", "prefers", "likesType", "type", "strain", "grievance", "bond", "pairs", "partner"];

function keysDeep(x: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(x)) x.forEach((y) => keysDeep(y, out));
  else if (x && typeof x === "object") {
    for (const [k, v] of Object.entries(x)) {
      out.add(k);
      keysDeep(v, out);
    }
  }
  return out;
}

describe("views", () => {
  it("playerView carries no trait, preference, attraction or pressure field", () => {
    const keys = keysDeep(playerView(makeState(), [], content));
    for (const f of HIDDEN_FIELDS) expect(keys.has(f), f).toBe(false);
  });

  it("play-time text names no trait or pressure", () => {
    for (const [key, variants] of Object.entries(content.text)) {
      if (key.startsWith("reveal.")) continue;
      for (const v of variants) for (const stem of STEMS) expect(v.toLowerCase().includes(stem), `${key}: "${v}" contains ${stem}`).toBe(false);
    }
  });

  it("revealView throws before the run ends", () => {
    expect(() => revealView(makeState(), [], content)).toThrow(/not ended/);
  });

  it("revealView, at the end, shows traits, preferences, attraction and a timeline with causes", () => {
    const orders: Orders[] = [];
    playRun({ scenario: "triangle", cast: "random", player: "static" }, 7, content, (d) => orders.push(d.orders));
    const { state, events } = replay({ seed: 7, scenario: "triangle", cast: "random", orders }, content);
    const r = revealView(state, events, content);
    expect(r.ended).toBe(state.ended);
    expect(r.colonists).toHaveLength(8);
    expect(r.colonists[0]!.traits.temper).toBe(state.colonists[0]!.traits.temper);
    expect(r.timeline.length).toBeGreaterThan(0);
    expect(r.timeline.every((t) => TIMELINE_TYPES.includes(t.type))).toBe(true);
    expect(r.timeline.some((t) => /\d/.test(t.line) && t.line.includes("("))).toBe(true);
    expect(r.timeline.every((t) => !t.line.includes("{"))).toBe(true);
  });
});
