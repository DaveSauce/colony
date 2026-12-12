// The new-run screen. See docs/designs/barn_spike.md, file 54.
import { useState } from "react";
import { content, ui } from "./text";

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] ?? 0) % 1_000_000;
}

export function NewRun({ onStart }: { onStart: (scenario: string, seed: number) => void }) {
  const [scenario, setScenario] = useState("standard");
  const [seed, setSeed] = useState(String(randomSeed()));
  const valid = /^\d+$/.test(seed);
  return (
    <section className="panel">
      <h2>{ui("newRun")}</h2>
      <label>
        {ui("scenario")}{" "}
        <select value={scenario} onChange={(e) => setScenario(e.target.value)}>
          {content.scenarios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.id}
            </option>
          ))}
        </select>
      </label>
      <label>
        {ui("seed")} <input inputMode="numeric" value={seed} onChange={(e) => setSeed(e.target.value.trim())} size={9} />
      </label>
      <button type="button" onClick={() => setSeed(String(randomSeed()))}>
        {ui("reroll")}
      </button>
      <button type="button" disabled={!valid} onClick={() => onStart(scenario, Number(seed))}>
        {ui("start")}
      </button>
    </section>
  );
}
