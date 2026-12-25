import test from "node:test";
import assert from "node:assert/strict";
import { countryNamesMatch, normalizeCountryKey, generateRoomId } from "./multiplayer.js";
import { isBlockedActionText } from "./actionFilter.js";

test("countryNamesMatch matches Turkish and English names reliably", () => {
  assert.equal(countryNamesMatch("Rusya", "Russia"), true);
  assert.equal(countryNamesMatch("Türkiye", "Turkey"), true);
  assert.equal(countryNamesMatch("Almanya", "Germany"), true);
  assert.equal(countryNamesMatch("Suudi Arabistan", "Saudi Arabia"), true);
  assert.equal(countryNamesMatch("ABD", "United States"), true);
  assert.equal(countryNamesMatch("Fransa", "Germany"), false);
  assert.equal(normalizeCountryKey("Çin"), "china");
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
