// The React app: new run, play, saves and the end screen. See docs/designs/barn_spike.md, file 53.
// App is the one web file that holds the State; every component it renders gets PlayerView or RevealView output.
import { lazy, Suspense, useMemo, useState } from "react";
import { createRun } from "../core/init";
import { playerView } from "../core/playerView";
import type { RunRecord } from "../core/replay";
import { revealView } from "../core/revealView";
import { checkReplay, makeSave, type SaveFile } from "../core/save";
import { step } from "../core/step";
import type {
  GameEvent,
  Id,
  Orders,
  SiteId,
  Starvation,
  State,
  StructureId,
  Weekday,
} from "../core/types";
import { SITE_IDS } from "../core/types";
import { ColonistProfile } from "./ColonistProfile";
import { DayReport } from "./DayReport";
import { EndScreen } from "./EndScreen";
import { NewRun } from "./NewRun";
import { PlanPanel } from "./PlanPanel";
import { SaveMenu } from "./SaveMenu";
import { isMuted, playStorm, setMuted } from "./sound";
import { autosave, discardSave, downloadSave, runKey } from "./storage";
import { content, ui } from "./text";

const WhyView = __DEV_TOOLS__ ? lazy(() => import("./dev/WhyView")) : null;

interface Game {
  run: RunRecord;
  state: State;
  events: GameEvent[];
}

interface Pending {
  crews: Record<SiteId, Id[]>;
  restDays: Record<Id, Weekday[]>;
  starvation: Starvation;
  /** A structure to build tomorrow morning, if any. */
  build: StructureId | null;
}

type Problem = {
  file: SaveFile;
  kind: "differs" | "endedEarly" | "error";
  message?: string;
  game?: Game;
};

function pendingFrom(state: State): Pending {
  return {
    crews: structuredClone(state.crews) as Record<SiteId, Id[]>,
    restDays: Object.fromEntries(
      state.colonists.map((c) => [c.id, [...c.restDays]]),
    ),
    starvation: state.starvation,
    build: null,
  };
}

/** Only what the player changed, so saves stay small. */
function ordersFrom(state: State, p: Pending): Orders {
  const orders: Orders = {};
  if (
    SITE_IDS.some(
      (s) => JSON.stringify(p.crews[s]) !== JSON.stringify(state.crews[s]),
    )
  )
    orders.crews = p.crews;
  const rest = Object.fromEntries(
    state.colonists
      .filter(
        (c) => JSON.stringify(p.restDays[c.id]) !== JSON.stringify(c.restDays),
      )
      .map((c) => [c.id, p.restDays[c.id] ?? []]),
  );
  if (Object.keys(rest).length) orders.restDays = rest;
  if (p.starvation !== state.starvation) orders.starvation = p.starvation;
  if (p.build !== null) orders.build = p.build;
  return orders;
}

function save(g: Game): SaveFile {
  const file = makeSave(g.run, g.state, g.events);
  autosave(file, g.state.ended);
  return file;
}

export function App() {
  const [game, setGame] = useState<Game | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [open, setOpen] = useState<Id | null>(null);
  const [why, setWhy] = useState(false);
  const [menuKey, setMenuKey] = useState(0);
  const [muted, setMutedState] = useState(isMuted);

  const begin = (g: Game) => {
    setGame(g);
    setPending(pendingFrom(g.state));
    setProblem(null);
    setOpen(null);
  };
  const toMenu = () => {
    setGame(null);
    setPending(null);
    setProblem(null);
    setMenuKey((k) => k + 1);
  };

  const start = (scenario: string, seed: number) => {
    const g: Game = {
      run: { seed, scenario, cast: "random", orders: [] },
      state: createRun(scenario, content, seed),
      events: [],
    };
    save(g);
    begin(g);
  };

  const openFile = (file: SaveFile) => {
    const r = checkReplay(file, content);
    if (r.kind === "match")
      return begin({ run: file, state: r.state, events: r.events });
    if (r.kind === "error")
      return setProblem({ file, kind: "error", message: r.message });
    // Keep only the days the replay actually played.
    const played =
      r.state.day - createRun(file.scenario, content, file.seed, file.cast).day;
    const run = {
      seed: file.seed,
      scenario: file.scenario,
      cast: file.cast,
      orders: file.orders.slice(0, played),
    };
    setProblem({
      file,
      kind: r.kind,
      game: { run, state: r.state, events: r.events },
    });
  };

  const next = () => {
    if (!game || !pending) return;
    const orders = ordersFrom(game.state, pending);
    const r = step(game.state, orders, content, game.run.seed);
    const g: Game = {
      run: { ...game.run, orders: [...game.run.orders, orders] },
      state: r.state,
      events: [...game.events, ...r.events],
    };
    save(g);
    setGame(g);
    setPending(pendingFrom(r.state));
    // The day just played kept the boats ashore.
    if (r.state.today.stormy && r.state !== game.state) playStorm();
  };

  const view = useMemo(() => {
    if (!game) return null;
    const dayEvents = game.events.filter((e) => e.day === game.state.day - 1);
    return playerView(game.state, dayEvents, content);
  }, [game]);
  const reveal = useMemo(
    () =>
      game && game.state.ended !== null
        ? revealView(game.state, game.events, content)
        : null,
    [game],
  );

  if (problem) {
    return (
      <main>
        <h1>{ui("title")}</h1>
        <section className="panel">
          <h2>
            {problem.kind === "error" ? ui("loadError") : ui("replayWarning")}
          </h2>
          {problem.message && <p className="error">{problem.message}</p>}
          {problem.game && (
            <button
              type="button"
              className="primary"
              onClick={() => {
                save(problem.game!);
                begin(problem.game!);
              }}
            >
              {ui("replayNew")}
            </button>
          )}{" "}
          <button
            type="button"
            onClick={() => {
              discardSave(runKey(problem.file.scenario, problem.file.seed));
              toMenu();
            }}
          >
            {ui("discard")}
          </button>
        </section>
      </main>
    );
  }

  if (!game || !view || !pending) {
    return (
      <main>
        <h1>{ui("title")}</h1>
        <NewRun onStart={start} />
        <SaveMenu key={menuKey} onOpen={openFile} />
      </main>
    );
  }

  const profile =
    open === null ? undefined : view.colonists.find((c) => c.id === open);
  return (
    <main>
      <header className="top">
        <h1>{ui("title")}</h1>
        <span className="dim">
          {game.run.scenario} #{game.run.seed}
        </span>
        <button type="button" onClick={toMenu}>
          {ui("saves")}
        </button>
        <button
          type="button"
          aria-pressed={muted}
          onClick={() => {
            setMuted(!muted);
            setMutedState(!muted);
          }}
        >
          {muted ? ui("soundOff") : ui("soundOn")}
        </button>
        {WhyView && (
          <button type="button" onClick={() => setWhy((w) => !w)}>
            {ui("why")}
          </button>
        )}
      </header>
      {reveal ? (
        <>
          <DayReport view={view} onOpen={setOpen} />
          <EndScreen
            reveal={reveal}
            onNew={toMenu}
            onExport={() =>
              downloadSave(makeSave(game.run, game.state, game.events))
            }
          />
        </>
      ) : (
        <div className="layout">
          <DayReport view={view} onOpen={setOpen} />
          <PlanPanel
            view={view}
            crews={pending.crews}
            restDays={pending.restDays}
            starvation={pending.starvation}
            build={pending.build}
            onOpen={setOpen}
            onMove={(who, to) => {
              const crews = Object.fromEntries(
                SITE_IDS.map((s) => [
                  s,
                  pending.crews[s].filter((i) => i !== who),
                ]),
              ) as Record<SiteId, Id[]>;
              crews[to] = [...crews[to], who];
              setPending({ ...pending, crews });
            }}
            onBuild={(build) => setPending({ ...pending, build })}
            onStarvation={(starvation) =>
              setPending({ ...pending, starvation })
            }
            onRest={(who, day) => {
              const cur = pending.restDays[who] ?? [];
              const days = cur.includes(day)
                ? cur.filter((d) => d !== day)
                : [...cur, day].sort((a, b) => a - b);
              setPending({
                ...pending,
                restDays: { ...pending.restDays, [who]: days },
              });
            }}
            onNext={next}
          />
        </div>
      )}
      {profile && (
        <ColonistProfile colonist={profile} onClose={() => setOpen(null)} />
      )}
      {why && WhyView && (
        <Suspense fallback={null}>
          <WhyView state={game.state} events={game.events} />
        </Suspense>
      )}
    </main>
  );
}
