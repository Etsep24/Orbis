import test from "node:test";
import assert from "node:assert/strict";
import { ONLINE_TIMEOUT_MS, buildLiveCountryOptions, countryNamesMatch, isPlayerOnline, normalizeCountryKey, generateRoomId } from "./multiplayer.js";
import { isBlockedActionText } from "./actionFilter.js";

test("isPlayerOnline detects active vs offline players accurately", () => {
  const now = 1_000_000;
  assert.equal(isPlayerOnline({ lastSeen: now - 5_000 }, now), true);
  assert.equal(isPlayerOnline({ lastSeen: now - ONLINE_TIMEOUT_MS - 1 }, now), false);
  assert.equal(isPlayerOnline({}, now), false);
});

test("countryNamesMatch matches Turkish and English names reliably", () => {
  assert.equal(countryNamesMatch("Rusya", "Russia"), true);
  assert.equal(countryNamesMatch("Türkiye", "Turkey"), true);
  assert.equal(countryNamesMatch("Almanya", "Germany"), true);
  assert.equal(countryNamesMatch("Suudi Arabistan", "Saudi Arabia"), true);
  assert.equal(countryNamesMatch("ABD", "United States"), true);
  assert.equal(countryNamesMatch("Fransa", "Germany"), false);
  assert.equal(normalizeCountryKey("Çin"), "china");
});

test("buildLiveCountryOptions excludes conquered countries and marks taken ones", () => {
  const regions = [
    { id: "IRN.1_1", owner: "Iran" },
    { id: "TUR.1_1", owner: "Turkey" },
    { id: "AZE.1_1", owner: "Azerbaijan" },
  ];
  // Iran's only region was conquered by Azerbaijan
  const overrides = { "IRN.1_1": "Azerbaijan" };
  const opts = buildLiveCountryOptions(regions, overrides, ["Türkiye"]);
  assert.equal(opts.find((c) => c.name === "Iran"), undefined);
  assert.equal(opts.find((c) => c.name === "Azerbaijan")?.regionCount, 2);
  assert.equal(opts.find((c) => c.name === "Turkey")?.taken, true);
  assert.equal(opts.find((c) => c.name === "Azerbaijan")?.taken, false);
});

test("generateRoomId creates 6-char uppercase room codes", () => {
  const id = generateRoomId();
  assert.match(id, /^[A-Z0-9]{6}$/);
});

test("isBlockedActionText blocks configured terms and allows normal diplomacy", () => {
  assert.equal(isBlockedActionText("pkk saldırısı"), true);
  assert.equal(isBlockedActionText("türkiye bölünüp kürdistan kurulsun"), true);
  assert.equal(isBlockedActionText("Ticaret anlaşması imzalayalım"), false);
});
