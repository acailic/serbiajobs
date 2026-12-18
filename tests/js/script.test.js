import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { currentScript, rememberScript, searchKey, toCyrillic, toLatin } from "../../site/js/script.js";

// The same cases as tests/test_srtext.py: the page and the pipeline must transliterate alike.
const ROUND_TRIPS = [
  ["Nosioci izvršnih i zakonodavnih funkcija", "Носиоци извршних и законодавних функција"],
  ["Inženjeri, stručni saradnici i tehničari", "Инжењери, стручни сарадници и техничари"],
  ["Rukovaoci mašinama i postrojenjima, monteri i vozači", "Руковаоци машинама и постројењима, монтери и возачи"],
  ["Ljubav, njiva, džungla, Đorđe", "Љубав, њива, џунгла, Ђорђе"],
]
const CAPITALS = [
  ["LJUBAV", "ЉУБАВ"],
  ["Ljubav", "Љубав"],
]
const PROTECTED = [
  ["Izvor: ILO, Eurostat i RZS", "Извор: ILO, Eurostat и РЗС"],
  ["GitHub Pages", "GitHub Pages"],
  ["AI i zanimanja u Srbiji, CC BY 4.0", "AI и занимања у Србији, CC BY 4.0"],
]
const SEARCH_CASES = [
  ["Метеоролози", "meteorolozi"],
  ["Programeri", "programeri"],
  ["Đorđe", "djordje"],
  ["džungla", "dzungla"],
  ["Čistaci i pomoćno osoblje", "cistaci i pomocno osoblje"],
  ["Inženjeri  (elektrotehnika)", "inzenjeri elektrotehnika"],
]

test("Latin becomes Cyrillic and comes back", () => {
  for (const [latin, cyrillic] of ROUND_TRIPS) {
    assert.equal(toCyrillic(latin), cyrillic);
    assert.equal(toLatin(cyrillic), latin);
  }
});

test("Capitals give capital digraphs", () => {
  for (const [latin, cyrillic] of CAPITALS) {
    assert.equal(toCyrillic(latin), cyrillic);
    assert.equal(toLatin(cyrillic), latin);
  }
});

test("Protected names stay Latin", () => {
  for (const [text, cyrillic] of PROTECTED) assert.equal(toCyrillic(text), cyrillic);
});

test("The search key is lowercase ASCII from either script", () => {
  for (const [text, key] of SEARCH_CASES) assert.equal(searchKey(text), key);
  assert.equal(searchKey(""), "");
  assert.equal(searchKey(null), "");
  assert.equal(searchKey(undefined), "");
});

test("A word in another script: Cyrillic letters are converted and the rest passes through, as the pipeline does", () => {
  assert.equal(toLatin("Młodzież"), "Młodzież");
  assert.equal(toLatin("Камиński"), "Kamiński");
  assert.equal(toCyrillic("Kamiński, Ładna"), "Камиńски, Łадна");
});

// The page reads the script from the address, then from the last choice, then Latin.
function browser(addressScript, saved) {
  globalThis.location = { search: addressScript ? `?script=${addressScript}` : "" };
  const store = new Map(saved ? [["serbiajobs.script", saved]] : []);
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) };
  return store;
}
function noBrowser() {
  delete globalThis.location;
  delete globalThis.localStorage;
}

test("The script of the page: the address wins, then the last choice, then Latin", (t) => {
  try {
    browser("", null);
    assert.equal(currentScript(), "lat");
    browser("", "cyr");
    assert.equal(currentScript(), "cyr");
    browser("lat", "cyr");
    assert.equal(currentScript(), "lat");
    browser("cyr", "lat");
    assert.equal(currentScript(), "cyr");
    const store = browser("", null);
    rememberScript("cyr");
    assert.equal(store.get("serbiajobs.script"), "cyr");
    assert.equal(currentScript(), "cyr");
  } finally {
    noBrowser();
  }
});

test("Without a browser the page is Latin", () => {
  noBrowser();
  assert.equal(currentScript(), "lat");
  rememberScript("cyr");
  assert.equal(currentScript(), "lat");
});

// site/data.json is generated. When it is there, every Serbian name in it must transliterate to the Cyrillic
// the pipeline stored.
test("Every Serbian name in site/data.json agrees with the pipeline", { skip: !exists("../../site/data.json") }, () => {
  const data = JSON.parse(readFileSync(new URL("../../site/data.json", import.meta.url), "utf8"));
  let checked = 0;
  const check = (name) => {
    assert.equal(toCyrillic(name.lat), name.cyr);
    assert.equal(toLatin(name.cyr), name.lat);
    checked += 1;
  };
  for (const member of [...data.groups, ...data.submajors]) check(member.name);
  for (const occupation of data.occupations) {
    if (occupation.name_source !== "rzs") continue;
    check(occupation.name);
    occupation.synonyms.lat.forEach((latin, k) => check({ lat: latin, cyr: occupation.synonyms.cyr[k] }));
  }
  assert.ok(checked > 3000, `only ${checked} names checked`);
});

function exists(path) {
  try {
    readFileSync(new URL(path, import.meta.url));
    return true;
  } catch (error) {
    return false;
  }
}
