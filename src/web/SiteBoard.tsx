// The site board: crews, who is around camp, and who is working alone. See docs/designs/barn_spike.md, file 55.
import type { PlayerView } from "../core/playerView";
import type { Id, SiteId } from "../core/types";
import { ColonistName } from "./ColonistName";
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
  const colonistOf = (i: Id) => view.colonists.find((c) => c.id === i);
  const locked = view.ended !== null;
  return (
    <section className="board">
      {view.sites.map((s) => {
        const present = new Set(s.present.map((p) => p.id));
        return (
          <div className="column site" key={s.id}>
            {s.collected !== null && (
              <p className={`collected ${s.job}`} title={`${ui("collected")} (${jobName(s.job)})`}>
                +{s.collected}
              </p>
            )}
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
                  <ColonistName id={i} name={nameOf(i)} colonist={colonistOf(i)} onOpen={onOpen} />{" "}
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
              <ColonistName id={c.id} name={c.name} colonist={colonistOf(c.id)} onOpen={onOpen} />: {placeName(c.spot)}
            </li>
          ))}
          {view.aroundCamp.length === 0 && <li className="dim">–</li>}
        </ul>
        <h3>{ui("alone")}</h3>
        <ul>
          {view.alone.map((c) => (
            <li key={c.id}>
              <ColonistName id={c.id} name={c.name} colonist={colonistOf(c.id)} onOpen={onOpen} />: {jobName(c.job)} alone
            </li>
          ))}
          {view.alone.length === 0 && <li className="dim">–</li>}
        </ul>
      </div>
    </section>
  );
}
