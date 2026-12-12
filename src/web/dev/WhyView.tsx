// The developer "why" view: hidden state and the full event log. Left out of production builds.
// See docs/designs/barn_spike.md, file 60.
import { useState } from "react";
import type { GameEvent, State } from "../../core/types";
import { TRAIT_IDS } from "../../core/types";

const f = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(2));

export default function WhyView({ state, events }: { state: State; events: GameEvent[] }) {
  const [who, setWho] = useState("");
  const [rule, setRule] = useState("");
  const [day, setDay] = useState("");
  const name = (i: number) => state.colonists[i]?.name ?? `#${i}`;
  const pairs = Object.entries(state.pairs)
    .filter(([, p]) => p.grievance > 0.05 || p.bond > 0.05 || p.scar > 0)
    .sort(([, a], [, b]) => b.grievance - a.grievance);
  const shown = events.filter(
    (e) =>
      (who === "" || e.actors.includes(Number(who))) && (rule === "" || e.rule.includes(rule) || e.type.includes(rule)) && (day === "" || e.day === Number(day)),
  );
  return (
    <section className="panel why">
      <h2>Why (developer view)</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th />
              {TRAIT_IDS.map((t) => (
                <th key={t}>{t}</th>
              ))}
              <th>strain</th>
              <th>partner</th>
              <th>prefers</th>
            </tr>
          </thead>
          <tbody>
            {state.colonists.map((c) => (
              <tr key={c.id}>
                <th>{c.name}</th>
                {TRAIT_IDS.map((t) => (
                  <td key={t}>{f(c.traits[t])}</td>
                ))}
                <td>{f(c.strain)}</td>
                <td>{c.partner === null ? "–" : name(c.partner)}</td>
                <td>{c.prefers ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Pairs (a → b), by grievance</h3>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>pair</th>
              <th>grievance</th>
              <th>bond</th>
              <th>scar</th>
              <th>rejections</th>
            </tr>
          </thead>
          <tbody>
            {pairs.map(([k, p]) => {
              const [a, b] = k.split("|").map(Number) as [number, number];
              return (
                <tr key={k}>
                  <td>
                    {name(a)} → {name(b)}
                  </td>
                  <td>{f(p.grievance)}</td>
                  <td>{f(p.bond)}</td>
                  <td>{f(p.scar)}</td>
                  <td>{p.rejections}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h3>Events</h3>
      <p>
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="colonist">
          <option value="">anyone</option>
          {state.colonists.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>{" "}
        <input placeholder="rule or type" value={rule} onChange={(e) => setRule(e.target.value)} size={12} />{" "}
        <input placeholder="day" value={day} onChange={(e) => setDay(e.target.value)} size={4} />
      </p>
      <ol className="events">
        {shown
          .slice(-300)
          .reverse()
          .map((e, k) => (
            <li key={k}>
              d{e.day} {e.type} {e.actors.map(name).join(" → ")} [{e.rule}]{" "}
              <span className="dim">
                {Object.entries(e.cause)
                  .map(([c, v]) => `${c} ${f(v)}`)
                  .join(", ")}
              </span>
            </li>
          ))}
      </ol>
    </section>
  );
}
