// A colonist's name as a link to their profile, marked by how they are doing. See ui.starving and its neighbours in text.json.
// Every debuff is marked. The most urgent colours the background (collapsed grey, starving red, hungry yellow,
// weak orange, cold shoulder lavender, Surly light blue); the next one, if any, shows as a coloured underline.
// The tooltip lists them all, and MarkKey (under the rest table) shows the colours.
import type { PlayerView } from "../core/playerView";
import type { Id } from "../core/types";
import { ui } from "./text";

type Marked = Pick<PlayerView["colonists"][number], "meal" | "surly" | "coldShoulder" | "condition">;
type State = "disabled" | "starving" | "hungry" | "weak" | "cold" | "surly";

/** Every mark, most urgent first. */
const MARKS: readonly State[] = ["disabled", "starving", "hungry", "weak", "cold", "surly"];

/** The colonist's states, most urgent first. */
function statesOf(c: Marked | undefined): State[] {
  if (!c) return [];
  const out: State[] = [];
  if (c.condition === "disabled") out.push("disabled");
  if (c.meal === "none") out.push("starving");
  if (c.meal === "short") out.push("hungry");
  if (c.condition === "weak") out.push("weak");
  if (c.coldShoulder) out.push("cold");
  if (c.surly) out.push("surly");
  return out;
}

/** An empty plate between a fork and a knife. */
function EmptyPlate() {
  return (
    <svg className="plate" viewBox="0 0 24 16" width="18" height="12" aria-hidden="true">
      <circle cx="12" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="1" />
      <path d="M2 2v4M3.5 2v4M5 2v4M2 6h3M3.5 6v8" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <path d="M21 2c-1.5 1-1.5 5 0 6v6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

interface Props {
  id: Id;
  name: string;
  colonist: Marked | undefined;
  onOpen: (who: Id) => void;
}

export function ColonistName({ id, name, colonist, onOpen }: Props) {
  const states = statesOf(colonist);
  const [first, second] = states;
  const classes = ["link"];
  if (first) classes.push("mark", first);
  if (second) classes.push(`also-${second}`);
  const label = states.map((s) => ui(s)).join("; ");
  return (
    <button type="button" className={classes.join(" ")} title={label || undefined} onClick={() => onOpen(id)}>
      {(first === "starving" || first === "hungry") && <EmptyPlate />}
      {name}
      {label && <span className="sr-only"> ({label})</span>}
    </button>
  );
}

/** A key to the mark colours. */
export function MarkKey() {
  return (
    <p className="mark-key dim">
      {ui("marks")}:{" "}
      {MARKS.map((m) => (
        <span key={m} className={`link mark ${m}`} title={ui(m)}>
          {ui(`mark.${m}`)}
        </span>
      ))}
    </p>
  );
}
