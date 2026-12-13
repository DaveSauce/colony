// The day's weather as a small round icon, like a weather app's: sun, rain cloud, or storm cloud with lightning.
// A storm always brings rain and stops all fishing. See ui.weather.* in text.json.
import { ui } from "./text";

export type Sky = "sunny" | "rain" | "storm";

export function skyOf(storm: boolean, rain: boolean): Sky {
  return storm ? "storm" : rain ? "rain" : "sunny";
}

function Sun() {
  const rays = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g>
      {rays.map((a) => (
        <line
          key={a}
          x1="24"
          y1="5"
          x2="24"
          y2="10"
          stroke="#f5a700"
          strokeWidth="2.5"
          strokeLinecap="round"
          transform={`rotate(${a} 24 24)`}
        />
      ))}
      <circle cx="24" cy="24" r="9.5" fill="#ffc21a" stroke="#f5a700" strokeWidth="1.5" />
    </g>
  );
}

/** A cloud across the upper half of the badge. */
function Cloud({ fill }: { fill: string }) {
  return (
    <path
      transform="translate(-7 -6) scale(1.3)"
      d="M14 27a6 6 0 0 1 1.2-11.9A8 8 0 0 1 30.6 13a6.5 6.5 0 0 1 3.9 12.4c-.5.9-1.5 1.6-2.7 1.6H14z"
      fill={fill}
    />
  );
}

function Drops({ color }: { color: string }) {
  return (
    <g stroke={color} strokeWidth="2.2" strokeLinecap="round">
      <line x1="16" y1="33" x2="14.5" y2="37" />
      <line x1="24" y1="33" x2="22.5" y2="37" />
      <line x1="32" y1="33" x2="30.5" y2="37" />
      <line x1="20" y1="39" x2="18.5" y2="43" />
      <line x1="28" y1="39" x2="26.5" y2="43" />
    </g>
  );
}

export function WeatherBadge({ storm, rain }: { storm: boolean; rain: boolean }) {
  const sky = skyOf(storm, rain);
  const label = ui(`weather.${sky}`);
  return (
    <span className={`weather-badge ${sky}`} role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        {sky === "sunny" && <Sun />}
        {sky === "rain" && (
          <>
            <Drops color="#3b8ef0" />
            <Cloud fill="#a9b4c0" />
          </>
        )}
        {sky === "storm" && (
          <>
            <Drops color="#7fb3ff" />
            <Cloud fill="#6c7684" />
            <path d="M26 22l-6 11h5l-2.5 10 8.5-13.5h-5l2.5-7.5z" fill="#ffd21f" stroke="#c99a00" strokeWidth="0.8" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </span>
  );
}
