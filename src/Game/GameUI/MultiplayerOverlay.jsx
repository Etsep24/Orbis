import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  buildLiveCountryOptions,
  clearTurnReady,
  closeRoom,
  countryNamesMatch,
  createRoom,
  getClientId,
  getRoomIdFromUrl,
  getSavedSession,
  getShareLink,
  isPlayerOnline,
  kickPlayer,
  parseMapSyncOverrides,
  publishMapSync,
  requestJoinRoom,
  respondJoinRequest,
  saveSession,
  sendRoomMessage,
  subscribeRoom,
  toEnglishCountryName,
  updatePresence,
} from "../../runtime/multiplayer.js";
import { getRuntimeValue, primeRuntimeValue, subscribeRuntime } from "../../runtime/runtimeStore.js";
import { readChatsState, readGameData, readWorldState, writeChatsState, writeGameData, writeWorldState } from "../../runtime/gameState.js";
import { loadRegionCatalog } from "../../runtime/assets.js";
import { activateGame, createGame, getLibraryState, setOpenGameCountry } from "../../runtime/library.js";
import { enterGame } from "../../runtime/gameEntry.js";
import { closeMainMenu } from "./libraryBar.jsx";
import { copyToClipboard } from "../../runtime/clipboard.js";

const LazyCountryPickerMap = lazy(() => import("./CountryPickerMap.jsx"));

const mpLogLines = [];
const mpLog = (msg, extra) => {
  const ts = new Date().toISOString();
  const detail = extra !== undefined ? ` | ${typeof extra === "string" ? extra : JSON.stringify(extra)}` : "";
  const line = `[${ts}] ${msg}${detail}`;
  mpLogLines.push(line);
  if (typeof window !== "undefined") window.__orbisMpLog = mpLogLines;
};

const downloadMpLog = () => {
  try {
    const blob = new Blob([mpLogLines.join("\n") || "No logs yet"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orbis-mp-log-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch { /* ignore */ }
};

const POPULAR_REGIONS = [
  "Türkiye", "Almanya", "Fransa", "İngiltere", "İtalya", "İspanya", "Rusya",
  "ABD", "Çin", "Japonya", "Brezilya", "Mısır", "İran", "Yunanistan",
  "Polonya", "Ukrayna", "Hindistan", "Suudi Arabistan", "Güney Kore", "Kanada",
];

const cardStyle = {
  background: "#13161d",
  border: "1px solid rgba(255,255,255,0.12)",
  borderTop: "2px solid #e6b84c",
  borderRadius: "16px",
  boxShadow: "0 24px 60px rgba(0,0,0,0.65)",
  color: "#f4f5f7",
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  maxWidth: "440px",
  padding: "1.25rem 1.35rem",
  width: "calc(100vw - 2rem)",
};

const btnPrimary = {
  background: "#e6b84c",
  border: "none",
  borderRadius: "10px",
  color: "#111318",
  cursor: "pointer",
  fontSize: "0.86rem",
  fontWeight: 800,
  padding: "0.68rem 1rem",
};

const btnGhost = {
  background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "10px",
  color: "#f4f5f7",
  cursor: "pointer",
  fontSize: "0.84rem",
  fontWeight: 600,
  padding: "0.65rem 0.95rem",
};

const inputStyle = {
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: "10px",
  color: "#fff",
  fontSize: "0.9rem",
  outline: "none",
  padding: "0.62rem 0.8rem",
  width: "100%",
};

export const MultiplayerInvitePanel = ({ open, onClose, scenarioName = "", countryName = "" }) => {
  const [roomId, setRoomId] = useState(() => getSavedSession().roomId);
  const [room, setRoom] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!roomId) { setRoom(null); return undefined; }
    return subscribeRoom(
      roomId,
      (data) => setRoom(data),
      () => setError("Firebase bağlantısı kurulamadı. Realtime Database kurallarını kontrol edin."),
    );
  }, [roomId]);

  if (!open) return null;

  const shareLink = roomId ? getShareLink(roomId) : "";
  const players = room?.players ? Object.values(room.players) : [];

  const handleOpenRoom = async () => {
    setBusy(true);
    setError("");
    try {
      const created = await createRoom({
        hostName: "Ev Sahibi",
        scenarioName,
        hostCountry: countryName,
      });
      try {
        const currentWorld = getRuntimeValue("world") || (await readWorldState());
        const currentGame = getRuntimeValue("game") || (await readGameData());
        const overrides = currentWorld?.regionOwnershipOverrides || {};
        const hostDate = currentGame?.gameDate || "";
        const hostRound = currentGame?.round || 1;
        await publishMapSync({
          roomId: created.roomId,
          regionOwnershipOverrides: overrides,
          gameDate: hostDate,
          round: hostRound,
        });
        mpLog("initial mapSync pushed", { count: Object.keys(overrides).length, gameDate: hostDate, round: hostRound });
      } catch (syncErr) {
        mpLog("initial mapSync error", String(syncErr?.message || syncErr));
      }
      setRoomId(created.roomId);
      setRoom(created);
    } catch (err) {
      setError(`Oda açılamadı: ${err?.message || "Bağlantı hatası"}. Firebase RTDB kurallarının okuma/yazma izni açık olmalıdır.`);
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!shareLink) return;
    await copyToClipboard(shareLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCloseRoom = async () => {
    if (roomId) await closeRoom(roomId);
    setRoomId("");
    setRoom(null);
  };

  return (
    <div
      style={{
        alignItems: "center",
        background: "rgba(7,9,13,0.72)",
        backdropFilter: "blur(6px)",
        display: "flex",
        inset: 0,
        justifyContent: "center",
        position: "fixed",
        zIndex: 2147483100,
      }}
    >
      <div style={cardStyle}>
        <div style={{ alignItems: "center", display: "flex", justifyContent: "space-between", marginBottom: "0.75rem" }}>
          <div>
            <div style={{ color: "#e6b84c", fontSize: "0.66rem", fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase" }}>
              ORBIS ÇEVRİMİÇİ
            </div>
            <h3 style={{ fontSize: "1.15rem", fontWeight: 800, margin: "0.2rem 0 0" }}>
              Davet Et &amp; Paylaşıma Aç
            </h3>
          </div>
          <button type="button" onClick={onClose} style={{ ...btnGhost, padding: "0.35rem 0.65rem" }}>✕</button>
        </div>

        {!roomId ? (
          <>
            <p style={{ color: "rgba(244,245,247,0.7)", fontSize: "0.86rem", lineHeight: 1.5, margin: "0 0 1rem" }}>
              Oyunu paylaşıma açtığında özel bir davet bağlantısı oluşur. Bağlantıyı arkadaşına gönder; bölge seçip katılma isteği gönderdiğinde ekranına onay bildirimi düşer.
            </p>
            {error && <div style={{ color: "#f87171", fontSize: "0.8rem", marginBottom: "0.8rem" }}>{error}</div>}
            <div style={{ display: "flex", gap: "0.55rem", justifyContent: "flex-end" }}>
              <button type="button" onClick={onClose} style={btnGhost}>Vazgeç</button>
              <button type="button" onClick={handleOpenRoom} disabled={busy} style={btnPrimary}>
                {busy ? "Açılıyor…" : "Paylaşıma Aç"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ background: "rgba(74,222,128,0.1)", border: "1px solid rgba(74,222,128,0.28)", borderRadius: "10px", color: "#86efac", fontSize: "0.8rem", fontWeight: 700, marginBottom: "0.85rem", padding: "0.55rem 0.75rem" }}>
              ● Oda Açık · Kod: <span style={{ color: "#fff", letterSpacing: "0.1em" }}>{roomId}</span>
            </div>

            <label style={{ color: "rgba(244,245,247,0.65)", display: "block", fontSize: "0.74rem", fontWeight: 700, marginBottom: "0.3rem" }}>
              Arkadaşına Gönderilecek Davet Linki
            </label>
            <div style={{ display: "flex", gap: "0.45rem", marginBottom: "0.95rem" }}>
              <input type="text" readOnly value={shareLink} style={{ ...inputStyle, fontSize: "0.78rem" }} onFocus={(e) => e.target.select()} />
              <button type="button" onClick={handleCopy} style={{ ...btnPrimary, flexShrink: 0, padding: "0.6rem 0.85rem" }}>
                {copied ? "Kopyalandı" : "Kopyala"}
              </button>
            </div>

            <div style={{ marginBottom: "1rem" }}>
              <div style={{ color: "rgba(244,245,247,0.65)", fontSize: "0.74rem", fontWeight: 700, marginBottom: "0.4rem" }}>
                Odadaki Oyuncular ({players.length})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", maxHeight: "140px", overflowY: "auto" }}>
                {players.map((p) => {
                  const online = isPlayerOnline(p);
                  return (
                    <div key={p.id} style={{ alignItems: "center", background: "rgba(255,255,255,0.05)", borderRadius: "8px", display: "flex", gap: "0.45rem", justifyContent: "space-between", fontSize: "0.82rem", padding: "0.45rem 0.65rem" }}>
                      <span style={{ alignItems: "center", display: "flex", gap: "0.4rem", fontWeight: 700, minWidth: 0 }}>
                        <span style={{ background: online ? "#4ade80" : "#6b7280", borderRadius: "50%", display: "inline-block", flexShrink: 0, height: "7px", width: "7px" }} title={online ? "Çevrimiçi" : "Çevrimdışı"} />
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
                      </span>
                      <span style={{ alignItems: "center", display: "flex", flexShrink: 0, gap: "0.45rem" }}>
                        <span style={{ color: "#e6b84c", fontSize: "0.78rem" }}>{p.country}</span>
                        {p.role !== "host" && (
                          <button
                            type="button"
                            onClick={() => kickPlayer(roomId, p.id).catch(() => {})}
                            style={{ background: "rgba(248,113,113,0.14)", border: "1px solid rgba(248,113,113,0.35)", borderRadius: "6px", color: "#fca5a5", cursor: "pointer", fontSize: "0.68rem", fontWeight: 700, padding: "0.18rem 0.45rem" }}
                          >
                            Çıkar
                          </button>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {error && <div style={{ color: "#f87171", fontSize: "0.8rem", marginBottom: "0.75rem" }}>{error}</div>}
            <div style={{ display: "flex", gap: "0.55rem", justifyContent: "space-between" }}>
              <button type="button" onClick={handleCloseRoom} style={{ ...btnGhost, color: "#fca5a5" }}>Odayı Kapat</button>
              <button type="button" onClick={onClose} style={btnPrimary}>Tamam</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const RoomChatDrawer = ({ open, onClose, roomId, room, myName, myCountry, clientId }) => {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = React.useRef(null);

  const messages = useMemo(() => {
    const raw = room?.messages ? Object.values(room.messages) : [];
    return raw.filter(Boolean).sort((a, b) => (a.sentAt || 0) - (b.sentAt || 0));
  }, [room?.messages]);

  useEffect(() => {
    if (open && endRef.current) {
      endRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, messages.length]);

  if (!open || !roomId) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await sendRoomMessage({
        roomId,
        fromName: myName || "Oyuncu",
        fromCountry: myCountry || "",
        toCountry: "ALL",
        text,
      });
      setDraft("");
    } catch { /* ignore */ }
    finally { setSending(false); }
  };

  return (
    <div style={{ alignItems: "flex-end", background: "rgba(7,9,13,0.62)", backdropFilter: "blur(4px)", display: "flex", inset: 0, justifyContent: "flex-end", padding: "1rem", position: "fixed", zIndex: 2147483160 }}>
      <div style={{ ...cardStyle, display: "flex", flexDirection: "column", height: "min(520px, calc(100vh - 2rem))", maxWidth: "400px", padding: "0.9rem 1rem" }}>
        <div style={{ alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.1)", display: "flex", justifyContent: "space-between", paddingBottom: "0.6rem" }}>
          <div>
            <div style={{ color: "#e6b84c", fontSize: "0.64rem", fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase" }}>
              ODA {roomId} · CANLI MESAJLAR
            </div>
            <div style={{ fontSize: "0.95rem", fontWeight: 800, marginTop: "0.1rem" }}>
              Oyuncular Arası Sohbet
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ ...btnGhost, padding: "0.3rem 0.6rem" }}>✕</button>
        </div>

        <div style={{ display: "flex", flex: 1, flexDirection: "column", gap: "0.5rem", margin: "0.7rem 0", overflowY: "auto", paddingRight: "0.2rem" }}>
          {messages.length === 0 ? (
            <div style={{ color: "rgba(244,245,247,0.45)", fontSize: "0.84rem", margin: "auto", textAlign: "center" }}>
              Henüz mesaj yok. Odadaki arkadaşlarına buradan yazabilirsin.
            </div>
          ) : messages.map((m) => {
            const mine = m.fromId === clientId;
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: mine ? "flex-end" : "flex-start",
                  background: mine ? "#233046" : "rgba(255,255,255,0.07)",
                  border: mine ? "1px solid rgba(96,165,250,0.35)" : "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "12px",
                  maxWidth: "85%",
                  padding: "0.5rem 0.7rem",
                }}
              >
                <div style={{ color: mine ? "#93c5fd" : "#e6b84c", fontSize: "0.68rem", fontWeight: 700, marginBottom: "0.15rem" }}>
                  {m.fromName}{m.fromCountry ? ` · ${m.fromCountry}` : ""}
                </div>
                <div style={{ color: "#f4f5f7", fontSize: "0.84rem", lineHeight: 1.4, wordBreak: "break-word" }}>
                  {m.text}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSend} style={{ display: "flex", gap: "0.45rem" }}>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Mesaj yaz…"
            style={{ ...inputStyle, flex: 1, fontSize: "0.85rem", padding: "0.55rem 0.75rem" }}
          />
          <button type="submit" disabled={sending || !draft.trim()} style={{ ...btnPrimary, flexShrink: 0, opacity: sending || !draft.trim() ? 0.55 : 1, padding: "0.55rem 0.85rem" }}>
            Gönder
          </button>
        </form>
      </div>
    </div>
  );
};

export const MultiplayerOverlay = ({ countryName = "" }) => {
  const urlRoomId = useMemo(() => getRoomIdFromUrl(), []);
  const [saved, setSaved] = useState(() => getSavedSession());
  const activeRoomId = urlRoomId || saved.roomId;
  const isGuestFromUrl = Boolean(urlRoomId) && saved.role !== "host";

  const [room, setRoom] = useState(null);
  const [guestName, setGuestName] = useState("");
  const [selectedCountry, setSelectedCountry] = useState(countryName || "Türkiye");
  const [guestSubmitted, setGuestSubmitted] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [regionCatalog, setRegionCatalog] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!activeRoomId || !isGuestFromUrl) return undefined;
    let cancelled = false;
    loadRegionCatalog()
      .then((list) => { if (!cancelled && Array.isArray(list)) setRegionCatalog(list); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [activeRoomId, isGuestFromUrl]);

  const clientId = useMemo(() => getClientId(), []);

  useEffect(() => {
    const open = () => setInviteOpen(true);
    const openChat = () => setChatOpen(true);
    const onSession = (e) => {
      setSaved({
        roomId: e?.detail?.roomId ?? getSavedSession().roomId,
        role: e?.detail?.role ?? getSavedSession().role,
      });
    };
    window.addEventListener("orbis:open-invite", open);
    window.addEventListener("orbis:mp-open-chat", openChat);
    window.addEventListener("orbis:mp-session", onSession);
    return () => {
      window.removeEventListener("orbis:open-invite", open);
      window.removeEventListener("orbis:mp-open-chat", openChat);
      window.removeEventListener("orbis:mp-session", onSession);
    };
  }, []);

  useEffect(() => {
    if (!activeRoomId) return undefined;
    return subscribeRoom(
      activeRoomId,
      (data) => setRoom(data),
      () => setError("Odaya bağlanılamadı."),
    );
  }, [activeRoomId]);

  useEffect(() => {
    if (!activeRoomId) return undefined;
    updatePresence(activeRoomId);
    const hb = setInterval(() => updatePresence(activeRoomId), 10000);
    return () => clearInterval(hb);
  }, [activeRoomId]);

  const lastPushedRef = React.useRef("");
  const lastAppliedSyncRef = React.useRef(0);

  // Host: automatically push map ownership, gameDate, and round whenever AI or player changes them
  useEffect(() => {
    if (!activeRoomId || saved.role !== "host") return undefined;
    const pushSnapshot = async (worldState, gameState) => {
      try {
        const ws = worldState || getRuntimeValue("world") || (await readWorldState());
        const overrides = ws?.regionOwnershipOverrides || {};
        const gs = gameState || getRuntimeValue("game") || (await readGameData());
        const hostDate = gs?.gameDate || "";
        const hostRound = gs?.round || 1;
        const sig = JSON.stringify({ o: overrides, d: hostDate, r: hostRound });
        if (sig === lastPushedRef.current) return;
        lastPushedRef.current = sig;
        await publishMapSync({
          roomId: activeRoomId,
          regionOwnershipOverrides: overrides,
          gameDate: hostDate,
          round: hostRound,
        });
        mpLog("host pushed mapSync", { count: Object.keys(overrides).length, gameDate: hostDate, round: hostRound });
      } catch (err) {
        mpLog("host push error", String(err?.message || err));
      }
    };
    let pushTimer = null;
    const schedulePush = (ws, gs) => {
      if (pushTimer) clearTimeout(pushTimer);
      pushTimer = setTimeout(() => {
        pushTimer = null;
        pushSnapshot(ws, gs);
      }, 450);
    };
    pushSnapshot();
    const unsubWorld = subscribeRuntime("world", (ws) => { schedulePush(ws, null); });
    const unsubGame = subscribeRuntime("game", (gs) => { schedulePush(null, gs); });
    return () => {
      if (pushTimer) clearTimeout(pushTimer);
      unsubWorld();
      unsubGame();
    };
  }, [activeRoomId, saved.role]);

  // Guest: automatically apply incoming map ownership changes, gameDate, and round from host (persisted to IndexedDB)
  useEffect(() => {
    const sync = room?.mapSync;
    if (!activeRoomId || saved.role === "host" || !sync?.updatedAt) return;
    if (sync.by === clientId || sync.updatedAt <= lastAppliedSyncRef.current) return;
    lastAppliedSyncRef.current = sync.updatedAt;
    (async () => {
      try {
        const overrides = parseMapSyncOverrides(sync);
        if (overrides && Object.keys(overrides).length > 0) {
          const currentWorld = getRuntimeValue("world") || (await readWorldState());
          if (currentWorld && typeof currentWorld === "object") {
            const nextWorld = { ...currentWorld, regionOwnershipOverrides: overrides };
            await writeWorldState(nextWorld);
            primeRuntimeValue("world", nextWorld);
            mpLog("guest applied mapSync", { count: Object.keys(overrides).length });
          }
        }
        const incomingDate = sync.gameDate || sync.currentDate || "";
        const incomingRound = Number.isFinite(Number(sync.round)) && Number(sync.round) > 0 ? Math.trunc(Number(sync.round)) : null;
        if (incomingDate || incomingRound) {
          const currentGame = getRuntimeValue("game") || (await readGameData());
          if (currentGame && typeof currentGame === "object") {
            const dateChanged = incomingDate && currentGame.gameDate !== incomingDate;
            const roundChanged = incomingRound && currentGame.round !== incomingRound;
            if (dateChanged || roundChanged) {
              const nextGame = {
                ...currentGame,
                ...(incomingDate ? { gameDate: incomingDate } : {}),
                ...(incomingRound ? { round: incomingRound } : {}),
              };
              await writeGameData(nextGame);
              primeRuntimeValue("game", nextGame);
            }
          }
        }
      } catch (err) {
        mpLog("guest apply mapSync error", String(err?.message || err));
      }
    })();
  }, [activeRoomId, saved.role, room?.mapSync, clientId]);

  const executingTurnRef = React.useRef(false);
  // Shared Turn Progression: when ALL accepted players press Advance Turn, HOST runs the AI turn using host's API key
  useEffect(() => {
    if (!activeRoomId || saved.role !== "host" || !room) return;
    const playerIds = Object.keys(room.players || {});
    const readyMap = room.turnReady || {};
    const readyEntries = playerIds.map((id) => readyMap[id]).filter(Boolean);
    if (playerIds.length < 2 || readyEntries.length < playerIds.length) {
      executingTurnRef.current = false;
      return;
    }
    if (executingTurnRef.current) return;
    executingTurnRef.current = true;
    const pick = readyEntries[0] || {};
    (async () => {
      await clearTurnReady(activeRoomId);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("orbis:mp-execute-turn", {
          detail: { days: Number(pick.days) || 1, mode: pick.mode || "jump" },
        }));
      }
    })();
  }, [activeRoomId, saved.role, room]);

  const syncedMsgIdsRef = React.useRef(new Set());
  // Both host & guest: inject incoming player messages straight into the game's REAL diplomacy inbox
  useEffect(() => {
    const rawMsgs = room?.messages;
    if (!activeRoomId || !rawMsgs || typeof rawMsgs !== "object") return;
    const incoming = Object.values(rawMsgs)
      .filter((m) => m && m.id && m.fromId !== clientId && !syncedMsgIdsRef.current.has(m.id))
      .sort((a, b) => (a.sentAt || 0) - (b.sentAt || 0));
    if (incoming.length === 0) return;
    incoming.forEach((m) => syncedMsgIdsRef.current.add(m.id));
    (async () => {
      try {
        const currentChats = Array.isArray(getRuntimeValue("chat"))
          ? [...getRuntimeValue("chat")]
          : Array.isArray(await readChatsState())
            ? [...(await readChatsState())]
            : [];
        const currentGame = getRuntimeValue("game") || (await readGameData()) || {};
        let changed = false;
        for (const m of incoming) {
          const senderCountry = toEnglishCountryName(m.fromCountry) || m.fromCountry || m.fromName || "Player";
          let idx = currentChats.findIndex(
            (c) => Array.isArray(c?.countries) && c.countries.some((ct) => countryNamesMatch(ct?.name, senderCountry)),
          );
          if (idx === -1) {
            currentChats.push({
              id: `mp_${senderCountry.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
              countries: [{ name: senderCountry }],
              messages: [],
            });
            idx = currentChats.length - 1;
          }
          const thread = currentChats[idx];
          const existing = Array.isArray(thread.messages) ? thread.messages : [];
          if (!existing.some((x) => x?.id === m.id)) {
            currentChats[idx] = {
              ...thread,
              messages: [
                ...existing,
                {
                  id: m.id,
                  role: "leader",
                  speaker: senderCountry,
                  text: m.text,
                  time: currentGame?.gameDate || "",
                },
              ],
            };
            changed = true;
          }
        }
        if (changed) {
          await writeChatsState(currentChats);
          primeRuntimeValue("chat", currentChats);
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("oh:diplomacy-chats-updated"));
          }
        }
      } catch (err) {
        mpLog("native chat sync error", String(err?.message || err));
      }
    })();
  }, [activeRoomId, room?.messages, clientId]);

  const autoEnteredRef = React.useRef(false);
  // Guest: automatically create/activate a game with the EXACT chosen country and host map snapshot
  useEffect(() => {
    const req = room?.requests?.[clientId];
    mpLog("autoEnter check", { activeRoomId, isGuestFromUrl, hostId: room?.hostId, clientId, reqStatus: req?.status, reqCountry: req?.country });
    if (!activeRoomId || !isGuestFromUrl || room?.hostId === clientId || req?.status !== "accepted") return;
    if (autoEnteredRef.current) return;
    autoEnteredRef.current = true;
    (async () => {
      try {
        const englishCountry = toEnglishCountryName(req.country) || req.country || "Turkey";
        const hostDate = room?.mapSync?.gameDate || room?.mapSync?.currentDate || "";
        const hostRound = Number.isFinite(Number(room?.mapSync?.round)) && Number(room.mapSync.round) > 0 ? Math.trunc(Number(room.mapSync.round)) : null;
        const gamePatch = {
          country: englishCountry,
          ...(hostDate ? { gameDate: hostDate } : {}),
          ...(hostRound ? { round: hostRound } : {}),
        };
        const lib = getLibraryState();
        mpLog("library state", { hasActiveGame: Boolean(lib?.activeGame), activeId: lib?.activeGame?.id, scenarioCount: lib?.scenarios?.length ?? 0, englishCountry, hostDate, hostRound });
        let targetGameId = lib?.activeGame?.id;
        if (!targetGameId) {
          const scenario = lib?.scenarios?.[0];
          if (scenario?.id) {
            mpLog("createGame start", { scenarioId: scenario.id, gamePatch });
            const created = await createGame({
              name: `Oda ${activeRoomId}`,
              scenarioId: scenario.id,
              gamePatch,
              setActive: true,
            });
            targetGameId = created?.id || created?.game?.id;
            mpLog("createGame done", { newId: targetGameId });
            if (targetGameId) {
              await activateGame(targetGameId);
              mpLog("activateGame done", { newId: targetGameId });
            }
          }
        }
        // Always enforce chosen country + host gameDate/round in persisted game JSON (fixes 2016 vs 2023 & US default)
        try {
          const currentGame = (await readGameData()) || getRuntimeValue("game") || {};
          const nextGame = {
            ...currentGame,
            country: englishCountry,
            ...(hostDate ? { gameDate: hostDate } : {}),
            ...(hostRound ? { round: hostRound } : {}),
          };
          await writeGameData(nextGame);
          primeRuntimeValue("game", nextGame);
          mpLog("writeGameData synced", { englishCountry, hostDate, hostRound });
        } catch (err) {
          mpLog("writeGameData error", String(err?.message || err));
        }
        if (targetGameId && englishCountry) {
          try { setOpenGameCountry(targetGameId, englishCountry); mpLog("setOpenGameCountry", englishCountry); } catch { /* ignore */ }
        }
        const applyHostMap = async () => {
          const overrides = parseMapSyncOverrides(room?.mapSync);
          if (!overrides || Object.keys(overrides).length === 0) return;
          try {
            const cur = (await readWorldState()) || getRuntimeValue("world");
            if (cur && typeof cur === "object") {
              const nextWorld = { ...cur, regionOwnershipOverrides: overrides };
              await writeWorldState(nextWorld);
              primeRuntimeValue("world", nextWorld);
              mpLog("applyHostMap done", Object.keys(overrides).length);
            }
          } catch (err) {
            mpLog("applyHostMap error", String(err?.message || err));
          }
        };
        await applyHostMap();
        setTimeout(() => { applyHostMap(); }, 1500);
      } catch (err) {
        mpLog("autoEnter error", String(err?.message || err));
      }
      try { enterGame(); mpLog("enterGame called"); } catch (err) { mpLog("enterGame error", String(err?.message || err)); }
      try { closeMainMenu(); mpLog("closeMainMenu called"); } catch (err) { mpLog("closeMainMenu error", String(err?.message || err)); }
      setTimeout(() => {
        try { enterGame(); closeMainMenu(); mpLog("delayed enter+close called"); } catch { /* ignore */ }
      }, 350);
    })();
  }, [activeRoomId, isGuestFromUrl, room?.hostId, room?.requests, clientId]);

  if (!activeRoomId) {
    return (
      <MultiplayerInvitePanel
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        countryName={countryName}
      />
    );
  }

  const isHost = room?.hostId === clientId || (!isGuestFromUrl && saved.role === "host");
  const myRequest = room?.requests?.[clientId];
  const pendingRequests = isHost && room?.requests
    ? Object.values(room.requests).filter((r) => r && r.status === "pending")
    : [];

  const roomPlayerIds = Object.keys(room?.players || {});
  const roomReadyMap = room?.turnReady || {};
  const roomReadyCount = roomPlayerIds.filter((id) => Boolean(roomReadyMap[id])).length;
  const offlineCount = roomPlayerIds.filter((id) => id !== clientId && !isPlayerOnline(room?.players?.[id])).length;
  const handleHostForceTurn = async () => {
    if (!isHost || !activeRoomId) return;
    const firstReady = Object.values(roomReadyMap)[0] || {};
    await clearTurnReady(activeRoomId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("orbis:mp-execute-turn", {
        detail: { days: Number(firstReady.days) || 1, mode: firstReady.mode || "jump" },
      }));
    }
  };
  const turnReadyBanner = roomPlayerIds.length >= 2 && roomReadyCount > 0 && roomReadyCount < roomPlayerIds.length ? (
    <div data-no-translate="" style={{ alignItems: "center", display: "flex", gap: "0.45rem", justifyContent: "center", left: "50%", position: "fixed", top: "4.6rem", transform: "translateX(-50%)", zIndex: 2147483060 }}>
      <div style={{ background: "rgba(13,16,22,0.94)", border: "1px solid rgba(230,184,76,0.55)", borderRadius: "999px", color: "#f7ecd0", fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: "0.76rem", fontWeight: 700, padding: "0.4rem 0.85rem", pointerEvents: "none", boxShadow: "0 10px 28px rgba(0,0,0,0.45)", whiteSpace: "nowrap" }}>
        {`Tur hazır: ${roomReadyCount}/${roomPlayerIds.length}${offlineCount > 0 ? ` (${offlineCount} çevrimdışı)` : ""}`}
      </div>
      {isHost && (
        <button
          type="button"
          onClick={handleHostForceTurn}
          style={{ background: "#e6b84c", border: "none", borderRadius: "999px", color: "#111318", cursor: "pointer", fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: "0.74rem", fontWeight: 800, padding: "0.4rem 0.82rem", boxShadow: "0 10px 24px rgba(0,0,0,0.4)", whiteSpace: "nowrap" }}
        >
          Zorla İlerlet
        </button>
      )}
    </div>
  ) : null;

  // Guest opened ?room=XXXX link
  if (isGuestFromUrl && !isHost) {
    const status = myRequest?.status;
    if (status === "accepted") {
      return turnReadyBanner;
    }

    const takenCountries = new Set(
      [
        ...Object.values(room?.players || {}).map((p) => p?.country),
        ...Object.values(room?.requests || {})
          .filter((r) => r?.status === "pending" && r?.id !== clientId)
          .map((r) => r?.country),
      ]
        .filter(Boolean)
        .map((c) => String(c).trim().toLowerCase()),
    );
    const isCountryTaken = Boolean(selectedCountry.trim()) && takenCountries.has(selectedCountry.trim().toLowerCase());

    const handleJoin = async (e) => {
      e.preventDefault();
      if (!selectedCountry.trim()) return;
      if (isCountryTaken) {
        setError("Bu ülke odada dolu! Lütfen başka bir ülke seçin.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        await requestJoinRoom({
          roomId: activeRoomId,
          playerName: guestName.trim() || "Oyuncu",
          country: selectedCountry.trim(),
        });
        setGuestSubmitted(true);
      } catch (err) {
        setError(`İstek gönderilemedi: ${err?.message || "Bağlantı hatası"}`);
      } finally {
        setBusy(false);
      }
    };

    const handleLeave = () => {
      saveSession("", "");
      const url = new URL(window.location.href);
      url.searchParams.delete("room");
      window.history.replaceState({}, "", url.toString());
      window.location.reload();
    };

    const isPickingOnMap = status !== "rejected" && !guestSubmitted && status !== "pending";
    return (
      <div style={{ alignItems: isPickingOnMap ? "stretch" : "center", background: isPickingOnMap ? "#0b1a2b" : "rgba(7,9,13,0.82)", backdropFilter: "blur(8px)", display: "flex", inset: 0, justifyContent: "center", position: "fixed", zIndex: 2147483150 }}>
        <div style={isPickingOnMap ? { display: "flex", flexDirection: "column", height: "100%", width: "100%" } : cardStyle}>
          {!isPickingOnMap && (
            <div style={{ color: "#e6b84c", fontSize: "0.66rem", fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase" }}>
              ORBIS · ODA {activeRoomId}
            </div>
          )}

          {status === "rejected" ? (
            <>
              <h3 style={{ color: "#f87171", fontSize: "1.15rem", fontWeight: 800, margin: "0.35rem 0 0.6rem" }}>
                Katılım İsteği Reddedildi
              </h3>
              <p style={{ color: "rgba(244,245,247,0.72)", fontSize: "0.86rem", margin: "0 0 1rem" }}>
                Ev sahibi bu odaya katılım isteğini onaylamadı.
              </p>
              <button type="button" onClick={handleLeave} style={btnPrimary}>Ana Menüye Dön</button>
            </>
          ) : guestSubmitted || status === "pending" ? (
            <>
              <h3 style={{ fontSize: "1.15rem", fontWeight: 800, margin: "0.35rem 0 0.55rem" }}>
                Ev Sahibinin Onayı Bekleniyor…
              </h3>
              <p style={{ color: "rgba(244,245,247,0.74)", fontSize: "0.86rem", lineHeight: 1.5, margin: "0 0 1rem" }}>
                Talep ettiğin bölge: <strong style={{ color: "#e6b84c" }}>{myRequest?.country || selectedCountry}</strong>
                <br />
                Arkadaşın onayladığında odaya alınacaksın.
              </p>
              <button type="button" onClick={handleLeave} style={btnGhost}>İptal</button>
            </>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", height: "100%", width: "100%" }}>
              <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: "0.5rem", justifyContent: "space-between", padding: "0.75rem 1rem", background: "#13161d", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                <div>
                  <div style={{ color: "#e6b84c", fontSize: "0.64rem", fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase" }}>
                    ORBIS · ODA {activeRoomId}{room?.mapSync?.gameDate ? ` · ${room.mapSync.gameDate}` : ""}
                  </div>
                  <div style={{ color: "#f4f5f7", fontSize: "0.95rem", fontWeight: 800, marginTop: "0.1rem" }}>
                    Güncel Oda Haritasından Ülke Seç
                  </div>
                </div>
                <button type="button" onClick={handleLeave} style={{ ...btnGhost, padding: "0.42rem 0.8rem", fontSize: "0.78rem" }}>Vazgeç</button>
              </div>

              <div style={{ flex: 1, minHeight: 0, position: "relative", background: "#0b1a2b" }}>
                <Suspense fallback={
                  <div style={{ alignItems: "center", color: "rgba(244,245,247,0.7)", display: "flex", height: "100%", justifyContent: "center", fontSize: "0.9rem" }}>
                    Odanın güncel haritası yükleniyor…
                  </div>
                }>
                  <LazyCountryPickerMap
                    countryOptions={buildLiveCountryOptions(regionCatalog, parseMapSyncOverrides(room?.mapSync), [...takenCountries]).filter((c) => !c.taken)}
                    ownerOverrides={parseMapSyncOverrides(room?.mapSync)}
                    selectionMode="country"
                    regionMapHeight="auto"
                    onPickCountry={(code) => {
                      const english = toEnglishCountryName(code) || code;
                      setSelectedCountry(english);
                      setError("");
                    }}
                  />
                </Suspense>
              </div>

              <form
                onSubmit={handleJoin}
                style={{
                  alignItems: "center",
                  background: "#13161d",
                  borderTop: "2px solid #e6b84c",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.55rem",
                  justifyContent: "space-between",
                  padding: "0.75rem 1rem",
                }}
              >
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Adın (Örn: Ahmet)"
                  style={{ ...inputStyle, flex: "1 1 130px", fontSize: "0.84rem", padding: "0.55rem 0.75rem" }}
                />
                <div style={{ alignItems: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "10px", display: "flex", flex: "1 1 150px", gap: "0.4rem", padding: "0.55rem 0.75rem", fontSize: "0.84rem" }}>
                  <span style={{ color: "rgba(244,245,247,0.55)", fontSize: "0.74rem" }}>Seçili:</span>
                  <strong style={{ color: isCountryTaken ? "#fca5a5" : "#e6b84c", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {selectedCountry || "Haritadan dokun"}
                  </strong>
                </div>
                <button
                  type="submit"
                  disabled={busy || !selectedCountry.trim() || isCountryTaken}
                  style={{ ...btnPrimary, flex: "0 0 auto", opacity: busy || !selectedCountry.trim() || isCountryTaken ? 0.5 : 1, padding: "0.6rem 1.05rem" }}
                >
                  {busy ? "Gönderiliyor…" : "İstek Gönder"}
                </button>
                {(isCountryTaken || error) && (
                  <div style={{ color: "#fca5a5", fontSize: "0.76rem", fontWeight: 700, width: "100%" }}>
                    {isCountryTaken ? "Bu ülke odada dolu! Haritadan başka bir ülke seçin." : error}
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Host approval popup when a friend requests to join
  if (isHost && pendingRequests.length > 0) {
    const req = pendingRequests[0];
    const decide = async (accept) => {
      try {
        await respondJoinRequest({
          roomId: activeRoomId,
          playerId: req.id,
          accept,
          playerData: req,
        });
      } catch { /* ignore */ }
    };

    return (
      <div style={{ alignItems: "center", background: "rgba(7,9,13,0.76)", backdropFilter: "blur(6px)", display: "flex", inset: 0, justifyContent: "center", position: "fixed", zIndex: 2147483150 }}>
        <div style={cardStyle}>
          <div style={{ color: "#e6b84c", fontSize: "0.66rem", fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase" }}>
            KATILIM İSTEĞİ · ODA {activeRoomId}
          </div>
          <h3 style={{ fontSize: "1.18rem", fontWeight: 800, margin: "0.35rem 0 0.55rem" }}>
            Odaya bu kişi gelsin mi?
          </h3>
          <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", marginBottom: "1rem", padding: "0.75rem 0.9rem" }}>
            <div style={{ fontSize: "0.95rem", fontWeight: 800, marginBottom: "0.25rem" }}>{req.name}</div>
            <div style={{ color: "rgba(244,245,247,0.76)", fontSize: "0.86rem" }}>
              Talep ettiği bölge: <strong style={{ color: "#e6b84c" }}>{req.country}</strong>
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.6rem", justifyContent: "flex-end" }}>
            <button type="button" onClick={() => decide(false)} style={{ ...btnGhost, borderColor: "rgba(248,113,113,0.4)", color: "#fca5a5" }}>
              Reddet
            </button>
            <button type="button" onClick={() => decide(true)} style={{ ...btnPrimary, background: "#4ade80", color: "#0b140d" }}>
              Kabul Et
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {turnReadyBanner}
      <MultiplayerInvitePanel
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        countryName={countryName}
      />
    </>
  );
};

export default MultiplayerOverlay;
