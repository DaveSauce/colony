// The site board: crews, who is around camp, and who is working alone. See docs/designs/barn_spike.md, file 55.
import type { PlayerView } from "../core/playerView";
import type { Id, SiteId } from "../core/types";
import { content, ui } from "./text";

const placeName = (id: string) => content.places.find((p) => p.id === id)?.name ?? id;
const jobName = (id: string) => content.jobs.find((j) => j.id === id)?.name ?? id;

interface Props {
  view: PlayerView;
  /** The crews the player has set for tomorrow. */
  crews: Record<SiteId, Id[]>;
  onMove: (who: Id, to: SiteId) => void;
  onOpen: (who: Id) => void;
}

export function SiteBoard({ view, crews, onMove, onOpen }: Props) {
  const nameOf = (i: Id) => view.colonists.find((c) => c.id === i)?.name ?? `#${i}`;
  const locked = view.ended !== null;
  return (
    <section className="board">
      {view.sites.map((s) => {
        const present = new Set(s.present.map((p) => p.id));
        return (
          <div className="column" key={s.id}>
            <h3>
              {s.name} <span className="dim">({jobName(s.job)})</span>
            </h3>
            {s.debuffPct > 0 && (
              <p className="debuff">
                {ui("debuff")} {s.debuffPct.toFixed(0)}%
              </p>
            )}
            <ul>
              {crews[s.id].map((i) => (
                <li key={i} className={present.has(i) ? "" : "dim"}>
                  <button type="button" className="link" onClick={() => onOpen(i)}>
                    {nameOf(i)}
                  </button>{" "}
                  <select
                    aria-label={`${ui("moveTo")} (${nameOf(i)})`}
                    value={s.id}
                    disabled={locked}
                    onChange={(e) => onMove(i, e.target.value as SiteId)}
                  >
                    {view.sites.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
              {crews[s.id].length === 0 && <li className="dim">–</li>}
            </ul>
          </div>
        );
      })}
      <div className="column">
        <h3>{ui("aroundCamp")}</h3>
        <ul>
          {view.aroundCamp.map((c) => (
            <li key={c.id}>
              {c.name}: {placeName(c.spot)}
            </li>
          ))}
          {view.aroundCamp.length === 0 && <li className="dim">–</li>}
        </ul>
        <h3>{ui("alone")}</h3>
        <ul>
          {view.alone.map((c) => (
            <li key={c.id}>
              {c.name}: {jobName(c.job)} alone
            </li>
          ))}
          {view.alone.length === 0 && <li className="dim">–</li>}
        </ul>
      </div>
    </section>
  );
}
