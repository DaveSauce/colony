// The end of a run: outcome, score and the full reveal. See docs/designs/barn_spike.md, file 58.
import type { RevealView } from "../core/revealView";
import { ui } from "./text";

const pct = (x: number) => x.toFixed(2);

export function EndScreen({ reveal, onNew, onExport }: { reveal: RevealView; onNew: () => void; onExport: () => void }) {
  const s = reveal.score;
  return (
    <section className="panel end">
      <h2>{ui(`outcome.${reveal.ended}`)}</h2>
      <p>
        {ui("day")} {reveal.day} · {ui("score")} {s.total.toFixed(1)}
        {reveal.ended === "barn" && (
          <span className="dim">
            {" "}
            (speed {s.parts.speed.toFixed(1)}, food {s.parts.food.toFixed(1)}, happy {s.parts.happy.toFixed(1)})
          </span>
        )}
      </p>
      <p className="weather">
        {ui("weather")}: {reveal.weather.stormDays} {ui("stormDays")} · {reveal.weather.rainDays} {ui("rainDays")} ·{" "}
        {reveal.weather.wetNights} {ui("wetNights")}
      </p>
      <h3>{ui("reveal")}</h3>
      <div className="scroll">
        <table className="traits">
          <thead>
            <tr>
              <th />
              {reveal.traits.map((t) => (
                <th key={t.id} title={t.hint}>
                  {t.label}
                </th>
              ))}
              <th>{ui("prefers")}</th>
              <th>{ui("attraction")}</th>
            </tr>
          </thead>
          <tbody>
            {reveal.colonists.map((c) => (
              <tr key={c.id}>
                <th>{c.name}</th>
                {reveal.traits.map((t) => (
                  <td key={t.id}>{pct(c.traits[t.id])}</td>
                ))}
                <td>{c.prefers}</td>
                <td>
                  is {c.type}, likes {c.likesType}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        {reveal.colonists.map((c) => (
          <li key={c.id}>{c.standout}</li>
        ))}
      </ul>
      <h3>{ui("timeline")}</h3>
      <ol className="timeline">
        {reveal.timeline.map((t, k) => (
          <li key={k}>{t.line}</li>
        ))}
      </ol>
      <button type="button" className="primary" onClick={onNew}>
        {ui("newRun")}
      </button>{" "}
      <button type="button" onClick={onExport}>
        {ui("export")}
      </button>
    </section>
  );
}
