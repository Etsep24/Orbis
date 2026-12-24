import React, { useEffect, useRef, useState } from "react";
import { useWorldState } from "../Map/useWorldState.js";
import { SAFE_BOTTOM, SAFE_LEFT, SAFE_RIGHT } from "../../runtime/mobileUi.js";
import {
  GAME_OPENING_EVENT,
  MAP_IDLE_EVENT,
  MAP_POLITIES_READY_EVENT,
  openingGameId,
  politiesReady,
  politiesSettled,
} from "../../runtime/mapReadiness.js";
import { useGameEntered } from "../../runtime/gameEntry.js";

// The screen a game opens under: the logo turning over a dark ground until the
// map has read the world, derived and drawn its borders and labels, and gone
// idle. Opening a game remounts the map and this UI (App.jsx keys both by the
// active game), so the hook starts fresh for every game. It comes up the moment
// the library starts opening a game (oh:game-opening, while the old UI is
// still mounted), stays until the polity layers are in for this game AND the
// map has gone idle since (runtime/mapReadiness.js stamps every mark with the
// game it was made for), and a hard ceiling makes sure a derivation that never
// answers cannot keep the player out.
//
// Nothing is opening until the player has opened a game (runtime/gameEntry.js):
// the page starts on the main menu with no map behind it, and this UI is
// mounted there all the same. So the wait starts when a game is entered, not
// when the hook mounts, and so does its ceiling: armed at mount, it would have
// run out under somebody who sat on the menu for a minute, and their first
// game would have opened with no cover at all.
const PHASES = {
  world: "Reading the world…",
  polities: "Drawing borders and labels…",
  settling: "Settling the map…",
  done: "",
};
export const LOADING_CEILING_MS = 60000;

export const useGameLoading = () => {
  const entered = useGameEntered();
  const { worldKnown } = useWorldState({ wait: !entered });
  const [phase, setPhase] = useState(() => (worldKnown && politiesSettled() ? "done" : "world"));
  // Which game is being opened: the open game's screen is still up while the
  // library opens another, and the music asks (GameUI/main.jsx reopening).
  const [opening, setOpening] = useState(openingGameId);
  const knownRef = useRef(worldKnown);
  useEffect(() => {
    knownRef.current = worldKnown;
  }, [worldKnown]);

  useEffect(() => {
    if (!entered) return undefined;
    let settled = false;
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const finish = () => {
      if (settled) return;
      settled = true;
      setPhase("done");
    };
    const check = () => {
      if (settled || !knownRef.current) return;
      if (politiesSettled()) finish();
      else if (politiesReady()) setPhase((current) => (current === "done" ? current : "settling"));
    };
    // The status line moves on its own after a moment; the world read is quick.
    // Armed on every opening, so a redraw (the globe switched) gets its own
    // ceiling rather than whatever was left of the first one's.
    const arm = () => {
      later(() => setPhase((current) => (current === "world" ? "polities" : current)), 1200);
      later(finish, LOADING_CEILING_MS);
    };
    const reopen = (event) => {
      setOpening(String(event?.detail?.gameId ?? openingGameId()));
      settled = false;
      timers.splice(0).forEach(clearTimeout);
      setPhase("world");
      arm();
      later(check, 0);
    };
    window.addEventListener(MAP_POLITIES_READY_EVENT, check);
    window.addEventListener(MAP_IDLE_EVENT, check);
    window.addEventListener(GAME_OPENING_EVENT, reopen);
    arm();
    // Deferred so signals that already fired are handled like live ones.
    later(check, 0);
    return () => {
      window.removeEventListener(MAP_POLITIES_READY_EVENT, check);
      window.removeEventListener(MAP_IDLE_EVENT, check);
      window.removeEventListener(GAME_OPENING_EVENT, reopen);
      timers.forEach(clearTimeout);
    };
  }, [entered]);

  // The world store hydrating is a signal too: a stock map is ready the moment
  // it is known to be one.
  useEffect(() => {
    if (!entered || !worldKnown || phase === "done") return undefined;
    const timer = setTimeout(() => {
      if (politiesSettled()) setPhase("done");
      else if (politiesReady()) setPhase((current) => (current === "done" ? current : "settling"));
    }, 0);
    return () => clearTimeout(timer);
  }, [entered, phase, worldKnown]);

  // Before a game is entered there is no map to wait for. (The cover is up all
  // the same between a press of Play and the game landing: GameUI/main.jsx
  // `awaitingGame`.)
  return { active: entered && phase !== "done", phase, opening };
};

// The card image the library shows for a scenario with no cover of its own
// (libraryBar.jsx DEFAULT_SCENARIO_COVER): the screen keeps the same shape
// whether or not the scenario brought a picture.
const DEFAULT_COVER = "/scenario-placeholder.webp";
const textShadow = "0 2px 14px rgba(0,0,0,0.7)";

const PHASE_PROGRESS = {
  world: 28,
  polities: 64,
  settling: 90,
  done: 100,
};

// The scenario's cover, full bleed, with a sleek floating dock card displaying
// the game identity, active loading phase, animated progress track, and ORBIS emblem.
export const GameLoadingScreen = ({ gameName = "", scenarioName = "", countryName = "", coverUrl = "", phase = "world" }) => {
  const pct = PHASE_PROGRESS[phase] ?? 28;
  return (
    <div
      className="oh-loading-screen"
      role="status"
      aria-live="polite"
      style={{
        background: "#090b0f",
        color: "#f4f5f7",
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif',
        inset: 0,
        overflow: "hidden",
        position: "fixed",
        // Above the settings workspace portal (2147483000): the globe is switched
        // from Settings → Map, and the redraw screen has to cover that too.
        zIndex: 2147483200,
      }}
    >
      <style>{`
        @keyframes orbisGlSpin { to { transform: rotate(360deg); } }
        @keyframes orbisGlPulse { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }
        @keyframes orbisGlZoom { from { transform: scale(1); } to { transform: scale(1.05); } }
        @media (prefers-reduced-motion: reduce) {
          .orbis-gl-spin, .orbis-gl-pulse, .orbis-gl-bg { animation: none !important; }
        }
      `}</style>
      <div
        aria-hidden="true"
        className="orbis-gl-bg"
        style={{
          animation: "orbisGlZoom 14s ease-in-out infinite alternate",
          background: `url("${String(coverUrl || DEFAULT_COVER).replaceAll('"', "%22")}") center/cover no-repeat, `
            + `url("${DEFAULT_COVER}") center/cover no-repeat #090b0f`,
          inset: "-2%",
          position: "absolute",
        }}
      />
      <div
        aria-hidden="true"
        style={{
          background: "rgba(8, 10, 14, 0.44)",
          inset: 0,
          pointerEvents: "none",
          position: "absolute",
        }}
      />
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          left: `calc(1.25rem + ${SAFE_LEFT})`,
          right: `calc(1.25rem + ${SAFE_RIGHT})`,
          bottom: `calc(1.25rem + ${SAFE_BOTTOM})`,
          position: "absolute",
        }}
      >
        <div
          style={{
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
            background: "rgba(13, 16, 22, 0.88)",
            border: "1px solid rgba(255, 255, 255, 0.11)",
            borderRadius: "18px",
            borderTop: "2px solid rgba(230, 184, 76, 0.78)",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.58)",
            display: "flex",
            flexDirection: "column",
            gap: "0.9rem",
            maxWidth: "60rem",
            padding: "1.15rem 1.4rem",
            width: "100%",
          }}
        >
          <div style={{ alignItems: "center", display: "flex", gap: "1rem", justifyContent: "space-between" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ alignItems: "center", display: "flex", gap: "0.45rem", marginBottom: "0.25rem" }}>
                <span
                  className="orbis-gl-pulse"
                  style={{
                    animation: "orbisGlPulse 1.4s ease-in-out infinite",
                    background: "#e6b84c",
                    borderRadius: "50%",
                    display: "inline-block",
                    height: "7px",
                    width: "7px",
                  }}
                />
                <span style={{ color: "#e6b84c", fontSize: "0.64rem", fontWeight: 800, letterSpacing: "0.24em", textTransform: "uppercase" }}>
                  ORBIS
                </span>
              </div>
              <div style={{ fontSize: "1.35rem", fontWeight: 800, letterSpacing: "-0.02em", textShadow, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {gameName || scenarioName || "ORBIS"}
              </div>
              {(scenarioName || countryName) && (
                <div style={{ color: "rgba(244,245,247,0.68)", fontSize: "0.84rem", marginTop: "0.2rem", textShadow }}>
                  {[scenarioName, countryName].filter(Boolean).join(" · ")}
                </div>
              )}
            </div>
            <div style={{ alignItems: "center", display: "flex", flexShrink: 0, height: "3.6rem", justifyContent: "center", position: "relative", width: "3.6rem" }}>
              <div
                className="orbis-gl-spin"
                style={{
                  animation: "orbisGlSpin 2.6s linear infinite",
                  border: "1.5px solid rgba(230, 184, 76, 0.22)",
                  borderRadius: "50%",
                  borderTopColor: "#e6b84c",
                  inset: "-3px",
                  position: "absolute",
                }}
              />
              <img src="/logo.svg" alt="ORBIS" style={{ borderRadius: "50%", height: "3.15rem", width: "3.15rem" }} />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
            <div style={{ background: "rgba(255,255,255,0.09)", borderRadius: "999px", height: "5px", overflow: "hidden", position: "relative" }}>
              <div
                style={{
                  background: "#e6b84c",
                  borderRadius: "999px",
                  height: "100%",
                  transition: "width 0.6s cubic-bezier(0.22, 1, 0.36, 1)",
                  width: `${pct}%`,
                }}
              />
            </div>
            <div style={{ alignItems: "center", display: "flex", justifyContent: "space-between", gap: "1rem" }}>
              <span style={{ color: "rgba(244,245,247,0.66)", fontSize: "0.7rem", fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                {PHASES[phase] ?? PHASES.world}
              </span>
              <span style={{ color: "#f7ecd0", fontSize: "0.72rem", fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>
                {pct}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GameLoadingScreen;
