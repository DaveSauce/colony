// The morning digest. See docs/designs/barn_spike.md, file 57.
import type { PlayerView } from "../core/playerView";
import { ui, WEEKDAYS } from "./text";

export function Digest({ view }: { view: PlayerView }) {
  return (
    <section className="panel digest">
      <h2>
        {ui("day")} {view.day} ({WEEKDAYS[view.day % 7]}) · {ui("digest")}
      </h2>
      {view.digest.length === 0 ? <p className="dim">{ui("quietDay")}</p> : view.digest.map((l, k) => <p key={k}>{l}</p>)}
    </section>
  );
}
