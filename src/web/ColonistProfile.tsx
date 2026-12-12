// A colonist's profile, opened by clicking their name. See docs/designs/barn_spike.md, file 57.
import type { PlayerView } from "../core/playerView";
import { ui, WEEKDAYS } from "./text";

export function ColonistProfile({ colonist, onClose }: { colonist: PlayerView["colonists"][number]; onClose: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-label={colonist.name} onClick={onClose}>
      <section className="panel profile" onClick={(e) => e.stopPropagation()}>
        <h2>{colonist.name}</h2>
        <p>
          <i>“{colonist.quote}”</i>
        </p>
        <p>
          {colonist.condition} · {colonist.moodWord}
        </p>
        <p>{colonist.moodLine}</p>
        <p>
          {ui("restDays")}: {colonist.restDays.length ? colonist.restDays.map((d) => WEEKDAYS[d]).join(", ") : "–"}
        </p>
        <button type="button" onClick={onClose}>
          {ui("close")}
        </button>
      </section>
    </div>
  );
}
