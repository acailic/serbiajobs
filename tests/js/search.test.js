import assert from "node:assert/strict";
import { test } from "node:test";
import { toCyrillic } from "../../site/js/script.js";
import { buildIndex, search } from "../../site/js/search.js";
import { both, synonyms } from "./sample.js";

const occupations = [
  { code: "2512", name: both("Programeri softvera"), synonyms: synonyms(["Programer aplikacija"]) },
  { code: "2511", name: both("Programeri aplikacija"), synonyms: synonyms([]) },
  { code: "3513", name: both("Stručni saradnici za kompjuterske mreže"), synonyms: synonyms(["Tehničar za mreže"]) },
  { code: "2421", name: both("Meteorolozi"), synonyms: synonyms([]) },
  { code: "2422", name: both("Poljoprivredni tehničari"), synonyms: synonyms(["Meteorološki tehničar"]) },
];
const index = buildIndex(occupations);
const codes = (...args) => search(index, ...args).map((hit) => hit.code);

test("An empty query finds nothing", () => {
  assert.deepEqual(codes(""), []);
  assert.deepEqual(codes("   "), []);
});

test("A name that starts with the query comes first, then in the order of the codes", () => {
  assert.deepEqual(codes("programeri"), ["2511", "2512"]);
});

test("A hit on a name comes before a hit on a synonym", () => {
  assert.deepEqual(codes("meteorolo"), ["2421", "2422"]);
  assert.deepEqual(codes("meteorolozi"), ["2421"]);
  assert.deepEqual(codes("meteoroloski"), ["2422"]);
});

test("The query may come in either script and without diacritics", () => {
  assert.deepEqual(codes(toCyrillic("Meteorolozi")), ["2421"]);
  assert.deepEqual(codes("PROGRAMER"), ["2511", "2512"]);
  assert.deepEqual(codes("strucni saradnici"), ["3513"]);
  assert.deepEqual(codes("tehnicar"), ["2422", "3513"]);
});

test("A hit says which synonym matched; a hit on a name says nothing", () => {
  assert.deepEqual(search(index, "programer aplikacija"), [{ code: "2512", via: "Programer aplikacija" }]);
  assert.deepEqual(search(index, "programeri softvera"), [{ code: "2512", via: "" }]);
  assert.deepEqual(search(index, "tehnicar za mreze"), [{ code: "3513", via: "Tehničar za mreže" }]);
});

test("At most twelve results are shown", () => {
  const many = buildIndex(Array.from({ length: 30 }, (_, k) =>
    ({ code: String(1000 + k), name: both(`Zanimanje ${k}`), synonyms: synonyms([]) })));
  assert.equal(search(many, "zanimanje").length, 12);
  assert.equal(search(many, "zanimanje", 2).length, 2);
  assert.deepEqual(search(many, "zanimanje")[0], { code: "1000", via: "" });
});
