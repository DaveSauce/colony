// Rest days, the starvation rule, colony status and "Next day". See docs/designs/barn_spike.md, file 56.
import type { PlayerView } from "../core/playerView";
import type { Id, Starvation, StructureId, Weekday } from "../core/types";
import { ColonistName } from "./ColonistName";
import { ui, WEEKDAYS } from "./text";

interface Props {
  view: PlayerView;
  restDays: Record<Id, Weekday[]>;
  starvation: Starvation;
  /** The structure queued for tomorrow, if any. */
  build: StructureId | null;
  onBuild: (s: StructureId | null) => void;
  onRest: (who: Id, day: Weekday) => void;
  onStarvation: (s: Starvation) => void;
  onNext: () => void;
  onOpen: (who: Id) => void;
}

export function OrdersPanel({
  view,
  restDays,
  starvation,
  build,
  onBuild,
  onRest,
  onStarvation,
  onNext,
  onOpen,
}: Props) {
  const tomorrow = view.day % 7;
  return (
    <section className="panel orders">
      <p>
        {ui("stores")} {view.food} · {ui("wood")} {view.wood} / {view.woodGoal} ·{" "}
        {view.storm ? ui("storm") : ui("calm")} · {view.rain ? ui("rain") : ui("dry")}
      </p>
      <Meals view={view} />
      <fieldset className="camp">
        <legend>{ui("camp")}</legend>
        {view.structures.map((s) => (
          <div key={s.id} className="structure">
            <span title={ui(`structureHint.${s.id}`)}>
              {ui(`structure.${s.id}`)} <span className="dim">({s.cost} {ui("wood").toLowerCase()})</span>
            </span>{" "}
            {s.built ? (
              <span className="built">✓ {ui("built")}</span>
            ) : build === s.id ? (
              <>
                <strong>{ui("buildTomorrow")}</strong>{" "}
                <button type="button" onClick={() => onBuild(null)}>
                  {ui("cancel")}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={view.wood < s.cost || build !== null || view.ended !== null}
                onClick={() => onBuild(s.id)}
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
              checked={starvation === s}
              onChange={() => onStarvation(s)}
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
                <th key={d} className={k === tomorrow ? "today" : ""} title={d}>
                  {d.slice(0, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.colonists.map((c) => (
              <tr key={c.id}>
                <th>
                  <ColonistName id={c.id} name={c.name} colonist={c} onOpen={onOpen} />
                  {/* Hunger shows on the name itself; this label is for what hunger has done to them. */}
                  {c.condition !== "fine" && c.condition !== "hungry" && (
                    <span className="dim cond">{c.condition}</span>
                  )}
                </th>
                {WEEKDAYS.map((d, k) => (
                  <td key={d}>
                    <input
                      type="checkbox"
                      aria-label={`${c.name} ${d}`}
                      checked={restDays[c.id]?.includes(k) ?? false}
                      onChange={() => onRest(c.id, k)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        className="primary"
        onClick={onNext}
        disabled={view.ended !== null}
      >
        {ui("nextDay")}
      </button>
    </section>
  );
}

/** Yesterday's food: what was eaten against what the colony needs, and where the fish went. */
function Meals({ view }: { view: PlayerView }) {
  const m = view.meals;
  const ate = m.eatenFresh + m.eatenStores;
  if (view.day === 0) return null;
  const short = ate < view.foodNeed;
  return (
    <div className="meals">
      <p className={short ? "short" : ""}>
        <strong>
          {ui("yesterday")}: {ui("ate")} {ate} / {view.foodNeed}
        </strong>{" "}
        <span className="dim">
          ({m.eatenFresh} {ui("fromCatch")}, {m.eatenStores} {ui("fromStores")})
        </span>
      </p>
      <p className="dim">
        {ui("fresh")}: {ui("caught")} {m.caught} · {ui("dried")} {m.dried} · {ui("spoiled")} {m.spoiled}
      </p>
    </div>
  );
}
