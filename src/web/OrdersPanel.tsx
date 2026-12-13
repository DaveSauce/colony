// Rest days, the starvation rule, colony status and "Next day". See docs/designs/barn_spike.md, file 56.
import type { PlayerView } from "../core/playerView";
import type { Id, Starvation, Weekday } from "../core/types";
import { ColonistName } from "./ColonistName";
import { ui, WEEKDAYS } from "./text";

interface Props {
  view: PlayerView;
  restDays: Record<Id, Weekday[]>;
  starvation: Starvation;
  onRest: (who: Id, day: Weekday) => void;
  onStarvation: (s: Starvation) => void;
  onNext: () => void;
  onOpen: (who: Id) => void;
}

export function OrdersPanel({
  view,
  restDays,
  starvation,
  onRest,
  onStarvation,
  onNext,
  onOpen,
}: Props) {
  const tomorrow = view.day % 7;
  return (
    <section className="panel orders">
      <p>
        {ui("food")} {view.food} · {ui("wood")} {view.wood} / {view.woodGoal} ·{" "}
        {view.storm ? ui("storm") : ui("calm")}
      </p>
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
