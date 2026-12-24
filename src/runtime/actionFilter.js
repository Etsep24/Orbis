// Configurable action & message guard for ORBIS.
// Matches are treated as unrecognized so they are ignored by the game and AI.
const BLOCKED_TERMS = [
  "pkk",
  "ypg",
  "pyd",
  "fetö",
  "feto",
  "işid",
  "isid",
  "daeş",
  "daes",
  "kürdistan kur",
  "kurdistan kur",
  "kürdistan kurul",
  "kurdistan kurul",
  "türkiye bölün",
  "turkiye bolun",
  "türkiyeyi böl",
  "turkiyeyi bol",
  "kürdistan devlet",
  "kurdistan devlet",
];

const normalizeText = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();

export const isBlockedActionText = (text) => {
  const normalized = normalizeText(text);
  if (!normalized) return false;
  return BLOCKED_TERMS.some((term) => normalized.includes(term));
};

export const UNRECOGNIZED_REPLY = "Mesajınız veya eyleminiz algılanamadı. Lütfen geçerli bir diplomatik ifade yazın.";
