// Resume, export and import saved runs. See docs/designs/barn_spike.md, file 59.
import { useRef, useState } from "react";
import type { SaveFile } from "../core/save";
import { discardSave, downloadSave, listSaves, loadSave, readUpload } from "./storage";
import { ui } from "./text";

interface Props {
  onOpen: (file: SaveFile) => void;
}

export function SaveMenu({ onOpen }: Props) {
  const [saves, setSaves] = useState(listSaves);
  const [error, setError] = useState<string | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const tryLoad = (key: string, then: (f: SaveFile) => void) => {
    try {
      then(loadSave(key));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <section className="panel">
      <h2>{ui("saves")}</h2>
      {error && <p className="error">{error}</p>}
      {saves.length === 0 && <p className="dim">{ui("noSaves")}</p>}
      <ul className="saves">
        {saves.map((s) => (
          <li key={s.key}>
            {s.scenario} #{s.seed}, {ui("day").toLowerCase()} {s.day}
            {s.ended ? ` (${s.ended})` : ""}{" "}
            <button type="button" onClick={() => tryLoad(s.key, onOpen)}>
              {ui("resume")}
            </button>{" "}
            <button type="button" onClick={() => tryLoad(s.key, downloadSave)}>
              {ui("export")}
            </button>{" "}
            <button
              type="button"
              onClick={() => {
                discardSave(s.key);
                setSaves(listSaves());
              }}
            >
              {ui("discard")}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => upload.current?.click()}>
        {ui("import")}
      </button>
      <input
        ref={upload}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            onOpen(await readUpload(f));
            setError(null);
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          }
        }}
      />
    </section>
  );
}
