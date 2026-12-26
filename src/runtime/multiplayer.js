// ORBIS Online Multiplayer — Firebase Realtime Database (REST + SSE, zero extra deps)
export const FIREBASE_CONFIG = Object.freeze({
  apiKey: "AIzaSyBaoQMYQK4q8EYkApkpheWBQ4UA5za7M6I",
  authDomain: "aynurapp.firebaseapp.com",
  databaseURL: "https://aynurapp-default-rtdb.firebaseio.com",
  projectId: "aynurapp",
  storageBucket: "aynurapp.firebasestorage.app",
  messagingSenderId: "154453854819",
  appId: "1:154453854819:web:ff3b8098aa6eabe9c14656",
  measurementId: "G-P6JYDELD8G",
});

const DB_URL = FIREBASE_CONFIG.databaseURL.replace(/\/$/, "");
const ROOM_KEY = "orbis:mp:room";
const ROLE_KEY = "orbis:mp:role";
const CLIENT_ID_KEY = "orbis:mp:clientId";

const COUNTRY_ALIASES = {
  turkiye: "turkey",
  "türkiye": "turkey",
  almanya: "germany",
  fransa: "france",
  ingiltere: "united kingdom",
  "birlesik krallik": "united kingdom",
  "birleşik krallık": "united kingdom",
  italya: "italy",
  ispanya: "spain",
  rusya: "russia",
  abd: "united states",
  amerika: "united states",
  "amerika birlesik devletleri": "united states",
  "amerika birleşik devletleri": "united states",
  cin: "china",
  "çin": "china",
  japonya: "japan",
  brezilya: "brazil",
  misir: "egypt",
  "mısır": "egypt",
  iran: "iran",
  yunanistan: "greece",
  polonya: "poland",
  ukrayna: "ukraine",
  hindistan: "india",
  "suudi arabistan": "saudi arabia",
  "guney kore": "south korea",
  "güney kore": "south korea",
  kanada: "canada",
  azerbaycan: "azerbaijan",
  israil: "israel",
  suriye: "syria",
  irak: "iraq",
};

export const normalizeCountryKey = (name) => {
  const raw = String(name || "")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFKC");
  return COUNTRY_ALIASES[raw] || raw;
};

export const toEnglishCountryName = (name) => {
  const key = normalizeCountryKey(name);
  if (!key) return "";
  return key.replace(/\b\w/g, (c) => c.toUpperCase());
};

export const countryNamesMatch = (a, b) => {
  const ka = normalizeCountryKey(a);
  const kb = normalizeCountryKey(b);
  return Boolean(ka && kb && ka === kb);
};

export const getClientId = () => {
  try {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = `p_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return `p_${Math.random().toString(36).slice(2, 10)}`;
  }
};

export const generateRoomId = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
};

export const getShareLink = (roomId) => {
  if (typeof window === "undefined" || !roomId) return "";
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomId);
  return url.toString();
};

export const getRoomIdFromUrl = () => {
  if (typeof window === "undefined") return "";
  try {
    return (new URLSearchParams(window.location.search).get("room") || "").trim().toUpperCase();
  } catch {
    return "";
  }
};

export const getSavedSession = () => {
  try {
    return {
      roomId: localStorage.getItem(ROOM_KEY) || "",
      role: localStorage.getItem(ROLE_KEY) || "",
    };
  } catch {
    return { roomId: "", role: "" };
  }
};

export const saveSession = (roomId, role) => {
  try {
    if (roomId) localStorage.setItem(ROOM_KEY, roomId);
    else localStorage.removeItem(ROOM_KEY);
    if (role) localStorage.setItem(ROLE_KEY, role);
    else localStorage.removeItem(ROLE_KEY);
  } catch { /* private mode */ }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("orbis:mp-session", { detail: { roomId: roomId || "", role: role || "" } }));
  }
};

const roomPath = (roomId, sub = "") => `${DB_URL}/orbis_rooms/${encodeURIComponent(roomId)}${sub ? `/${sub}` : ""}.json`;

const fbFetch = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (!res.ok) {
    throw new Error(`Firebase HTTP ${res.status}`);
  }
  return res.json();
};

export const createRoom = async ({ hostName = "Ev Sahibi", scenarioName = "", hostCountry = "" } = {}) => {
  const roomId = generateRoomId();
  const hostId = getClientId();
  const payload = {
    roomId,
    hostId,
    hostName,
    scenarioName,
    createdAt: Date.now(),
    status: "open",
    players: {
      [hostId]: {
        id: hostId,
        name: hostName,
        country: hostCountry || "Belirtilmedi",
        role: "host",
        joinedAt: Date.now(),
      },
    },
    requests: {},
    syncVersion: 1,
  };
  await fbFetch(roomPath(roomId), { method: "PUT", body: JSON.stringify(payload) });
  saveSession(roomId, "host");
  return payload;
};

export const fetchRoom = async (roomId) => {
  if (!roomId) return null;
  return fbFetch(roomPath(roomId), { method: "GET" });
};

export const requestJoinRoom = async ({ roomId, playerName, country }) => {
  const clientId = getClientId();
  const req = {
    id: clientId,
    name: (playerName || "Oyuncu").trim().slice(0, 40),
    country: (country || "").trim().slice(0, 60),
    status: "pending",
    requestedAt: Date.now(),
  };
  await fbFetch(roomPath(roomId, `requests/${clientId}`), {
    method: "PUT",
    body: JSON.stringify(req),
  });
  saveSession(roomId, "guest");
  return req;
};

export const respondJoinRequest = async ({ roomId, playerId, accept, playerData }) => {
  if (accept) {
    await fbFetch(roomPath(roomId, `players/${playerId}`), {
      method: "PUT",
      body: JSON.stringify({
        id: playerId,
        name: playerData?.name || "Oyuncu",
        country: playerData?.country || "Belirtilmedi",
        role: "guest",
        joinedAt: Date.now(),
      }),
    });
  }
  await fbFetch(roomPath(roomId, `requests/${playerId}/status`), {
    method: "PUT",
    body: JSON.stringify(accept ? "accepted" : "rejected"),
  });
};

export const sendRoomMessage = async ({ roomId, fromName, fromCountry, toCountry = "ALL", text }) => {
  if (!roomId || !text?.trim()) return null;
  const msgId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const msg = {
    id: msgId,
    fromId: getClientId(),
    fromName: (fromName || "Oyuncu").slice(0, 40),
    fromCountry: (fromCountry || "Belirtilmedi").slice(0, 60),
    toCountry: (toCountry || "ALL").slice(0, 60),
    text: text.trim().slice(0, 1000),
    sentAt: Date.now(),
  };
  await fbFetch(roomPath(roomId, `messages/${msgId}`), {
    method: "PUT",
    body: JSON.stringify(msg),
  });
  return msg;
};

export const parseMapSyncOverrides = (sync) => {
  if (!sync || typeof sync !== "object") return {};
  if (typeof sync.overridesJson === "string" && sync.overridesJson.trim()) {
    try {
      const parsed = JSON.parse(sync.overridesJson);
      if (parsed && typeof parsed === "object") return parsed;
    } catch { /* ignore */ }
  }
  if (sync.regionOwnershipOverrides && typeof sync.regionOwnershipOverrides === "object") {
    return sync.regionOwnershipOverrides;
  }
  return {};
};

export const publishMapSync = async ({ roomId, regionOwnershipOverrides = {}, gameDate = "", currentDate = "", round = null, lastAction = "" }) => {
  if (!roomId) return null;
  const resolvedDate = String(gameDate || currentDate || "");
  const payload = {
    updatedAt: Date.now(),
    by: getClientId(),
    gameDate: resolvedDate,
    currentDate: resolvedDate,
    round: Number.isFinite(Number(round)) && Number(round) > 0 ? Math.trunc(Number(round)) : null,
    lastAction: String(lastAction || "").slice(0, 200),
    // Store as JSON string because Firebase RTDB forbids '.' inside object keys (e.g. "TUR.1_1").
    overridesJson: JSON.stringify(regionOwnershipOverrides || {}),
    overrideCount: Object.keys(regionOwnershipOverrides || {}).length,
  };
  await fbFetch(roomPath(roomId, "mapSync"), {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return payload;
};

export const setTurnReady = async ({ roomId, days = 1, mode = "jump", country = "" }) => {
  if (!roomId) return null;
  const clientId = getClientId();
  const payload = {
    id: clientId,
    days: Number(days) || 1,
    mode: String(mode || "jump"),
    country: String(country || ""),
    readyAt: Date.now(),
  };
  await fbFetch(roomPath(roomId, `turnReady/${clientId}`), {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return payload;
};

export const clearTurnReady = async (roomId) => {
  if (!roomId) return;
  try {
    await fbFetch(roomPath(roomId, "turnReady"), { method: "DELETE" });
  } catch { /* ignore */ }
};

export const ONLINE_TIMEOUT_MS = 25000;

export const isPlayerOnline = (player, now = Date.now()) => {
  const seen = Number(player?.lastSeen || player?.joinedAt || 0);
  if (!Number.isFinite(seen) || seen <= 0) return false;
  return now - seen <= ONLINE_TIMEOUT_MS;
};

export const updatePresence = async (roomId) => {
  if (!roomId) return;
  const clientId = getClientId();
  try {
    await fbFetch(roomPath(roomId, `players/${clientId}/lastSeen`), {
      method: "PUT",
      body: JSON.stringify(Date.now()),
    });
  } catch { /* ignore */ }
};

export const kickPlayer = async (roomId, playerId) => {
  if (!roomId || !playerId) return;
  await fbFetch(roomPath(roomId, `players/${playerId}`), { method: "DELETE" });
  try {
    await fbFetch(roomPath(roomId, `turnReady/${playerId}`), { method: "DELETE" });
  } catch { /* ignore */ }
};

export const buildLiveCountryOptions = (regions = [], overrides = null, takenList = []) => {
  const counts = new Map();
  const safeOverrides = overrides && typeof overrides === "object" ? overrides : {};
  for (const r of Array.isArray(regions) ? regions : []) {
    const id = r?.id != null ? String(r.id) : "";
    const rawOwner = id && safeOverrides[id] !== undefined
      ? safeOverrides[id]
      : (r?.owner ?? r?.gid0 ?? "");
    const owner = String(rawOwner || "").trim();
    if (!owner) continue;
    counts.set(owner, (counts.get(owner) || 0) + 1);
  }
  const taken = Array.isArray(takenList) ? takenList.filter(Boolean) : [];
  return [...counts.entries()]
    .filter(([, count]) => count > 0)
    .map(([code, regionCount]) => {
      const name = toEnglishCountryName(code) || code;
      const isTaken = taken.some((t) => countryNamesMatch(t, code) || countryNamesMatch(t, name));
      return { code, name, regionCount, taken: isTaken };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
};

export const closeRoom = async (roomId) => {
  if (!roomId) return;
  try {
    await fbFetch(roomPath(roomId), { method: "DELETE" });
  } catch { /* ignore */ }
  saveSession("", "");
};

export const subscribeRoom = (roomId, onUpdate, onError) => {
  if (!roomId) return () => {};
  let stopped = false;
  let pollTimer = null;
  let es = null;
  let inFlight = false;
  let lastSig = "";

  const pollOnce = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      const data = await fetchRoom(roomId);
      if (!stopped) {
        const sig = JSON.stringify(data ?? null);
        if (sig !== lastSig) {
          lastSig = sig;
          onUpdate(data);
        }
      }
    } catch (err) {
      if (!stopped && onError) onError(err);
    } finally {
      inFlight = false;
    }
  };

  const startPolling = () => {
    if (stopped || pollTimer) return;
    pollOnce();
    pollTimer = setInterval(pollOnce, 2500);
  };

  if (typeof EventSource !== "undefined") {
    try {
      es = new EventSource(roomPath(roomId));
      es.addEventListener("put", () => { pollOnce(); });
      es.addEventListener("patch", () => { pollOnce(); });
      es.onerror = () => {
        if (es) { try { es.close(); } catch { /* ignore */ } es = null; }
        startPolling();
      };
    } catch {
      startPolling();
    }
  } else {
    startPolling();
  }

  pollOnce();

  return () => {
    stopped = true;
    if (es) { try { es.close(); } catch { /* ignore */ } }
    if (pollTimer) clearInterval(pollTimer);
  };
};
