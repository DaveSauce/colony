// Autosaves in localStorage, plus export and import. See docs/designs/barn_spike.md, file 59.
import { parseSave, type SaveFile } from "../core/save";

const INDEX = "colony.runs";

export interface SaveEntry {
  key: string;
  scenario: string;
  seed: number;
  day: number;
  ended: string | null;
  savedAt: number;
}

export const runKey = (scenario: string, seed: number) => `colony.run.${scenario}.${seed}`;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage is full, blocked or private: the run still plays, it just isn't saved.
  }
}

/** The saved runs, newest first. */
export function listSaves(): SaveEntry[] {
  try {
    const raw = read(INDEX);
    const list = raw ? (JSON.parse(raw) as SaveEntry[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function autosave(file: SaveFile, ended: string | null): void {
  const key = runKey(file.scenario, file.seed);
  write(key, JSON.stringify(file));
  const entry: SaveEntry = { key, scenario: file.scenario, seed: file.seed, day: file.fingerprint.day, ended, savedAt: Date.now() };
  write(INDEX, JSON.stringify([entry, ...listSaves().filter((e) => e.key !== key)]));
}

/** Reads a saved run; throws a readable error if it is missing or bad. */
export function loadSave(key: string): SaveFile {
  const raw = read(key);
  if (raw === null) throw new Error("This save is no longer in the browser's storage.");
  return parseSave(raw);
}

export function discardSave(key: string): void {
  write(key, null);
  write(INDEX, JSON.stringify(listSaves().filter((e) => e.key !== key)));
}

export function downloadSave(file: SaveFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `colony-run-${file.seed}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function readUpload(f: File): Promise<SaveFile> {
  return parseSave(await f.text());
}
