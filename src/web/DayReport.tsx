// The left side: the day just played, which the game treats as "now". Everything here is a report; nothing is editable.
import type { PlayerView } from "../core/playerView";
import type { Id } from "../core/types";
import { ColonistName } from "./ColonistName";
import { content, ui, WEEKDAYS } from "./text";
import { WeatherBadge } from "./WeatherBadge";

const placeName = (id: string) =>
  content.places.find((p) => p.id === id)?.name ?? id;
const jobName = (id: string) =>
  content.jobs.find((j) => j.id === id)?.name ?? id;

/** "Thursday · Day 4": the day just played. Day 1 is a Monday; day 0 is the landing. */
export function dayTitle(day: number): string {
  if (day === 0) return ui("arrival");
  return `${WEEKDAYS[(day - 1) % 7]} · ${ui("day")} ${day}`;
}

export function DayReport({
  view,
  onOpen,
}: {
  view: PlayerView;
  onOpen: (who: Id) => void;
}) {
  const colonistOf = (i: Id) => view.colonists.find((c) => c.id === i);
  const nameOf = (i: Id) => colonistOf(i)?.name ?? `#${i}`;
  const played = view.day > 0;
  return (
    <section className="side now" aria-label={dayTitle(view.day)}>
      <h2 className="side-title">
        <span>{dayTitle(view.day)}</span>
        {played && <WeatherBadge storm={view.storm} rain={view.rain} />}
      </h2>
      {!played ? (
        <p className="dim">{ui("arrivalNote")}</p>
      ) : view.digest.length === 0 ? (
        <p className="dim">{ui("quietDay")}</p>
      ) : (
        <div className="digest">
          {view.digest.map((l, k) => (
            <p key={k}>{l}</p>
          ))}
        </div>
      )}
      <p className="status">
        {ui("stores")} {view.food} · {ui("wood")} {view.wood} / {view.woodGoal}
        {played && (
          <>
            {" "}
            · {view.storm ? ui("storm") : ui("calm")} ·{" "}
            {view.rain ? ui("rain") : ui("dry")}
          </>
        )}
      </p>
      {played && <Meals view={view} />}
      {played && (
        <>
          <div className="results">
            {view.sites.map((s) => {
              const present = new Set(s.present.map((p) => p.id));
              return (
                <div className="column site" key={s.id}>
                  {s.collected !== null && (
                    <p
                      className={`collected ${s.job}`}
                      title={`${ui("collected")} (${jobName(s.job)})`}
                    >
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
                    {s.crew.map((c) => (
                      <li key={c.id} className={present.has(c.id) ? "" : "dim"}>
                        <ColonistName
                          id={c.id}
                          name={c.name}
                          colonist={colonistOf(c.id)}
                          onOpen={onOpen}
                        />
                        {!present.has(c.id) && (
                          <span className="dim"> ({ui("away")})</span>
                        )}
                      </li>
                    ))}
                    {s.crew.length === 0 && <li className="dim">–</li>}
                  </ul>
                </div>
              );
            })}
          </div>
          <div className="elsewhere">
            <div>
              <h3>{ui("aroundCamp")}</h3>
              <ul>
                {view.aroundCamp.map((c) => (
                  <li key={c.id}>
                    <ColonistName
                      id={c.id}
                      name={nameOf(c.id)}
                      colonist={colonistOf(c.id)}
                      onOpen={onOpen}
                    />
                    : {placeName(c.spot)}
                  </li>
                ))}
                {view.aroundCamp.length === 0 && <li className="dim">–</li>}
              </ul>
            </div>
            <div>
              <h3>{ui("alone")}</h3>
              <ul>
                {view.alone.map((c) => (
                  <li key={c.id}>
                    <ColonistName
                      id={c.id}
                      name={nameOf(c.id)}
                      colonist={colonistOf(c.id)}
                      onOpen={onOpen}
                    />
                    : {jobName(c.job)} {ui("aloneSuffix")}
                  </li>
                ))}
                {view.alone.length === 0 && <li className="dim">–</li>}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

/** What the colony ate against what it needs, and where the fish went. */
function Meals({ view }: { view: PlayerView }) {
  const m = view.meals;
  const ate = m.eatenFresh + m.eatenStores;
  const short = ate < view.foodNeed;
  return (
    <div className="meals">
      <p className={short ? "short" : ""}>
        <strong>
          {ui("ate")} {ate} / {view.foodNeed}
        </strong>{" "}
        <span className="dim">
          ({m.eatenFresh} {ui("fromCatch")}, {m.eatenStores} {ui("fromStores")})
        </span>
      </p>
      <p className="dim">
        {ui("fresh")}: {ui("caught")} {m.caught} · {ui("dried")} {m.dried} ·{" "}
        {ui("spoiled")} {m.spoiled}
      </p>
    </div>
  );
}
