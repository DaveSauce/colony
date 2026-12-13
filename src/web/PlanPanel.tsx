// The right side: plans for tomorrow. Everything editable lives here.
import type { PlayerView } from "../core/playerView";
import type {
  Id,
  SiteId,
  Starvation,
  StructureId,
  Weekday,
} from "../core/types";
import { ColonistName, MarkKey } from "./ColonistName";
import { content, ui, WEEKDAYS } from "./text";

const jobName = (id: string) =>
  content.jobs.find((j) => j.id === id)?.name ?? id;

interface Props {
  view: PlayerView;
  crews: Record<SiteId, Id[]>;
  restDays: Record<Id, Weekday[]>;
  starvation: Starvation;
  build: StructureId | null;
  onMove: (who: Id, to: SiteId) => void;
  onBuild: (s: StructureId | null) => void;
  onRest: (who: Id, day: Weekday) => void;
  onStarvation: (s: Starvation) => void;
  onNext: () => void;
  onOpen: (who: Id) => void;
}

export function PlanPanel(p: Props) {
  const { view } = p;
  const tomorrow = view.day % 7;
  const colonistOf = (i: Id) => view.colonists.find((c) => c.id === i);
  const nameOf = (i: Id) => colonistOf(i)?.name ?? `#${i}`;
  const resting = (i: Id) => p.restDays[i]?.includes(tomorrow) ?? false;
  const locked = view.ended !== null;
  return (
    <section className="side plan" aria-label={ui("tomorrow")}>
      <h2 className="side-title">
        {ui("tomorrow")} <span className="dim">({WEEKDAYS[tomorrow]})</span>
      </h2>

      <h3>{ui("crews")}</h3>
      <div className="crews">
        {view.sites.map((s) => (
          <div className="column" key={s.id}>
            <h4>
              {s.name} <span className="dim">({jobName(s.job)})</span>
            </h4>
            <ul>
              {p.crews[s.id].map((i) => (
                <li key={i} className={resting(i) ? "dim" : ""}>
                  <ColonistName
                    id={i}
                    name={nameOf(i)}
                    colonist={colonistOf(i)}
                    onOpen={p.onOpen}
                  />{" "}
                  {resting(i) && <span className="rests">{ui("resting")}</span>}{" "}
                  <select
                    aria-label={`${ui("moveTo")} (${nameOf(i)})`}
                    value={s.id}
                    disabled={locked}
                    onChange={(e) => p.onMove(i, e.target.value as SiteId)}
                  >
                    {view.sites.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
              {p.crews[s.id].length === 0 && <li className="dim">–</li>}
            </ul>
          </div>
        ))}
      </div>

      <fieldset className="camp">
        <legend>{ui("camp")}</legend>
        {view.structures.map((s) => (
          <div key={s.id} className="structure">
            <span>
              {ui(`structure.${s.id}`)}{" "}
              <span className="dim">
                ({s.cost} {ui("wood").toLowerCase()})
              </span>
            </span>{" "}
            {s.built ? (
              <span className="built">✓ {ui("built")}</span>
            ) : p.build === s.id ? (
              <>
                <strong>{ui("buildTomorrow")}</strong>{" "}
                <button type="button" onClick={() => p.onBuild(null)}>
                  {ui("cancel")}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={view.wood < s.cost || p.build !== null || locked}
                onClick={() => p.onBuild(s.id)}
              >
                {ui("build")}
              </button>
            )}
            <p className="dim hint">{ui(`structureHint.${s.id}`)}</p>
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend>{ui("starvation")}</legend>
        {(["workers-first", "hungriest-first"] as const).map((s) => (
          <label key={s}>
            <input
              type="radio"
              name="starvation"
              checked={p.starvation === s}
              onChange={() => p.onStarvation(s)}
            />{" "}
            {ui(`starvation.${s}`)}
          </label>
        ))}
      </fieldset>

      <div className="scroll">
        <table className="rest">
          <caption>{ui("restDays")}</caption>
          <thead>
            <tr>
              <th />
              {WEEKDAYS.map((d, k) => (
                <th
                  key={d}
                  className={k === tomorrow ? "today" : ""}
                  title={
                    k === tomorrow
                      ? `${d} (${ui("tomorrow").toLowerCase()})`
                      : d
                  }
                >
                  {d.slice(0, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.colonists.map((c) => (
              <tr key={c.id}>
                <th>
                  <ColonistName
                    id={c.id}
                    name={c.name}
                    colonist={c}
                    onOpen={p.onOpen}
                  />
                  {c.condition !== "fine" && c.condition !== "hungry" && (
                    <span className="dim cond">{c.condition}</span>
                  )}
                </th>
                {WEEKDAYS.map((d, k) => (
                  <td key={d} className={k === tomorrow ? "today" : ""}>
                    <input
                      type="checkbox"
                      aria-label={`${c.name} ${d}`}
                      checked={p.restDays[c.id]?.includes(k) ?? false}
                      onChange={() => p.onRest(c.id, k)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <MarkKey />
      <button
        type="button"
        className="primary next"
        onClick={p.onNext}
        disabled={locked}
      >
        {ui("nextDay")}
      </button>
    </section>
  );
}
