/*! Open Historia — portions (loading-screen cycling + creator credit) © 2026 Nicholas Krol, AGPL-3.0-or-later (see LICENSE). */
import React, { useEffect, useState } from "react";
// Cinzel + EB Garamond from the bundle rather than Google Fonts: no request to
// Google on every start, and the right faces with no network.
import "../assets/fonts/fonts.css";
import { APP_HEIGHT, SAFE_BOTTOM, SAFE_LEFT, SAFE_RIGHT, SAFE_TOP } from "./mobileUi.js";
import { translateNow } from "./translator.js";
// Loading-screen artwork. The first is the original; the rest cycle in once the
// files exist in /public. Missing files are skipped (see the preload check), so
// the screen never flashes a broken image.
const LOADING_IMAGES = [
  "/loading_screen.jpg",
  "/loading_screen_2.jpg",
  "/loading_screen_3.jpg",
  "/loading_screen_4.jpg",
  "/loading_screen_5.webp",
];
const IMAGE_ROTATE_MS = 4500;

const formatBytes = (bytes) => {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 100 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

const StartupScreen = ({
  elapsedMs = 0,
  loadedBytes = 0,
  progress = 0,
  stage = "Warming world textures",
  steps = [],
  timeBudgetMs = 30_000,
  timedOut = false,
}) => {
  const activeStep = steps.find((s) => s.status === "active");
  const doneCount = steps.filter((s) => s.status === "done").length;

  // Only cycle through artwork that actually loads, so absent files are skipped
  // rather than flashing a broken background.
  // Show all artwork immediately, starting on a RANDOM one so short (warm-cache)
  // loads still surface the new images rather than always the first. Any file that
  // fails to load is pruned so it never shows a broken background.
  const [availableImages, setAvailableImages] = useState(LOADING_IMAGES);
  const [bgIndex, setBgIndex] = useState(() => Math.floor(Math.random() * LOADING_IMAGES.length));

  useEffect(() => {
    let cancelled = false;
    const ok = [];
    let pending = LOADING_IMAGES.length;
    for (const src of LOADING_IMAGES) {
      const img = new Image();
      const settle = (good) => {
        if (cancelled) return;
        if (good) ok.push(src);
        pending -= 1;
        if (pending === 0) {
          const loaded = LOADING_IMAGES.filter((s) => ok.includes(s));
          if (loaded.length) setAvailableImages(loaded);
        }
      };
      img.onload = () => settle(true);
      img.onerror = () => settle(false);
      img.src = src;
    }
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (availableImages.length <= 1) return undefined;
    const timer = setInterval(
      () => setBgIndex((i) => (i + 1) % availableImages.length),
      IMAGE_ROTATE_MS,
    );
    return () => clearInterval(timer);
  }, [availableImages]);

  const currentBg = bgIndex % availableImages.length;

  // In the player's language from the first frame the pack is in: looked up
  // here (translateNow), because the DOM translator leaves this screen alone
  // until it is gone. Each string whole, so the packs can hold it.
  const title = translateNow(timedOut ? "Continuing…" : "Preparing the World");
  const stepName = translateNow(activeStep ? activeStep.label : stage);
  const stepCounter = translateNow(`${doneCount} of ${steps.length} complete`);
  const cached = loadedBytes > 0 ? translateNow(`${formatBytes(loadedBytes)} cached so far`) : "";

  return (
    <>
    <style>{`
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

      .ss-shell {
        position: relative;
        width: 100vw;
        height: ${APP_HEIGHT};
        overflow: hidden;
        background: #090b0f;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
        color: #f4f5f7;
      }

      /* Cross-fading artwork layers with subtle slow drift */
      .ss-bg {
        position: absolute;
        inset: -2%;
        background-size: cover;
        background-position: center;
        opacity: 0;
        transform: scale(1.0);
        transition: opacity 1.4s ease-in-out;
        z-index: 0;
      }
      .ss-bg-active {
        animation: ssDrift 14s ease-in-out infinite alternate;
      }

      @keyframes ssDrift {
        from { transform: scale(1.0); }
        to   { transform: scale(1.06); }
      }

      /* Even dark matte scrim so the UI stays razor-sharp over any artwork */
      .ss-scrim {
        position: absolute;
        inset: 0;
        background: rgba(8, 10, 14, 0.42);
        pointer-events: none;
        z-index: 1;
      }

      /* Subtle architectural grid lines (flat, no gradient) */
      .ss-grid {
        position: absolute;
        inset: 0;
        opacity: 0.04;
        background-size: 64px 64px;
        pointer-events: none;
        z-index: 2;
      }

      /* Top brand pill */
      .ss-top-badge {
        position: absolute;
        top: calc(1.25rem + ${SAFE_TOP});
        left: calc(1.5rem + ${SAFE_LEFT});
        z-index: 8;
        display: inline-flex;
        align-items: center;
        gap: 0.55rem;
        padding: 0.42rem 0.85rem;
        border-radius: 999px;
        background: rgba(13, 16, 22, 0.78);
        border: 1px solid rgba(255, 255, 255, 0.1);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
      }

      .ss-top-badge-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #e6b84c;
        animation: ssDotPulse 1.6s ease-in-out infinite;
      }

      .ss-top-badge-text {
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: #f7ecd0;
      }

      /* Modern floating bottom dock card */
      .ss-hud-wrap {
        position: absolute;
        bottom: calc(1.25rem + ${SAFE_BOTTOM});
        left: calc(1.25rem + ${SAFE_LEFT});
        right: calc(1.25rem + ${SAFE_RIGHT});
        z-index: 10;
        display: flex;
        justify-content: center;
        pointer-events: none;
      }

      .ss-hud {
        width: min(64rem, 100%);
        pointer-events: auto;
        background: rgba(13, 16, 22, 0.88);
        border: 1px solid rgba(255, 255, 255, 0.11);
        border-top: 2px solid rgba(230, 184, 76, 0.75);
        border-radius: 18px;
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
        padding: 1.25rem 1.5rem 1.15rem;
        display: flex;
        flex-direction: column;
        gap: 0.95rem;
        animation: ssHudIn 0.55s cubic-bezier(0.16, 1, 0.3, 1) both;
      }

      @keyframes ssHudIn {
        from { opacity: 0; transform: translateY(16px); }
        to   { opacity: 1; transform: translateY(0); }
      }

      .ss-top-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1.25rem;
      }

      @media (max-width: 700px) {
        .ss-hud {
          padding: 1rem 1.1rem;
          border-radius: 14px;
        }
        .ss-top-row {
          flex-direction: column;
          align-items: flex-start;
          gap: 0.65rem;
        }
        .ss-step-info {
          align-items: flex-start !important;
          text-align: left !important;
        }
      }

      .ss-identity {
        display: flex;
        align-items: center;
        gap: 0.95rem;
        min-width: 0;
      }

      .ss-logo-wrap {
        position: relative;
        width: 3.4rem;
        height: 3.4rem;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .ss-logo-ring {
        position: absolute;
        inset: -3px;
        border-radius: 50%;
        border: 1.5px solid rgba(230, 184, 76, 0.22);
        border-top-color: #e6b84c;
        animation: ssSpin 2.8s linear infinite;
      }

      @keyframes ssSpin {
        to { transform: rotate(360deg); }
      }

      .ss-logo {
        width: 2.95rem;
        height: 2.95rem;
        object-fit: contain;
        border-radius: 50%;
      }

      .ss-title-block {
        min-width: 0;
      }

      .ss-game-name {
        font-size: 0.65rem;
        font-weight: 800;
        letter-spacing: 0.28em;
        text-transform: uppercase;
        color: #e6b84c;
        margin-bottom: 0.2rem;
      }

      .ss-title {
        font-size: clamp(1.25rem, 2.2vw, 1.65rem);
        font-weight: 800;
        color: #f8f9fb;
        letter-spacing: -0.02em;
        line-height: 1.1;
      }

      .ss-step-info {
        text-align: right;
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        align-items: flex-end;
        flex-shrink: 0;
      }

      .ss-step-name {
        font-size: 0.84rem;
        font-weight: 500;
        color: rgba(244, 245, 247, 0.82);
        letter-spacing: 0.01em;
      }

      .ss-step-counter {
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.14em;
        color: rgba(230, 184, 76, 0.85);
        text-transform: uppercase;
      }

      /* Modern crisp progress bar */
      .ss-progress-row {
        display: flex;
        align-items: center;
        gap: 0.9rem;
      }

      .ss-progress-track {
        flex: 1;
        height: 6px;
        background: rgba(255, 255, 255, 0.09);
        border-radius: 999px;
        position: relative;
        overflow: visible;
      }

      .ss-progress-fill {
        height: 100%;
        border-radius: 999px;
        background: #e6b84c;
        transition: width 0.45s cubic-bezier(0.22, 1, 0.36, 1);
        position: relative;
      }

      .ss-progress-head {
        position: absolute;
        top: 50%;
        transform: translate(50%, -50%);
        width: 11px;
        height: 11px;
        border-radius: 50%;
        background: #f7ecd0;
        border: 2px solid #0d1016;
        box-shadow: 0 0 0 3px rgba(230, 184, 76, 0.32);
        pointer-events: none;
        transition: right 0.45s cubic-bezier(0.22, 1, 0.36, 1);
      }

      .ss-progress-pct {
        font-size: 0.82rem;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
        color: #f7ecd0;
        letter-spacing: 0.04em;
        min-width: 2.8rem;
        text-align: right;
        flex-shrink: 0;
      }

      /* Bottom meta row */
      .ss-meta-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }

      .ss-dots {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }

      .ss-dot {
        height: 4px;
        border-radius: 999px;
        transition: all 0.25s ease;
      }
      .ss-dot-done {
        width: 18px;
        background: #4ade80;
      }
      .ss-dot-active {
        width: 26px;
        background: #e6b84c;
        animation: ssDotPulse 1.2s ease-in-out infinite;
      }
      .ss-dot-pending {
        width: 12px;
        background: rgba(255, 255, 255, 0.16);
      }

      @keyframes ssDotPulse {
        0%, 100% { opacity: 0.65; }
        50%      { opacity: 1; }
      }

      .ss-cache {
        font-size: 0.72rem;
        font-variant-numeric: tabular-nums;
        color: rgba(244, 245, 247, 0.5);
        letter-spacing: 0.02em;
      }

      .ss-copyright {
        position: absolute;
        top: calc(1.35rem + ${SAFE_TOP});
        right: calc(1.4rem + ${SAFE_RIGHT});
        z-index: 5;
        font-size: 0.58rem;
        letter-spacing: 0.12em;
        color: rgba(255, 255, 255, 0.28);
        pointer-events: none;
        user-select: none;
      }

      @media (prefers-reduced-motion: reduce) {
        .ss-bg-active,
        .ss-logo-ring,
        .ss-dot-active,
        .ss-top-badge-dot,
        .ss-hud {
          animation: none !important;
        }
      }
      `}</style>

      {/* data-startup-screen: the translator waits for this to disappear
          before doing ANY work, so translation can never stall the load;
          data-no-translate keeps the translator off it, since its text is
          already looked up above. */}
      <div className="ss-shell" data-startup-screen="" data-no-translate="">
        {availableImages.map((src, index) => (
          <div
            key={src}
            className={`ss-bg${index === currentBg ? " ss-bg-active" : ""}`}
            style={{ backgroundImage: `url('${src}')`, opacity: index === currentBg ? 1 : 0 }}
          />
        ))}
        <div className="ss-scrim" />
        <div className="ss-grid" />

        <div className="ss-top-badge">
          <span className="ss-top-badge-dot" />
          <span className="ss-top-badge-text">ORBIS</span>
        </div>

        <div className="ss-copyright">Grand Strategy Simulation</div>

        <div className="ss-hud-wrap">
          <div className="ss-hud">
            <div className="ss-top-row">
              <div className="ss-identity">
                <div className="ss-logo-wrap">
                  <div className="ss-logo-ring" />
                  <img className="ss-logo" src="/logo.svg" alt="ORBIS" />
                </div>
                <div className="ss-title-block">
                  <div className="ss-game-name">ORBIS</div>
                  <div className="ss-title">{title}</div>
                </div>
              </div>

              {steps.length > 0 && (
                <div className="ss-step-info">
                  <div className="ss-step-name">{stepName}</div>
                  {steps.length > 1 && (
                    <div className="ss-step-counter">{stepCounter}</div>
                  )}
                </div>
              )}
            </div>

            <div className="ss-progress-row">
              <div className="ss-progress-track">
                <div
                  className="ss-progress-fill"
                  style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
                {progress > 1 && progress < 100 && (
                  <div
                    className="ss-progress-head"
                    style={{ right: `${100 - Math.min(100, Math.max(0, progress))}%` }}
                  />
                )}
              </div>
              <div className="ss-progress-pct">
                {Math.min(100, Math.max(0, progress))}%
              </div>
            </div>

            <div className="ss-meta-row">
              <div className="ss-dots">
                {steps.map((step) => (
                  <div
                    key={step.id}
                    className={`ss-dot ss-dot-${step.status}`}
                    title={translateNow(step.label)}
                  />
                ))}
              </div>
              <div className="ss-cache">{cached}</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default StartupScreen;
