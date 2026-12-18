# serbiajobs site — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The static site of section 7 of the design: a nested treemap of 10 major groups and 43 sub-major groups sized by the number of employed, with three layers of colour, a panel that lists the occupations and shows their cards, a search that works in both scripts, addresses for every level, a method panel and a footer with the attributions. Every point is checked by a script in headless Chromium.

**Architecture:** Static files under `site/`, without a build step. `index.html` loads the vendored d3 as a global and `js/app.js` as an ES module. Eight modules only compute — transliteration and the script of the page, the words of the interface, number formats, addresses, search, values and layout of the map, the panel, and the method panel with the footer — and run in Node, where they are tested. Two modules touch the page — `render.js` draws the map with d3 and `app.js` reads the address, wires the controls and renders — and are checked in a browser by `scripts/smoke.mjs`. The page reads `site/data.json`, which the pipeline plan's Task 5 writes.

**Tech Stack:** HTML, CSS, JavaScript as ES modules, d3 7.9.0 vendored with its licence, `node:test` and `node:assert/strict` for the tests, Playwright for the browser check. Playwright is installed globally on the machine and is not a dependency of the project.

## Global Constraints

- The design is `docs/superpowers/specs/2026-12-18-serbiajobs-design.md`. Read section 7 first.
- No build step and no bundler. The one `package.json`, at the root of the repository, says only that the JavaScript files are ES modules, so that neither Node nor a reader has to guess: it has no scripts and no dependencies. At runtime the site asks nothing from any other server: no CDN and no web fonts.
- Comments and identifiers are in English. Text that the page shows is authored in Serbian Latin.
- Cyrillic is never typed by hand. `site/js/script.js` carries the tables and the rules of `pipeline/core/srtext.py`, and `tests/js/script.test.js` runs the same cases against it, plus every Serbian name of `site/data.json` when that file exists. The file below is complete: the tables were generated from the Python module.
- The honesty rule of section 4: every number carries one label, **RZS**, **ILO** or **model**; a value that was not published says `nije objavljeno`, a value the source flagged says `manje pouzdano`. Nothing on the page is estimated. The only arithmetic is the unweighted mean of the scores of a tile and rounding for display.
- Text from the data, and everything a model wrote, reaches the page through `escapeHtml`.
- Tests run with `node --test "tests/js/**/*.test.js"` from the repository root, on Node 22 or later. The quotes matter: without them Node 22 runs no tests and reports a pass.
- **Task 1 and Task 2 run one after the other.** Task 1 needs nothing but Node and the vendored d3. Task 2 needs a built `site/data.json` and the pages of `site/z/` committed on `main`, because the browser check opens the page of an occupation. A task creates and modifies only the files listed under its **Files**.

## Contract: `site/data.json`

Written by the pipeline's `build` stage and committed. The site reads it and changes nothing in it.

```
{
  "meta": {"lfs": {"dataset", "geo", "sex", "age", "year", "rzs_dataset", "retrieved"}, "ilo": {…}, "wages": {"source", "table", "year"},
            "llm": {"model": string | null, "scored": string | null}, "built", "counts": {"occupations": 427, "submajors": 43, "groups": 10}},
  "groups":    [{"code": "2", "name": {"lat", "cyr"}, "employed": 539500, "reliability": "ok" | "low",
                  "wage_annual_mean": 2009371 | null, "wage_annual_median": … | null, "wage_reliability": "ok" | "low" | "none"} …],
  "submajors": [{"code": "22", "name": {"lat", "cyr"}, "group": "2", "employed": 60400 | null, "reliability": "ok" | "low"} …],
  "occupations": [{"code": "2512", "name": {"lat", "cyr"}, "name_source": "rzs" | "isco-en",
                    "synonyms": {"lat": […], "cyr": […]}, "title_en", "submajor": "25", "group": "2",
                    "ilo": {"score": 0.43, "sd": 0.08, "category", "category_sr": {"lat", "cyr"}, "tasks": 6},
                    "llm": null | {"score": 8, "rationale": {"lat", "cyr"}}} …]
}
```

`employed` is a number of persons or `null` when it was not published. `reliability` is `low` when the source flagged the value. A group object has the `wage_*` fields; a sub-major group has `group`. `llm` is `null` before the score stage has run. The static page of an occupation is `site/z/<code>.html`, with a link back to `index.html#/<code>`.

---

### Task 1: The eight modules that only compute, and their tests

**Files:**
- Download: `site/vendor/d3.v7.min.js`, `site/vendor/d3.LICENSE`
- Create: `package.json`
- Create: `site/js/script.js`, `site/js/strings.js`, `site/js/format.js`, `site/js/address.js`, `site/js/search.js`, `site/js/treemap.js`, `site/js/panel.js`, `site/js/about.js`
- Create: `tests/js/sample.js`, `tests/js/script.test.js`, `tests/js/format.test.js`, `tests/js/address.test.js`, `tests/js/search.test.js`, `tests/js/treemap.test.js`, `tests/js/panel.test.js`, `tests/js/about.test.js`

**Interfaces:**
- `script.js`: `toCyrillic(text)`, `toLatin(text)`, `searchKey(text)`, `currentScript()`, `rememberScript(script)`; the tables `L2C`, `C2L`, `L2C_DIGRAPHS`, `C2L_DIGRAPHS`, `PROTECTED`.
- `strings.js`: `STRINGS` (the words of the interface, in Serbian Latin), `t(text)`, `ui(key)`, `SERVE_COMMAND`.
- `format.js`: `missing(value)`, `round100(value)`, `iloScore(score)`, `employed(value)`, `wage(value)`.
- `address.js`: `parse(hash)`, `forCode(code)`, `parent(code)`.
- `search.js`: `buildIndex(occupations)`, `search(index, query, limit = 12)` → `[{code, via}]`.
- `treemap.js`: `LAYERS`, `GREY`, `mean(values)`, `occupationValue(occupation, layer)`, `tileValue(occupations, layer)`, `wageMax(groups)`, `scaleMax(layer, groups)`, `colorFor(layer, value, max)`, `textColor(fill)`, `valueText(layer, value)`, `valueCaption(layer, value)`, `numberLabel(layer)`, `STRIP_WIDTH`, `GAP`, `layout(d3, members, width, height)`.
- `panel.js`: `escapeHtml(text)`, `NEUTRAL`, `textOf(bilingual)`, `prepare(data, layer)` → a view with `value`, `fill`, `number`, `group`, `submajor`, `occupation`, `submajorsOf`, `occupationsOf`, `jobFill`; `card(view, occupation)`, `panel(view, selection)`, `legendHtml(view)`, `tooltipText(view, member)`.
- `about.js`: `rzsSource()`, `methodHtml(data)`, `footerHtml(data)`.

- [ ] **Step 1: Download d3 with its licence, and declare the module type**

```bash
mkdir -p site/vendor
curl -sSfL -o site/vendor/d3.v7.min.js https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js
curl -sSfL -o site/vendor/d3.LICENSE https://cdn.jsdelivr.net/npm/d3@7.9.0/LICENSE
sha256sum site/vendor/d3.v7.min.js site/vendor/d3.LICENSE
```

Then create `package.json` at the root of the repository:

```json
{
  "name": "serbiajobs",
  "private": true,
  "type": "module"
}
```

Without it, Node 22 prints `MODULE_TYPELESS_PACKAGE_JSON` for every file it has to guess about.

Expected: `f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539` for `d3.v7.min.js` (279,706 bytes) and `3e6849627f74ff73c257a3ae1efb574015d94fc1035c05ec3c15805165efcbc4` for `d3.LICENSE` (731 bytes). Stop and report if either differs: the site must not ship a file nobody has looked at.

- [ ] **Step 2: Write the failing tests**

Create `tests/js/sample.js`:

```javascript
// A small site/data.json for the tests of the page: two major groups, three sub-major groups, four occupations.
import { toCyrillic } from "../../site/js/script.js";

export const both = (latin) => ({ lat: latin, cyr: toCyrillic(latin) });
export const synonyms = (lat) => ({ lat, cyr: lat.map(toCyrillic) });

const occupation = (code, name, score, llm, extra = {}) => ({
  code, name: both(name), name_source: "rzs", synonyms: synonyms([]), title_en: name,
  submajor: code.slice(0, 2), group: code[0],
  ilo: { score, sd: 0.05, category: "Exposed: Gradient 2", category_sr: both("Umerena izloženost."), tasks: 6 },
  llm,
  ...extra,
});

export function sample() {
  return {
    meta: {
      lfs: { year: 2025, retrieved: "2026-12-18T10:20:57+00:00" },
      wages: { year: 2022 },
      llm: { model: "glm-test", scored: "2026-12-18T11:00:00+00:00" },
      counts: { occupations: 4, submajors: 3, groups: 2 },
    },
    groups: [
      { code: "2", name: both("Stručnjaci i umetnici"), employed: 1000, reliability: "ok",
        wage_annual_mean: 2000000, wage_annual_median: 1400000, wage_reliability: "ok" },
      { code: "9", name: both("Jednostavna zanimanja"), employed: 600, reliability: "low",
        wage_annual_mean: null, wage_annual_median: null, wage_reliability: "none" },
    ],
    submajors: [
      { code: "25", name: both("Softverski stručnjaci"), group: "2", employed: 600, reliability: "ok" },
      { code: "26", name: both("Pravni stručnjaci"), group: "2", employed: 400, reliability: "ok" },
      { code: "95", name: both("Ulični prodavci"), group: "9", employed: null, reliability: "low" },
    ],
    occupations: [
      occupation("2511", "Programeri aplikacija", 0.4, null),
      occupation("2512", "Programeri softvera", 0.9,
        { score: 9, rationale: { lat: "Skoro svi <zadaci> su na računaru & više.",
          cyr: toCyrillic("Skoro svi zadaci su na računaru i više.") } }),
      occupation("2519", "Sistem-analitičari", 0.6, { score: 5, rationale: both("Pola zadataka je na računaru.") }),
      occupation("2619", "Legal and Social Professionals", 0.3, { score: 2, rationale: both("Zadaci su uglavnom lični.") },
        { name_source: "isco-en" }),
    ],
  };
}
```

Create `tests/js/script.test.js`:

```javascript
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
```

Create `tests/js/format.test.js`:

```javascript
import assert from "node:assert/strict";
import { test } from "node:test";
import { employed, iloScore, missing, round100, wage } from "../../site/js/format.js";
import { toCyrillic } from "../../site/js/script.js";

test("Numbers are grouped with a dot, as numbers are written in Serbian", () => {
  assert.equal(employed(114500), "114.500");
  assert.equal(wage(2009371), "2.009.371");
});

test("The number of employed is rounded to hundreds for display; a wage is printed as published", () => {
  assert.equal(round100(60432), 60400);
  assert.equal(employed(60432), "60.400");
  assert.equal(wage(1366633), "1.366.633");
  assert.equal(employed(0), "0");
});

test("A value that was not published says so, in the script of the page", () => {
  assert.equal(employed(null), "nije objavljeno");
  assert.equal(wage(undefined), "nije objavljeno");
  assert.ok(missing(null) && missing(undefined) && !missing(0));
  globalThis.location = { search: "?script=cyr" };
  try {
    assert.equal(employed(null), toCyrillic("nije objavljeno"));
  } finally {
    delete globalThis.location;
  }
});

test("The ILO score is shown whole, from 0 to 100", () => {
  assert.equal(iloScore(0.43), 43);
  assert.equal(iloScore(0.4266), 43);
  assert.equal(iloScore(0), 0);
  assert.equal(iloScore(1), 100);
});
```

Create `tests/js/address.test.js`:

```javascript
import assert from "node:assert/strict";
import { test } from "node:test";
import { forCode, parent, parse } from "../../site/js/address.js";

test("The address names a major group, a sub-major group or an occupation", () => {
  assert.equal(parse("#/2"), "2");
  assert.equal(parse("#/25"), "25");
  assert.equal(parse("#/2512"), "2512");
  assert.equal(parse("#/0"), "0");
  assert.equal(parse("#/01"), "01");
});

test("Anything else is the plain map", () => {
  for (const hash of ["", "#", "#/", "#/abc", "#/25121", "#2512", "#/25/12", null, undefined]) {
    assert.equal(parse(hash), null, String(hash));
  }
});

test("The address of a code, and the parent on each level", () => {
  assert.equal(forCode("2512"), "#/2512");
  assert.equal(parent("2512"), "25");
  assert.equal(parent("25"), "2");
  assert.equal(parent("2"), null);
});
```

Create `tests/js/search.test.js`:

```javascript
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
```

Create `tests/js/treemap.test.js`:

```javascript
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { colorFor, layout, mean, occupationValue, scaleMax, tileValue, valueCaption, valueText, wageMax } from "../../site/js/treemap.js";

// d3 is vendored as a script for the browser. In Node it runs the way a browser runs a classic script: a require()
// would read it as an ES module, because this package declares that type.
const d3 = (() => {
  const module = { exports: {} };
  const source = readFileSync(new URL("../../site/vendor/d3.v7.min.js", import.meta.url), "utf8");
  new Function("module", "exports", source)(module, module.exports);
  return module.exports;
})();

const occupation = (score, model) => ({ ilo: { score }, llm: model === null ? null : { score: model } });

test("The mean leaves out what has no value, and is null when nothing has one", () => {
  assert.equal(mean([2, 4]), 3);
  assert.equal(mean([2, null, 4, undefined]), 3);
  assert.equal(mean([null]), null);
  assert.equal(mean([]), null);
});

test("A tile's value is the unweighted mean of the scores of its occupations", () => {
  // 90, 40 and 60 in one sub-major group, 30 in a smaller one: 55, whatever the sizes of the groups.
  const inside = [occupation(0.9, 9), occupation(0.4, null), occupation(0.6, 5), occupation(0.3, 2)];
  assert.equal(tileValue(inside, "ilo"), 55);
  assert.equal(tileValue(inside, "model"), mean([9, 5, 2]));
  assert.equal(tileValue([occupation(0.5, null)], "model"), null);
  assert.equal(tileValue(inside, "wage"), null);  // wages belong to a major group
  assert.equal(occupationValue(occupation(0.4266, 7), "ilo"), 43);
});

test("Colour: light is low, dark is high, the top of the scale is the last step", () => {
  assert.equal(colorFor("ilo", 0, 100), "#ffffb2");
  assert.equal(colorFor("ilo", 39, 100), "#fecc5c");
  assert.equal(colorFor("ilo", 54, 100), "#fd8d3c");
  assert.equal(colorFor("ilo", 100, 100), "#bd0026");
  assert.equal(colorFor("model", 10, 10), "#bd0026");
  assert.equal(colorFor("wage", 0, 2000000), "#edf8e9");
  assert.equal(colorFor("wage", 2000000, 2000000), "#006d2c");
  assert.equal(colorFor("ilo", null, 100), "#d9d9d9");
  assert.equal(colorFor("model", undefined, 10), "#d9d9d9");
});

test("The top of the wage scale is the highest mean wage, rounded up to a hundred thousand", () => {
  const groups = [{ wage_annual_mean: 2009371 }, { wage_annual_mean: 879025 }, { wage_annual_mean: null }];
  assert.equal(wageMax(groups), 2100000);
  assert.equal(wageMax([{ wage_annual_mean: null }]), 100000);  // no wage at all is still a scale
  assert.equal(scaleMax("wage", groups), 2100000);
  assert.equal(scaleMax("ilo", groups), 100);
  assert.equal(scaleMax("model", groups), 10);
});

test("The number of a tile, and the words under it", () => {
  assert.deepEqual([valueText("ilo", 54.4), valueCaption("ilo", 54.4)], ["54", "od 100"]);
  assert.deepEqual([valueText("model", 6.5), valueCaption("model", 6.5)], ["7", "od 10"]);
  assert.deepEqual([valueText("wage", 2009371), valueCaption("wage", 2009371)], ["2.009.371", "dinara godišnje"]);
  assert.deepEqual([valueText("wage", null), valueCaption("wage", null)], ["nije objavljeno", ""]);
  assert.deepEqual([valueText("ilo", null), valueCaption("ilo", null)], ["bez ocene ILO-a", ""]);
  assert.deepEqual([valueText("model", null), valueCaption("model", null)], ["model nije dao ocenu", ""]);
});

test("Layout: tiles fill the width by their value and a tile without a value is a strip on the right", () => {
  const members = [{ code: "11", value: 60 }, { code: "12", value: 30 }, { code: "13", value: 10 }, { code: "63", value: null }];
  const tiles = layout(d3, members, 400, 200);
  assert.deepEqual(tiles.map((tile) => tile.code), ["11", "12", "13", "63"]);
  const strip = tiles.find((tile) => tile.code === "63");
  assert.ok(strip.strip);
  assert.equal(strip.width, 14);
  assert.equal(strip.x, 400 - 14);
  assert.equal(strip.height, 200);
  const plain = tiles.filter((tile) => !tile.strip);
  for (const tile of plain) {
    assert.ok(tile.x >= 0 && tile.y >= 0 && tile.x + tile.width <= 400 - 16 + 1e-6 && tile.y + tile.height <= 200 + 1e-6);
    assert.ok(!tile.strip);
  }
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {  // no two tiles overlap
    const [first, second] = [plain[a], plain[b]];
    const apart = first.x + first.width <= second.x + 1e-6 || second.x + second.width <= first.x + 1e-6 ||
      first.y + first.height <= second.y + 1e-6 || second.y + second.height <= first.y + 1e-6;
    assert.ok(apart, `${first.code} overlaps ${second.code}`);
  }
  const total = plain.reduce((sum, tile) => sum + tile.width * tile.height, 0);
  assert.ok(total > (400 - 16) * 200 * 0.9 && total <= (400 - 16) * 200, String(total));
  // The biggest tile has the biggest area.
  const area = (code) => { const tile = tiles.find((t) => t.code === code); return tile.width * tile.height; };
  assert.ok(area("11") > area("12") && area("12") > area("13"));
});

test("Layout: nothing without a value means no strip; nothing with a value means strips only", () => {
  const tiles = layout(d3, [{ code: "95", value: null }, { code: "25", value: 100 }], 300, 150);
  assert.equal(tiles.filter((tile) => tile.strip).length, 1);
  assert.equal(tiles.find((tile) => tile.code === "25").width, 300 - 16);
  const only = layout(d3, [{ code: "95", value: null }], 300, 150);
  assert.deepEqual(only.map((tile) => tile.code), ["95"]);
});
```

Create `tests/js/panel.test.js`:

```javascript
import assert from "node:assert/strict";
import { test } from "node:test";
import { card, escapeHtml, legendHtml, panel, prepare, textOf, tooltipText } from "../../site/js/panel.js";
import { toCyrillic } from "../../site/js/script.js";
import { both, sample } from "./sample.js";

const data = sample();
const rows = (html) => (html.match(/class="row"/g) || []).length;

test("Text from the data is escaped before it is put into the page", () => {
  assert.equal(escapeHtml(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
});

test("The value of a tile is the mean of the occupations inside it; a wage belongs to a major group only", () => {
  const ilo = prepare(data, "ilo");
  assert.equal(ilo.value(ilo.group("2")), 55);  // 90, 40, 60 and 30, whatever the sizes of the sub-major groups
  assert.equal(ilo.value(ilo.submajor("25")), (90 + 40 + 60) / 3);
  assert.equal(ilo.value(ilo.submajor("95")), null);
  assert.equal(ilo.fill(ilo.submajor("95")), "#d9d9d9");
  assert.deepEqual(ilo.number(ilo.submajor("95")), ["bez ocene ILO-a", "", "ILO"]);
  const model = prepare(data, "model");
  assert.equal(model.value(model.submajor("25")), 7);  // 9 and 5: one occupation has no score
  const wages = prepare(data, "wage");
  assert.equal(wages.value(wages.group("2")), 2000000);
  assert.equal(wages.value(wages.submajor("25")), null);
  assert.equal(wages.fill(wages.submajor("25")), "#ececec");
  assert.deepEqual(wages.number(wages.submajor("25")), ["600", "zaposlenih", "RZS"]);
  assert.deepEqual(wages.number(wages.group("2")), ["2.000.000", "dinara godišnje", "RZS"]);
});

test("The whole map lists the major groups, each with its numbers and their sources", () => {
  const html = panel(prepare(data, "ilo"), null);
  assert.ok(html.includes("Stručnjaci i umetnici"));
  assert.ok(html.includes("1.000 zaposlenih · RZS"));
  assert.ok(html.includes("<b>55</b> od 100 · ILO"));
  assert.ok(html.includes("600 zaposlenih · manje pouzdano · RZS"));
  assert.ok(html.includes("bez ocene ILO-a · ILO"));  // group 9 holds no occupation with a score
  assert.equal(rows(html), 2);
});

test("A major group lists its sub-major groups only", () => {
  const html = panel(prepare(data, "ilo"), "2");
  assert.ok(html.includes("Softverski stručnjaci") && html.includes("Pravni stručnjaci"));
  assert.ok(!html.includes("Ulični prodavci"));
  assert.equal(rows(html), 2);
});

test("A sub-major group lists its occupations sorted by ILO score, highest first, each with both scores", () => {
  const html = panel(prepare(data, "ilo"), "25");
  const order = ["2512", "2519", "2511"].map((code) => html.indexOf(`data-code="${code}"`));
  assert.ok(order[0] < order[1] && order[1] < order[2], String(order));
  assert.ok(html.includes("ILO 90") && html.includes("model 9"));
  assert.ok(html.includes("ILO 40") && html.includes("model –"));  // no score from the model
  assert.ok(html.includes("Poredana po izloženosti po ILO-u, od najviše."));
});

test("A sub-major group with no occupation says that the classification divides it no further", () => {
  const html = panel(prepare(data, "ilo"), "95");
  assert.ok(html.includes("Klasifikacija ISCO-08 ovu podgrupu ne deli na zanimanja."));
  assert.ok(html.includes("nije objavljeno · manje pouzdano · RZS"));
});

test("The card: both scores, the wage of the major group with the RZS label, the share button and the page", () => {
  const html = card(prepare(data, "ilo"), data.occupations[1]);
  assert.ok(html.includes("Programeri softvera"));
  assert.ok(html.includes("<b>90</b> od 100 · ILO"));
  assert.ok(html.includes("<b>9</b> od 10 · model"));
  assert.ok(html.includes("<b>2.000.000</b> dinara godišnje · RZS"));
  assert.ok(html.includes("Istraživanje o strukturi zarada pokriva firme sa 10 i više zaposlenih"));
  assert.ok(html.includes('id="share"') && html.includes("Podeli"));
  assert.ok(html.includes('href="z/2512.html"'));
  // The explanation comes from a model: it is text, never markup.
  assert.ok(html.includes("&lt;zadaci&gt; su na računaru &amp; više."));
  assert.ok(!html.includes("<zadaci>"));
});

test("The card says when there is no model score, no wage or no Serbian name", () => {
  assert.ok(card(prepare(data, "ilo"), data.occupations[0]).includes("Model nije dao ocenu za ovo zanimanje."));
  const english = card(prepare(data, "ilo"), data.occupations[3]);
  assert.ok(english.includes("RZS nema srpski naziv za ovo zanimanje"));
  assert.ok(english.includes("Legal and Social Professionals"));
});

test("On hover, and to a screen reader, a tile names itself, its employed and its value with its source", () => {
  const view = prepare(data, "ilo");
  assert.equal(tooltipText(view, view.submajor("25")),
    "Softverski stručnjaci · 600 zaposlenih (RZS) · Izloženost po ILO-u: 63 od 100 (ILO)");
  assert.equal(tooltipText(view, view.submajor("95")),
    "Ulični prodavci · nije objavljeno, manje pouzdano (RZS) · Izloženost po ILO-u: bez ocene ILO-a (ILO)");
  const wages = prepare(data, "wage");
  assert.equal(tooltipText(wages, wages.group("2")),
    "Stručnjaci i umetnici · 1.000 zaposlenih (RZS) · Zarada: 2.000.000 dinara godišnje (RZS)");
  assert.equal(tooltipText(wages, wages.submajor("25")), "Softverski stručnjaci · 600 zaposlenih (RZS)");
});

test("In Cyrillic the page reads the Cyrillic the pipeline stored", () => {
  globalThis.location = { search: "?script=cyr" };
  try {
    const html = panel(prepare(data, "ilo"), "25");
    assert.ok(html.includes(toCyrillic("Softverski stručnjaci")));
    assert.ok(html.includes(toCyrillic("Zanimanja")));
    assert.equal(textOf(both("Zanimanja")), toCyrillic("Zanimanja"));
  } finally {
    delete globalThis.location;
  }
});

test("The legend has five steps from low to high and says what the colourless tile means", () => {
  const html = legendHtml(prepare(data, "wage"));
  const ramp = html.match(/class="ramp">(.*?)<\/span>/)[1];
  assert.equal((ramp.match(/<i /g) || []).length, 5);
  assert.deepEqual([...ramp.matchAll(/#([0-9a-f]{6})/g)].map((m) => m[1]), ["edf8e9", "bae4b3", "74c476", "31a354", "006d2c"]);
  assert.ok(html.includes("nisko 0 – 2.000.000 visoko"));
  assert.ok(html.includes("zarada podgrupe nije objavljena"));
  assert.ok(legendHtml(prepare(data, "model")).includes("model nije dao ocenu"));
  assert.ok(legendHtml(prepare(data, "ilo")).includes("0 – 100"));
  const poor = sample();  // no group has a wage: the legend still has five steps and no "undefined"
  poor.groups.forEach((group) => { group.wage_annual_mean = null; group.wage_annual_median = null; });
  const bare = legendHtml(prepare(poor, "wage"));
  assert.ok(!bare.includes("undefined") && bare.includes("0 – 100.000 visoko"), bare);
});
```

Create `tests/js/about.test.js`:

```javascript
import assert from "node:assert/strict";
import { test } from "node:test";
import { footerHtml, methodHtml, rzsSource } from "../../site/js/about.js";
import { toCyrillic } from "../../site/js/script.js";
import { sample } from "./sample.js";

const data = sample();

test("The method panel names the model as written and keeps the citation and the disclaimers in English", () => {
  const html = methodHtml(data);
  assert.ok(html.includes("<code>glm-test</code>"));
  assert.ok(html.includes("Gmyrek, P., Berg, J."));
  assert.ok(html.includes("This is a translation of a copyrighted work"));
  assert.ok(html.includes("This is an adaptation of a copyrighted work"));
  assert.ok(html.includes("Anketa o radnoj snazi ne pokriva Kosovo i Metohiju."));
  assert.ok(html.includes("<code>lfsa_egai2d</code>"));
  assert.ok(html.includes("<code>uv run python -m pipeline score</code>"));
  assert.ok(html.includes("Nije predviđanje da će posao nestati"));
});

test("In Cyrillic the Serbian text changes script; the citation, the model and the command stay as they are", () => {
  globalThis.location = { search: "?script=cyr" };
  try {
    const html = methodHtml(data);
    assert.ok(html.includes(toCyrillic("Odakle brojevi")));
    assert.ok(html.includes(toCyrillic("Anketa o radnoj snazi ne pokriva Kosovo i Metohiju.")));
    assert.ok(html.includes("This is a translation of a copyrighted work"));
    assert.ok(html.includes("<code>glm-test</code>"));
    assert.ok(html.includes("<code>uv run python -m pipeline score</code>"));
    assert.ok(!html.includes(toCyrillic("uv run")));
  } finally {
    delete globalThis.location;
  }
});

test("The model's name and the retrieval date come from the data: they are escaped", () => {
  const odd = sample();
  odd.meta.llm.model = "<b>glm</b>";
  odd.meta.lfs.retrieved = "2026-12-18T10:20:57+00:00";
  assert.ok(methodHtml(odd).includes("<code>&lt;b&gt;glm&lt;/b&gt;</code>"));
  assert.ok(!methodHtml(odd).includes("<b>glm</b>"));
  assert.ok(footerHtml(odd).includes("preuzeto 2026-12-18,"));
});

test("The footer carries the sources, the Eurostat dataset with its date, and the attribution of RZS", () => {
  const html = footerHtml(data);
  assert.ok(html.includes("© Eurostat"));
  assert.ok(html.includes("<code>lfsa_egai2d</code>, preuzeto 2026-12-18"));
  assert.ok(html.includes("https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf"));
  assert.ok(html.includes("karpathy/jobs") && html.includes("CC BY 4.0"));
  assert.equal((html.match(/Izvor: /g) || []).length, 1);  // once, on its own line; "Izvori:" lists them
  assert.ok(rzsSource().includes('Izvor: <a href="https://data.stat.gov.rs'));
});
```

- [ ] **Step 3: Run the tests and see them fail**

Run: `node --test "tests/js/**/*.test.js"`
Expected: every file fails with `ERR_MODULE_NOT_FOUND` for a module of `site/js/`, and `# fail` is 7.

- [ ] **Step 4: Create the modules**

Create `site/js/script.js`:

```javascript
// Serbian Latin and Cyrillic in the browser, with the tables and rules of pipeline/core/srtext.py.
// tests/js/script.test.js keeps the two in step: the same cases are run against the Python module.

// Latin to Cyrillic, digraphs first, so that "lj", "nj" and "dž" never split into two letters.
export const L2C_DIGRAPHS = [
  ["DŽ", "Џ"],
  ["Dž", "Џ"],
  ["dž", "џ"],
  ["LJ", "Љ"],
  ["Lj", "Љ"],
  ["lj", "љ"],
  ["NJ", "Њ"],
  ["Nj", "Њ"],
  ["nj", "њ"],
];
export const L2C = new Map(Object.entries({
  "a": "а", "A": "А", "b": "б", "B": "Б", "c": "ц", "C": "Ц", "d": "д", "D": "Д",
  "e": "е", "E": "Е", "f": "ф", "F": "Ф", "g": "г", "G": "Г", "h": "х", "H": "Х",
  "i": "и", "I": "И", "j": "ј", "J": "Ј", "k": "к", "K": "К", "l": "л", "L": "Л",
  "m": "м", "M": "М", "n": "н", "N": "Н", "o": "о", "O": "О", "p": "п", "P": "П",
  "r": "р", "R": "Р", "s": "с", "S": "С", "t": "т", "T": "Т", "u": "у", "U": "У",
  "v": "в", "V": "В", "z": "з", "Z": "З", "ć": "ћ", "Ć": "Ћ", "č": "ч", "Č": "Ч",
  "đ": "ђ", "Đ": "Ђ", "š": "ш", "Š": "Ш", "ž": "ж", "Ž": "Ж",
}));
// Cyrillic to Latin, one letter at a time; the three Cyrillic digraph letters are handled per word.
export const C2L = new Map(Object.entries({
  "а": "a", "А": "A", "б": "b", "Б": "B", "в": "v", "В": "V", "г": "g", "Г": "G",
  "д": "d", "Д": "D", "е": "e", "Е": "E", "ж": "ž", "Ж": "Ž", "з": "z", "З": "Z",
  "и": "i", "И": "I", "к": "k", "К": "K", "л": "l", "Л": "L", "м": "m", "М": "M",
  "н": "n", "Н": "N", "о": "o", "О": "O", "п": "p", "П": "P", "р": "r", "Р": "R",
  "с": "s", "С": "S", "т": "t", "Т": "T", "у": "u", "У": "U", "ф": "f", "Ф": "F",
  "х": "h", "Х": "H", "ц": "c", "Ц": "C", "ч": "č", "Ч": "Č", "ш": "š", "Ш": "Š",
  "ђ": "đ", "Ђ": "Đ", "ј": "j", "Ј": "J", "ћ": "ć", "Ћ": "Ć",
}));
export const C2L_DIGRAPHS = {
  "љ": "lj",
  "њ": "nj",
  "џ": "dž",
  "Љ": ["Lj", "LJ"],
  "Њ": ["Nj", "NJ"],
  "Џ": ["Dž", "DŽ"],
};
// Names that are written in Latin in both scripts: publishers, products, licences and acronyms.
export const PROTECTED = [
  "AI", "CC BY 4.0", "Eurostat", "GitHub Pages", "GitHub", "GLM",
  "ILO", "ISCO-08", "ISCO", "MIT", "Viber", "WhatsApp",
  "Z.AI", "d3",
];

const IDENTIFIER = [
  "(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]{2,}(?:\\.[A-Za-z0-9_-]+)*\\.[A-Za-z]{2,}",
  "|[A-Za-z]*[QWXYqwxy][A-Za-z]*",
  "|[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+",
  "|[A-Za-z]+[0-9][A-Za-z0-9]*|[0-9]+[A-Za-z][A-Za-z0-9]*",
].join("");
const PROTECT = new RegExp(
  "(?<![A-Za-z0-9_])(" + IDENTIFIER + "|" +
  [...PROTECTED].sort((a, b) => b.length - a.length).map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") +
  ")(?![A-Za-z0-9_])", "g");
const WORD = /\p{L}+/gu;  // letters of any script: JavaScript's \w is ASCII only

export function toCyrillic(text) {
  if (!text) return text;
  return String(text).split(PROTECT).map((part, k) => {
    if (k % 2) return part;
    for (const [latin, cyrillic] of L2C_DIGRAPHS) part = part.split(latin).join(cyrillic);
    return [...part].map((ch) => L2C.get(ch) ?? ch).join("");
  }).join("");
}

export function toLatin(text) {
  if (!text) return text;
  text = String(text);
  let out = "", pos = 0;
  for (const match of text.matchAll(WORD)) {
    out += text.slice(pos, match.index);
    const word = match[0];
    if ([...word].some((ch) => Object.hasOwn(C2L_DIGRAPHS, ch) || C2L.has(ch))) {
      const caps = word.length > 1 && word === word.toUpperCase();
      out += [...word].map((ch) => {
        const digraph = C2L_DIGRAPHS[ch];
        if (digraph) return Array.isArray(digraph) ? digraph[caps ? 1 : 0] : digraph;
        return C2L.get(ch) ?? ch;
      }).join("");
    } else {
      out += word;
    }
    pos = match.index + word.length;
  }
  return out + text.slice(pos);
}

const SEARCH_DIGRAPHS = [["DŽ", "DZ"], ["Dž", "Dz"], ["dž", "dz"], ["Đ", "Dj"], ["đ", "dj"]];
const SEARCH_LETTERS = new Map(Object.entries({"č": "c", "ć": "c", "š": "s", "ž": "z", "Č": "C", "Ć": "C", "Š": "S", "Ž": "Z"}));

export function searchKey(text) {
  if (text === null || text === undefined) return "";
  let key = toLatin(String(text));
  for (const [latin, plain] of SEARCH_DIGRAPHS) key = key.split(latin).join(plain);
  key = [...key].map((ch) => SEARCH_LETTERS.get(ch) ?? ch).join("").toLowerCase();
  return key.replace(/[^a-z0-9]+/g, " ").trim();
}

// The script of the page: a `script=cyr` or `script=lat` parameter in the address wins, then the last choice, then Latin.
const STORAGE = "serbiajobs.script";

export function currentScript() {
  const fromAddress = new URLSearchParams(globalThis.location?.search ?? "").get("script");
  if (fromAddress === "cyr" || fromAddress === "lat") return fromAddress;
  return globalThis.localStorage?.getItem(STORAGE) === "cyr" ? "cyr" : "lat";
}

export function rememberScript(script) {
  globalThis.localStorage?.setItem(STORAGE, script);
}
```

Create `site/js/strings.js`:

```javascript
// The words of the interface, written in Serbian Latin. ui(key) and t(text) give them in the script of the page.
import { currentScript, toCyrillic } from "./script.js";

export const STRINGS = {
  siteTitle: "AI i zanimanja u Srbiji",
  tagline: "Mapa tržišta rada Srbije obojena po izloženosti veštačkoj inteligenciji.",
  searchLabel: "Pretraga zanimanja",
  searchPlaceholder: "Traži zanimanje, bilo kojim pismom…",
  searchHint: "Kucaj „/“ za pretragu.",
  noResults: "Ništa ne odgovara.",
  layerLabel: "Boja pokazuje",
  layerIlo: "Izloženost po ILO-u",
  layerModel: "Ocena modela",
  layerWage: "Zarada",
  low: "nisko",
  high: "visoko",
  notPublished: "nije objavljeno",
  lessReliable: "manje pouzdano",
  employed: "zaposlenih",
  areaNote: "Površina pločice je broj zaposlenih. Pojedinačno zanimanje nema svoj broj zaposlenih, pa sva " +
    "zanimanja u podgrupi imaju istu površinu.",
  allGroups: "Sve grupe",
  crumbsLabel: "Put do onoga što je otvoreno",
  groupsHeading: "Glavne grupe zanimanja",
  submajorsHeading: "Podgrupe",
  occupationsHeading: "Zanimanja",
  byIlo: "Poredana po izloženosti po ILO-u, od najviše.",
  noOccupations: "Klasifikacija ISCO-08 ovu podgrupu ne deli na zanimanja.",
  synonyms: "Drugi nazivi",
  code: "Šifra",
  group: "Glavna grupa",
  submajor: "Podgrupa",
  cardIlo: "Izloženost po ILO-u",
  cardNoModel: "Model nije dao ocenu za ovo zanimanje.",
  cardWage: "Prosečna godišnja zarada u glavnoj grupi",
  wageCoverage: "Istraživanje o strukturi zarada pokriva firme sa 10 i više zaposlenih i ne pokriva Kosovo i Metohiju.",
  share: "Podeli",
  copied: "Veza je kopirana.",
  copyFailed: "Kopiranje nije uspelo. Veza za kopiranje:",
  openPage: "Stranica zanimanja",
  back: "Nazad na podgrupu",
  mapLabel: "Mapa zanimanja",
  of100: "od 100",
  of10: "od 10",
  perYear: "dinara godišnje",
  close: "Zatvori",
  methodTitle: "Odakle brojevi",
  methodOpen: "Odakle brojevi?",
  noSerbianName: "RZS nema srpski naziv za ovo zanimanje; prikazan je naziv na engleskom.",
  noScore: "bez ocene ILO-a",
  noModelScore: "model nije dao ocenu",
  submajorNoWage: "zarada podgrupe nije objavljena",
  failedToLoad: "Podaci se nisu učitali. Otvorite sajt preko servera:",
};

// A command is an identifier: it stays as written in both scripts.
export const SERVE_COMMAND = "uv run python -m pipeline serve";

export function t(text) {
  return currentScript() === "cyr" ? toCyrillic(text) : text;
}

export function ui(key) {
  return t(STRINGS[key]);
}
```

Create `site/js/format.js`:

```javascript
// Numbers on the page. Every function here prints a value that a source published, rounded only for display.
import { ui } from "./strings.js";

const NUMBER = new Intl.NumberFormat("de-DE");  // thousands separated by a dot, as numbers are written in Serbian

export const missing = (value) => value === null || value === undefined;
export const round100 = (value) => Math.round(value / 100) * 100;
export const iloScore = (score) => Math.round(score * 100);

export function employed(value) {
  return missing(value) ? ui("notPublished") : NUMBER.format(round100(value));
}

export function wage(value) {
  return missing(value) ? ui("notPublished") : NUMBER.format(value);
}
```

Create `site/js/address.js`:

```javascript
// Addresses: index.html#/2512 is an occupation, #/25 a sub-major group, #/2 a major group.
export function parse(hash) {
  const match = /^#\/(\d{1,4})$/.exec(hash ?? "");
  return match ? match[1] : null;
}

export const forCode = (code) => `#/${code}`;

// An occupation's parent is its sub-major group, a sub-major group's parent is its major group.
export const parent = (code) => (code.length === 4 ? code.slice(0, 2) : code.length === 2 ? code.slice(0, 1) : null);
```

Create `site/js/search.js`:

```javascript
// Search over names and synonyms. A hit on a name comes before a hit on a synonym.
import { searchKey } from "./script.js";

// rank: a name that starts with the query, a name that contains it, then the same two for a synonym.
// `via` is the synonym that matched, or "" when the name did.
export function buildIndex(occupations) {
  const index = [];
  const add = (occupation, text, base, via = "") => {
    const key = searchKey(text);
    if (key) index.push({ code: occupation.code, key, rank: base, via });
  };
  for (const occupation of occupations) {
    add(occupation, occupation.name.lat, 0);
    for (const synonym of occupation.synonyms.lat) add(occupation, synonym, 2, synonym);
  }
  return index;
}

// → [{code, via}], best first.
export function search(index, query, limit = 12) {
  const wanted = searchKey(query);
  if (!wanted) return [];
  const best = new Map();
  for (const entry of index) {
    const found = entry.key.indexOf(wanted);
    if (found < 0) continue;
    const rank = entry.rank + (found === 0 ? 0 : 1);
    if (!best.has(entry.code) || rank < best.get(entry.code).rank) best.set(entry.code, { rank, via: entry.via });
  }
  return [...best.entries()]
    .sort((a, b) => a[1].rank - b[1].rank || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([code, hit]) => ({ code, via: hit.via }));
}
```

Create `site/js/treemap.js`:

```javascript
// Values, colours and the layout of the map. Every number comes from site/data.json; nothing is estimated here.
import { iloScore, missing, wage } from "./format.js";
import { ui } from "./strings.js";

export const LAYERS = ["ilo", "model", "wage"];
export const GREY = "#d9d9d9";  // a tile without a scored occupation
const EXPOSURE = ["#ffffb2", "#fecc5c", "#fd8d3c", "#f03b20", "#bd0026"];  // ColorBrewer YlOrRd, light is low
const WAGE = ["#edf8e9", "#bae4b3", "#74c476", "#31a354", "#006d2c"];      // ColorBrewer Greens
const DARK = new Set(["#fd8d3c", "#f03b20", "#bd0026", "#31a354", "#006d2c"]);

export function mean(values) {
  const present = values.filter((value) => !missing(value));
  return present.length ? present.reduce((a, b) => a + b, 0) / present.length : null;
}

export function occupationValue(occupation, layer) {
  if (layer === "ilo") return iloScore(occupation.ilo.score);
  if (layer === "model") return occupation.llm ? occupation.llm.score : null;
  return null;  // wages are published for a major group only
}

// The colour of a tile is the unweighted mean of the scores of the occupations inside it.
export const tileValue = (occupations, layer) =>
  mean(occupations.map((occupation) => occupationValue(occupation, layer)));

export function wageMax(groups) {
  const top = Math.max(0, ...groups.map((group) => group.wage_annual_mean ?? 0));
  return Math.max(100000, Math.ceil(top / 100000) * 100000);  // never zero: the legend divides by it
}

export function scaleMax(layer, groups) {
  if (layer === "ilo") return 100;
  if (layer === "model") return 10;
  return wageMax(groups);
}

export function colorFor(layer, value, max) {
  if (missing(value)) return GREY;
  const steps = layer === "wage" ? WAGE : EXPOSURE;
  return steps[Math.min(steps.length - 1, Math.floor((value / max) * steps.length))];
}

export const textColor = (fill) => (DARK.has(fill) ? "#ffffff" : "#1f1f1f");

// The number a tile prints, or the sentence that says why there is none.
export function valueText(layer, value) {
  if (!missing(value)) return layer === "wage" ? wage(value) : String(Math.round(value));
  if (layer === "wage") return ui("notPublished");
  return layer === "model" ? ui("noModelScore") : ui("noScore");
}

// The words under the number; empty when there is no number.
export function valueCaption(layer, value) {
  if (missing(value)) return "";
  if (layer === "wage") return ui("perYear");
  return layer === "model" ? ui("of10") : ui("of100");
}

export function numberLabel(layer) {
  if (layer === "wage") return ui("layerWage");
  return layer === "model" ? ui("layerModel") : ui("layerIlo");
}

// A sub-major group without a published value has no area of its own: it is drawn as a narrow strip on the right.
export const STRIP_WIDTH = 14;
export const GAP = 2;

// members: [{code, value}] → tiles [{code, value, strip, x, y, width, height}] inside width × height.
export function layout(d3, members, width, height) {
  const strips = members.filter((member) => missing(member.value));
  const published = members.filter((member) => !missing(member.value));
  const inner = Math.max(0, width - strips.length * (STRIP_WIDTH + GAP));
  const tiles = [];
  if (published.length) {
    const root = d3.hierarchy({ children: published }).sum((member) => member.value);
    d3.treemap().size([inner, height]).paddingInner(GAP).paddingOuter(0).tile(d3.treemapSquarify)(root);
    for (const leaf of root.leaves()) {
      tiles.push({
        code: leaf.data.code, value: leaf.data.value, strip: false,
        x: leaf.x0, y: leaf.y0, width: leaf.x1 - leaf.x0, height: leaf.y1 - leaf.y0,
      });
    }
  }
  strips.forEach((member, k) => {
    tiles.push({
      code: member.code, value: null, strip: true,
      x: inner + GAP + k * (STRIP_WIDTH + GAP), y: 0, width: STRIP_WIDTH, height,
    });
  });
  return tiles;
}
```

Create `site/js/panel.js`:

```javascript
// The panel beside the map: the lists, the occupation tiles, the card and the legend, as HTML strings.
import { employed, iloScore, missing, wage } from "./format.js";
import { currentScript } from "./script.js";
import { t, ui } from "./strings.js";
import { colorFor, GREY, numberLabel, occupationValue, scaleMax, tileValue, valueCaption, valueText } from "./treemap.js";

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (ch) => ENTITIES[ch]);

// The three labels of the honesty rule. ILO is a protected name and stays Latin in both scripts.
const RZS = () => t("RZS");
const MODEL = () => t("model");
export const NEUTRAL = "#ececec";  // a sub-major group in the wage layer, where only the major groups are coloured

const isSubmajor = (member) => Boolean(member.group);
const script = () => (currentScript() === "cyr" ? "cyr" : "lat");
// The name in the script of the page, as it is stored in site/data.json.
export const textOf = (bilingual) => bilingual[script()];
const nameOf = (bilingual) => escapeHtml(textOf(bilingual));

// Everything the page needs from site/data.json for one layer.
export function prepare(data, layer) {
  const inGroup = new Map(), inSubmajor = new Map();
  for (const occupation of data.occupations) {
    for (const [index, code] of [[inGroup, occupation.group], [inSubmajor, occupation.submajor]]) {
      if (!index.has(code)) index.set(code, []);
      index.get(code).push(occupation);
    }
  }
  const max = scaleMax(layer, data.groups);
  const value = (member) => {
    if (layer === "wage") return isSubmajor(member) ? null : member.wage_annual_mean ?? null;
    const inside = isSubmajor(member) ? inSubmajor.get(member.code) : inGroup.get(member.code);
    return tileValue(inside ?? [], layer);
  };
  const fill = (member) => (layer === "wage" && isSubmajor(member) ? NEUTRAL : colorFor(layer, value(member), max));
  return {
    data, layer, max, value, fill,
    group: (code) => data.groups.find((member) => member.code === code),
    submajor: (code) => data.submajors.find((member) => member.code === code),
    occupation: (code) => data.occupations.find((member) => member.code === code),
    submajorsOf: (code) => data.submajors.filter((member) => member.group === code),
    occupationsOf: (code) => (inSubmajor.get(code) ?? []).slice()
      .sort((a, b) => iloScore(b.ilo.score) - iloScore(a.ilo.score)),
    jobFill: (occupation) => (layer === "wage" ? NEUTRAL : colorFor(layer, occupationValue(occupation, layer), max)),
    // What a tile prints, with the label of its number and the source it carries: its wage, its score, or,
    // where the layer has no value for it, the number of the employed.
    number(member) {
      if (layer === "wage") {
        const source = RZS();
        return isSubmajor(member) ? [employed(member.employed), ui("employed"), source]
          : [wage(member.wage_annual_mean), ui("perYear"), source];
      }
      return [valueText(layer, value(member)), valueCaption(layer, value(member)), layer === "ilo" ? "ILO" : MODEL()];
    },
  };
}

// [number, caption, source] → "539.500 zaposlenih · RZS" and "52 od 100 · ILO" on separate lines.
function figures(view, member) {
  const lines = [missing(member.employed) ? ui("notPublished") : `${employed(member.employed)} ${ui("employed")}`];
  if (member.reliability === "low") lines[0] += " · " + ui("lessReliable");
  lines[0] += " · " + RZS();
  if (view.layer !== "wage" || !isSubmajor(member)) {
    const [number, caption, source] = view.number(member);
    lines.push(caption ? `<b>${number}</b> ${caption} · ${source}` : `${number} · ${source}`);
  }
  return `<span class="figures">${lines.map((line) => `<span>${line}</span>`).join("")}</span>`;
}

const row = (view, member) => `<li><button class="row" data-code="${member.code}" style="--fill:${view.fill(member)}">` +
  `<span class="row-name">${nameOf(member.name)}</span>${figures(view, member)}</button></li>`;

const crumbs = (view, codes) => `<p class="crumbs">${codes.map((code) =>
  `<button data-code="${code}">${nameOf((code.length === 1 ? view.group(code) : view.submajor(code)).name)}</button>`)
  .join(" › ")}</p>`;

function jobs(view, list) {
  return `<ul class="jobs">${list.map((occupation) => `<li><button class="job" data-code="${occupation.code}" title="${nameOf(occupation.name)}" ` +
    `style="--fill:${view.jobFill(occupation)}"><span class="job-name">${nameOf(occupation.name)}</span>` +
    `<span class="job-scores"><span>ILO ${iloScore(occupation.ilo.score)}</span>` +
    `<span>model ${occupation.llm ? occupation.llm.score : "–"}</span></span></button></li>`).join("")}</ul>`;
}

export function card(view, occupation) {
  const group = view.group(occupation.group);
  const submajor = view.submajor(occupation.submajor);
  const synonyms = occupation.synonyms[script()];
  const ilo = iloScore(occupation.ilo.score);
  const model = occupation.llm;
  const fact = (label, body) => `<div><dt>${label}</dt><dd>${body}</dd></div>`;
  return `<article class="card">${crumbs(view, [group.code, submajor.code])}<h2>${nameOf(occupation.name)}</h2>` +
    (occupation.name_source === "isco-en" ? `<p class="hint">${ui("noSerbianName")}</p>` : "") +
    `<dl class="facts">${fact(ui("code"), occupation.code)}` +
    (synonyms.length ? fact(ui("synonyms"), synonyms.map(escapeHtml).join(", ")) : "") +
    fact(ui("cardIlo"), `<b>${ilo}</b> ${ui("of100")} · ILO <i class="swatch" style="background:${colorFor("ilo", ilo, 100)}"></i>` +
      `<p>${escapeHtml(occupation.ilo.category_sr[script()])}</p>`) +
    fact(ui("layerModel"), model
      ? `<b>${model.score}</b> ${ui("of10")} · ${MODEL()}<p>${escapeHtml(model.rationale[script()])}</p>`
      : `<p>${ui("cardNoModel")}</p>`) +
    fact(ui("cardWage"), missing(group.wage_annual_mean) ? ui("notPublished")
      : `<b>${wage(group.wage_annual_mean)}</b> ${ui("perYear")} · ${RZS()}<p>${ui("wageCoverage")}</p>`) +
    `</dl><div class="actions"><button class="primary" id="share">${ui("share")}</button>` +
    `<a href="z/${occupation.code}.html">${ui("openPage")}</a></div><p class="status" id="share-status"></p></article>`;
}


// selection: null for the whole map, or the code of a major group, a sub-major group or an occupation.
export function panel(view, selection) {
  if (!selection) {
    return `<h2>${ui("groupsHeading")}</h2><p class="hint">${ui("areaNote")}</p>` +
      `<ul class="list">${view.data.groups.map((member) => row(view, member)).join("")}</ul>`;
  }
  if (selection.length === 1) {
    const group = view.group(selection);
    return `<h2>${nameOf(group.name)}</h2>${figures(view, group)}<h3>${ui("submajorsHeading")}</h3>` +
      `<ul class="list">${view.submajorsOf(selection).map((member) => row(view, member)).join("")}</ul>`;
  }
  const submajor = view.submajor(selection.slice(0, 2));
  const heading = `<h2>${nameOf(submajor.name)}</h2>${figures(view, submajor)}`;
  if (selection.length === 2) {
    const list = view.occupationsOf(submajor.code);
    return list.length
      ? `${heading}<h3>${ui("occupationsHeading")}</h3><p class="hint">${ui("byIlo")}</p>${jobs(view, list)}`
      : `${heading}<p class="hint">${ui("noOccupations")}</p>`;
  }
  return `${heading}<p class="back"><button data-code="${submajor.code}">&larr; ${ui("back")}</button></p>` +
    card(view, view.occupation(selection));
}

export function legendHtml(view) {
  const steps = [0, 1, 2, 3, 4].map((k) => colorFor(view.layer, (k * view.max) / 5, view.max));
  const top = view.layer === "wage" ? wage(view.max) : String(view.max);
  const grey = view.layer === "wage" ? ui("submajorNoWage") : view.layer === "model" ? ui("noModelScore") : ui("noScore");
  const source = view.layer === "wage" ? RZS() : view.layer === "ilo" ? "ILO" : MODEL();
  return `<div class="legend"><span class="legend-title">${ui("layerLabel")}: ${numberLabel(view.layer)} · ${source}</span>` +
    `<span class="ramp">${steps.map((colour) => `<i style="background:${colour}"></i>`).join("")}</span>` +
    `<span class="ends">${ui("low")} 0 – ${top} ${ui("high")}</span>` +
    `<span class="grey"><i style="background:${view.layer === "wage" ? NEUTRAL : GREY}"></i>${grey}</span></div>`;
}

// What a tile says on hover and to a screen reader: its name, its number of employed, then the value of the layer.
export function tooltipText(view, member) {
  const lines = [textOf(member.name)];
  lines.push((missing(member.employed) ? ui("notPublished") : `${employed(member.employed)} ${ui("employed")}`) +
    (member.reliability === "low" ? ", " + ui("lessReliable") : "") + ` (${RZS()})`);
  if (view.layer !== "wage" || !isSubmajor(member)) {
    const [number, caption, source] = view.number(member);
    lines.push(`${numberLabel(view.layer)}: ${number}${caption ? " " + caption : ""} (${source})`);
  }
  return lines.join(" · ");
}
```

Create `site/js/about.js`:

```javascript
// "Odakle brojevi": where every number comes from, and the footer with the sources and the attributions.
import { escapeHtml } from "./panel.js";
import { t, ui } from "./strings.js";

const ILO_REPOSITORY = "https://github.com/pgmyrek/2025_GenAI_scores_ISCO08";
const RZS_DATABASE = "https://data.stat.gov.rs/?languageCode=sr-Latn";
const RZS_BULLETIN = "https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf";
const RZS_CLASSIFICATION = "https://publikacije.stat.gov.rs/G2011/Pdf/G201121007.pdf";
const EUROSTAT = "https://ec.europa.eu/eurostat/databrowser/view/lfsa_egai2d/default/table?lang=en";
const JOBS = "https://github.com/karpathy/jobs";
const CODE = "https://github.com/acailic/serbiajobs";
const SCORE_COMMAND = "uv run python -m pipeline score";

// The citation and the two disclaimers that the licence of the ILO file asks for, in the English original.
// The Serbian sentences beside them are ours.
const ILO_CITATION = "Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K., " +
  "Troszyński, M. 2025. Generative AI and Jobs: A Refined Global Index of Occupational Exposure. " +
  "ILO Working Paper 140. Geneva: International Labour Office. © ILO. https://doi.org/10.54394/HETP0387";
const TRANSLATION_EN = "This is a translation of a copyrighted work of the International Labour Organization (ILO). " +
  "This translation has not been prepared, reviewed or endorsed by the ILO and should not be considered an " +
  "official ILO translation. The ILO disclaims all responsibility for its content and accuracy. " +
  "Responsibility rests solely with the author(s) of the translation.";
const ADAPTATION_EN = "This is an adaptation of a copyrighted work of the International Labour Organization (ILO). " +
  "This adaptation has not been prepared, reviewed or endorsed by the ILO and should not be considered an " +
  "official ILO adaptation. The ILO disclaims all responsibility for its content and accuracy. " +
  "Responsibility rests solely with the author(s) of the adaptation.";

// Text written in Serbian Latin is transliterated into the script of the page; raw(parts) is inserted as it is:
// identifiers, addresses, citations in English.
const raw = (html) => ({ html });
const say = (parts) => parts.map((part) => (typeof part === "string" ? t(part) : part.html)).join("");

const p = (...parts) => `<p>${say(parts)}</p>`;
const label = (tag, body) => `<div><dt>${tag}</dt><dd>${body}</dd></div>`;

export const rzsSource = () => p("Izvor: ", raw(`<a href="${RZS_DATABASE}">`), "Republički zavod za statistiku", raw("</a>."));

export function methodHtml(data) {
  const lfsYear = data.meta.lfs.year;
  const wageYear = data.meta.wages.year;
  const count = data.meta.counts.occupations;
  const model = data.meta.llm.model ? raw(`<code>${escapeHtml(data.meta.llm.model)}</code>`) : "–";
  return `<h2>${ui("methodTitle")}</h2>` +
    p("Svaki broj na ovoj mapi nosi jednu od tri oznake: RZS, ILO ili model.") +
    `<dl class="labels">` +
    label(t("RZS"),
      p("Broj zaposlenih i zarade. Zaposleni po zanimanju su iz Ankete o radnoj snazi za ", String(lfsYear),
        ". godinu. Deset glavnih grupa preuzeto je iz baze podataka Republičkog zavoda za statistiku, a 43 " +
        "podgrupe iz tabele ", raw("<code>lfsa_egai2d</code>"),
        " Eurostata, čiji se zbirovi po glavnim grupama poklapaju sa bazom zavoda. Zarade su iz biltena " +
        "„Istraživanje o strukturi zarada, ", String(wageYear),
        "“, tabela 2.1.4: prosečna godišnja zarada u dinarima, objavljena samo za 10 glavnih grupa.")) +
    label("ILO",
      p("Ocena izloženosti veštačkoj inteligenciji od 0 do 100 za svako od ", String(count),
        " zanimanja. Dali su je istraživači Međunarodne organizacije rada 2025. godine, u radnom papiru ILO-a " +
        "br. 140 pod licencom CC BY 4.0, i preuzeta je nepromenjeno. Boja pločice je prosek ocena zanimanja u " +
        "njoj, bez obzira na to koliko je ljudi u njima zaposleno. Rečenica uz ocenu je naš prevod kategorije " +
        "iz tog rada.")) +
    label(t("model"),
      p("Ocena od 0 do 10 i obrazloženje na srpskom, koje je dao ", model, ". Model je dobio srpski naziv, " +
        "engleski naziv, šifru i zvaničnu listu zadataka zanimanja, bez ijednog podatka o Srbiji, i traženo je " +
        "da sudi samo po toj listi. To je mišljenje jednog modela, a ne merenje. Ocena se može ponoviti " +
        "komandom ", raw(`<code>${SCORE_COMMAND}</code>`), ".")) +
    `</dl>` +
    `<h3>${t("Obuhvat istraživanja")}</h3>` +
    p("Anketa o radnoj snazi ne pokriva Kosovo i Metohiju. Istraživanje o strukturi zarada pokriva firme sa 10 i " +
      "više zaposlenih, u delatnostima od B do S, i takođe ne pokriva Kosovo i Metohiju.") +
    `<h3>${t("Šta ocena izloženosti ne znači")}</h3>` +
    p("Ocena izloženosti opisuje koliki deo zadataka jednog zanimanja veštačka inteligencija može da preuzme. " +
      "Nije predviđanje da će posao nestati i ne kaže koliko će radnih mesta biti ugašeno niti kada. Data je " +
      "po zanimanju za ceo svet, pa je za isto zanimanje ista u svakoj državi.") +
    `<h3>${t("Izvor ocena izloženosti")}</h3>` +
    `<p class="original" lang="en">${ILO_CITATION}</p>` +
    p("Ocene su preuzete nepromenjeno iz repozitorijuma ", raw(`<a href="${ILO_REPOSITORY}">pgmyrek/2025_GenAI_scores_ISCO08</a>`),
      " pod licencom CC BY 4.0. Ova mapa nije proizvod Međunarodne organizacije rada; njen znak i logo nisu " +
      "korišćeni. Licenca traži dve izjave, i donose se na engleskom i u našem prevodu.") +
    p("Prevod izjave o prevodima: ", raw(`<span lang="en">${TRANSLATION_EN}</span>`)) +
    p("Ovo je prevod autorskog dela Međunarodne organizacije rada (ILO). Ovaj prevod nije pripremila, pregledala " +
      "niti odobrila Međunarodna organizacija rada i ne treba ga smatrati zvaničnim prevodom ILO-a. ILO ne " +
      "preuzima nikakvu odgovornost za njegov sadržaj i tačnost. Odgovornost snosi isključivo autor prevoda.") +
    p("Izjava o prilagodbi: ", raw(`<span lang="en">${ADAPTATION_EN}</span>`)) +
    p("Ovo je prilagodba autorskog dela Međunarodne organizacije rada (ILO). Ovu prilagodbu nije pripremila, " +
      "pregledala niti odobrila Međunarodna organizacija rada i ne treba je smatrati zvaničnom prilagodbom " +
      "ILO-a. ILO ne preuzima nikakvu odgovornost za njen sadržaj i tačnost. Odgovornost snosi isključivo " +
      "autor prilagodbe.");
}

export function footerHtml(data) {
  const retrieved = raw(escapeHtml(String(data.meta.lfs.retrieved ?? "").slice(0, 10)));
  return `<footer>` +
    p("Izvori: ", raw(`<a href="${RZS_DATABASE}">`), "Republički zavod za statistiku", raw("</a>"),
      " (Anketa o radnoj snazi ", String(data.meta.lfs.year), ", ", raw(`<a href="${RZS_BULLETIN}">`),
      "Istraživanje o strukturi zarada", raw("</a>, "), raw(`<a href="${RZS_CLASSIFICATION}">`),
      "Klasifikacija zanimanja", raw(`</a> · <a href="${EUROSTAT}">Eurostat</a>, <code>lfsa_egai2d</code>, `),
      "preuzeto ", retrieved, ", © Eurostat · ", raw(`<a href="${ILO_REPOSITORY}">ILO</a>, <span lang="en">Gmyrek et al. 2025</span>, CC BY 4.0.`)) +
    p("Inspiracija: ", raw(`<a href="${JOBS}">karpathy/jobs</a>. `), "Karta je nacrtana bibliotekom ",
      raw(`<a href="https://d3js.org">d3</a>`), " (ISC). Kod: ", raw(`<a href="${CODE}">acailic/serbiajobs</a>`), ", MIT.") +
    rzsSource() +
    `</footer>`;
}
```

- [ ] **Step 5: Run the tests and see them pass**

Run: `node --test "tests/js/**/*.test.js"`
Expected: `# tests 43`, `# pass 42`, `# skipped 1` while `site/data.json` does not exist on the branch — the test "Every Serbian name in site/data.json agrees with the pipeline" skips. With `site/data.json` present it runs over more than 3,000 names and the line is `# pass 43`, `# skipped 0`. `# fail 0` either way.

- [ ] **Step 6: Commit**

```bash
git add package.json site/vendor site/js tests/js
git commit -m "Add the modules of the site and their tests"
```

- [ ] **Step 7: Report**

Run `git status --short` and `git log --oneline main..HEAD`. Report the commit list, the two hashes of d3 and the counts of the test run. Do not merge.

---

### Task 2: The page, the map and the browser check

**Branch:** `task/site-2-page`, from `main` with `site/data.json` and `site/z/` on it.

**Files:**
- Create: `site/index.html`, `site/style.css`, `site/js/render.js`, `site/js/app.js`, `scripts/smoke.mjs`, `scripts/shots.mjs`
- Reference: `site/js/*.js` of Task 1, `site/data.json`, `site/z/<code>.html`

**Interfaces:**
- `render.js`: `mapSize(width)` → `{width, height}`; `drawMap(d3, container, members, describe, onOpen)` with `members: [{code, employed}]` and `describe: {mapLabel, selected, fill(tile), label(tile), text(tile), strip}`.
- `app.js` has no exports: it loads `data.json`, builds the search index, renders the page and wires the controls.
- `scripts/smoke.mjs`: starts its own server on port 8790, runs the 24 checks of section 7, prints `PASS` or `FAIL` for each and `N of 24 checks pass`, exits with 1 on any failure.
- `scripts/shots.mjs`: the same server on port 8791, writes six pictures into `docs/images/` (created there; the directory is not committed by this task).

- [ ] **Step 1: Create the page and the two scripts**

Create `site/index.html`:

```html
<!doctype html>
<html lang="sr-Latn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI i zanimanja u Srbiji</title>
<meta name="description" content="Mapa tržišta rada Srbije obojena po izloženosti veštačkoj inteligenciji: 10 glavnih grupa zanimanja, 43 podgrupe i 427 zanimanja, sa brojem zaposlenih iz Ankete o radnoj snazi.">
<meta property="og:title" content="AI i zanimanja u Srbiji">
<meta property="og:description" content="Mapa tržišta rada Srbije obojena po izloženosti veštačkoj inteligenciji: 10 glavnih grupa zanimanja, 43 podgrupe i 427 zanimanja.">
<meta property="og:type" content="website">
<link rel="icon" href="data:,">
<link rel="stylesheet" href="style.css">
</head>
<body>
<div id="app"></div>
<noscript><p class="error">Ova mapa traži JavaScript.</p></noscript>
<script src="vendor/d3.v7.min.js"></script>
<script type="module" src="js/app.js"></script>
</body>
</html>
```

Create `site/style.css`:

```css
:root {
  --ink: #1c1c1c;
  --muted: #5a5651;
  --paper: #faf8f4;
  --card: #ffffff;
  --line: #e2ddd5;
  --accent: #bd0026;
  --sans: system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif;
  --serif: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, "Noto Serif", "Times New Roman", serif;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; padding: 1.5rem 1rem 3rem; background: var(--paper); color: var(--ink); font-family: var(--sans); line-height: 1.5; }
button { font: inherit; color: inherit; cursor: pointer; }
a { color: var(--accent); }
#app { max-width: 76rem; margin: 0 auto; }

/* Header */
header { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "title controls" "search search";
  gap: 0.9rem 2rem; align-items: end; margin-bottom: 1.25rem; }
.title { grid-area: title; }
.controls { grid-area: controls; justify-content: flex-end; }
.search { grid-area: search; }
@media (max-width: 820px) { header { grid-template-columns: minmax(0, 1fr); grid-template-areas: "title" "controls" "search"; } .controls { justify-content: flex-start; } }
h1 { margin: 0; font-family: var(--serif); font-weight: 600; font-size: clamp(1.6rem, 3.4vw, 2.3rem); line-height: 1.1; letter-spacing: -0.01em; }
.tagline { margin: 0.3rem 0 0; color: var(--muted); max-width: 34rem; }
.controls, .layers { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; }
.controls button, .layers button, .actions button, .actions a, .back button {
  padding: 0.45rem 0.85rem; border: 1px solid var(--line); border-radius: 999px; background: var(--card); text-decoration: none; }
.controls button:hover, .layers button:hover, .actions button:hover, .actions a:hover { border-color: var(--ink); }
.layers button[aria-pressed="true"] { background: var(--ink); color: #fff; border-color: var(--ink); }
.search { position: relative; max-width: 26rem; }
.search input { width: 100%; padding: 0.55rem 0.9rem; border: 1px solid var(--line); border-radius: 0.5rem; background: var(--card); font: inherit; }
.search input:focus { outline: 2px solid var(--accent); outline-offset: 1px; border-color: transparent; }
.search .hint { margin: 0.25rem 0 0; }
#results { position: absolute; z-index: 5; left: 0; right: 0; margin: 0.25rem 0 0; padding: 0.25rem; list-style: none;
  background: var(--card); border: 1px solid var(--line); border-radius: 0.5rem; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12); max-height: 20rem; overflow: auto; }
#results li.empty { padding: 0.4rem 0.6rem; color: var(--muted); }
#results button { display: flex; justify-content: space-between; gap: 0.75rem; width: 100%; padding: 0.4rem 0.6rem; border: 0; border-radius: 0.35rem; background: none; text-align: left; }
#results button.active, #results button:hover { background: #f1ece4; }
#results small { color: var(--muted); }

/* Layout */
main { display: grid; grid-template-columns: minmax(0, 1fr) 23rem; gap: 1.5rem; align-items: start; }
@media (max-width: 820px) { main { grid-template-columns: minmax(0, 1fr); } }
.hint { color: var(--muted); font-size: 0.88rem; }
.crumbs { margin: 0 0 0.6rem; font-size: 0.95rem; display: flex; flex-wrap: wrap; gap: 0.3rem; align-items: center; }
.crumbs button, .panel .crumbs button { padding: 0; border: 0; background: none; color: var(--accent); text-decoration: underline; text-underline-offset: 0.15em; }
.crumbs span { font-weight: 600; }

/* Map */
.map { position: relative; width: 100%; }
.map-svg { display: block; width: 100%; height: auto; }
.tile { cursor: pointer; }
.tile rect { shape-rendering: crispEdges; stroke: var(--paper); stroke-width: 1; }
.tile:hover rect, .tile:focus rect { stroke: var(--ink); stroke-width: 2; }
.tile:focus { outline: none; }
.tile.selected rect { stroke: var(--ink); stroke-width: 3; }
.tile-label { display: grid; height: 100%; overflow: hidden; font-size: 0.8rem; line-height: 1.2; pointer-events: none; }
.tile-label.wide { grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: 1fr auto 1fr; column-gap: 0.6rem; }
.tile-label.wide .tile-name { grid-column: 1; grid-row: 1 / 4; align-self: center; -webkit-line-clamp: 3; }
.tile-label.wide .tile-number, .tile-label.wide .tile-caption { grid-column: 2; text-align: right; }
.tile-label.tall { grid-template-rows: 1fr auto auto 1fr; }
.tile-name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-weight: 600; }
.tile-number { font-size: 1.45rem; font-weight: 700; line-height: 1.1; }
.tile-caption { font-size: 0.72rem; opacity: 0.85; }
.strip-label { font-size: 0.68rem; fill: #444; pointer-events: none; }
.tooltip { position: absolute; z-index: 4; max-width: 62%; padding: 0.45rem 0.65rem; border-radius: 0.4rem; background: #1c1c1c; color: #fff;
  font-size: 0.8rem; line-height: 1.35; pointer-events: none; }

/* Legend */
.legend { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.8rem; margin: 0.75rem 0 0; font-size: 0.85rem; }
.legend-title { font-weight: 600; }
.ramp { display: inline-flex; border: 1px solid var(--line); border-radius: 0.2rem; overflow: hidden; }
.ramp i { width: 1.6rem; height: 0.7rem; }
.ends { color: var(--muted); }
.legend .grey, .legend .source { display: inline-flex; align-items: center; gap: 0.3rem; color: var(--muted); }
.legend i { width: 0.8rem; height: 0.8rem; border: 1px solid var(--line); border-radius: 0.15rem; display: inline-block; }

/* Panel */
.panel { background: var(--card); border: 1px solid var(--line); border-radius: 0.75rem; padding: 1rem 1rem 1.25rem; }
.panel h2 { margin: 0; font-family: var(--serif); font-weight: 600; font-size: 1.35rem; line-height: 1.2; }
.panel h3 { margin: 1.1rem 0 0.4rem; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.figures { display: flex; flex-wrap: wrap; gap: 0 0.75rem; font-size: 0.85rem; color: var(--muted); }
.figures b { color: var(--ink); font-size: 1rem; }
.panel > .figures { margin: 0.3rem 0 0; }
.list, .jobs { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.35rem; }
.row { display: flex; flex-direction: column; align-items: flex-start; gap: 0.15rem; width: 100%; padding: 0.5rem 0.65rem 0.5rem 0.8rem;
  background: var(--card); border: 1px solid var(--line); border-left: 0.45rem solid var(--fill, var(--line)); border-radius: 0.4rem; text-align: left; }
.row:hover { border-color: var(--ink); border-left-color: var(--fill, var(--ink)); }
.row-name { font-weight: 600; }
.jobs { grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); }
.job { display: flex; flex-direction: column; justify-content: space-between; gap: 0.5rem; width: 100%; min-height: 6rem; padding: 0.6rem;
  background: var(--fill); border: 1px solid rgba(0, 0, 0, 0.12); border-radius: 0.4rem; text-align: left; }
.job:hover { outline: 2px solid var(--ink); outline-offset: 1px; }
.job-name { font-size: 0.85rem; line-height: 1.25; font-weight: 600; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.job-scores { display: flex; gap: 0.4rem; font-size: 0.75rem; }
.job-scores span { padding: 0 0.35rem; border-radius: 999px; background: rgba(255, 255, 255, 0.72); color: #1c1c1c; }

/* Card */
.card .crumbs { margin: 0 0 0.5rem; }
.facts { margin: 0.75rem 0 0; }
.facts div { display: grid; grid-template-columns: 8.5rem minmax(0, 1fr); gap: 0.25rem 0.75rem; padding: 0.6rem 0; border-top: 1px solid var(--line); }
.facts dt { color: var(--muted); font-size: 0.85rem; }
.facts dd { margin: 0; }
.facts dd b { font-size: 1.5rem; font-weight: 700; margin-right: 0.2rem; }
.facts dd p { margin: 0.25rem 0 0; font-size: 0.9rem; }
.swatch { display: inline-block; width: 0.8rem; height: 0.8rem; margin-left: 0.35rem; border: 1px solid rgba(0, 0, 0, 0.25); border-radius: 0.15rem; vertical-align: -0.1em; }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-top: 0.9rem; }
.actions .primary { background: var(--accent); color: #fff; border-color: var(--accent); }
.actions .primary:hover { background: #8f001d; }
.status { margin: 0.5rem 0 0; font-size: 0.85rem; color: var(--muted); word-break: break-all; }
.back { margin: 0 0 0.5rem; }
.back button { border: 0; background: none; padding: 0; color: var(--accent); }

/* Method panel */
dialog { width: min(42rem, calc(100% - 2rem)); max-height: 86vh; overflow: auto; padding: 1.5rem 1.75rem 1.75rem;
  border: 1px solid var(--line); border-radius: 0.75rem; background: var(--card); color: var(--ink); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.3); }
dialog::backdrop { background: rgba(28, 28, 28, 0.55); }
dialog h2 { margin: 0 0 0.75rem; font-family: var(--serif); font-weight: 600; font-size: 1.6rem; }
dialog h3 { margin: 1.25rem 0 0.35rem; font-size: 1.05rem; }
dialog p { margin: 0.4rem 0; }
dialog .close { position: sticky; top: 0; float: right; width: 2rem; height: 2rem; border: 1px solid var(--line); border-radius: 50%; background: var(--card); font-size: 1.2rem; line-height: 1; }
.labels { margin: 0.5rem 0; }
.labels div { display: grid; grid-template-columns: 4.5rem minmax(0, 1fr); gap: 0.75rem; padding: 0.6rem 0; border-top: 1px solid var(--line); }
.labels dt { font-weight: 700; }
.labels dd { margin: 0; }
.original, [lang="en"] { font-style: italic; }
code { font-size: 0.9em; background: #f1ece4; padding: 0.05rem 0.3rem; border-radius: 0.25rem; }

/* Footer */
footer { margin: 2rem 0 0; padding-top: 1rem; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.85rem; }
footer p { margin: 0.35rem 0; }
.error { padding: 1rem; border: 1px solid var(--accent); border-radius: 0.5rem; background: var(--card); }
```

Create `site/js/render.js`:

```javascript
// Drawing the map with d3, which index.html loads as a global from vendor/d3.v7.min.js.
import { STRIP_WIDTH, layout, textColor } from "./treemap.js";

// The height follows the width so that the ten tiles stay readable on a phone.
export function mapSize(width) {
  return { width: Math.max(300, width), height: Math.round(Math.min(560, Math.max(320, width * 0.6))) };
}

// members: [{code, employed}] → one tile each, sized by the number of employed.
// describe: {mapLabel, selected, fill(tile), label(tile), text(tile), strip}. The tile whose code is `selected`
// is marked. onOpen(code) opens a tile.
export function drawMap(d3, container, members, describe, onOpen) {
  const { width, height } = mapSize(container.clientWidth || 720);
  const tiles = layout(d3, members.map((member) => ({ code: member.code, value: member.employed })), width, height);
  container.replaceChildren();
  const svg = d3.select(container).append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`).attr("class", "map-svg")
    .attr("role", "group").attr("aria-label", describe.mapLabel);
  svg.append("defs").append("pattern").attr("id", "stripes")
    .attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)")
    .append("line").attr("y2", 6).attr("stroke", "#bfbfbf").attr("stroke-width", 2);
  const tooltip = d3.select(container).append("div").attr("class", "tooltip").attr("hidden", "");

  const tile = svg.selectAll("g.tile").data(tiles).join("g")
    .attr("class", (d) => `tile${d.strip ? " strip" : ""}${d.code === describe.selected ? " selected" : ""}`)
    .attr("transform", (d) => `translate(${d.x},${d.y})`)
    .attr("tabindex", 0).attr("role", "button").attr("aria-label", (d) => describe.text(d));
  tile.append("rect").attr("width", (d) => d.width).attr("height", (d) => d.height).attr("fill", (d) => describe.fill(d));
  // A tile too small for its label has no label; the tooltip says everything on hover.
  tile.filter((d) => !d.strip && d.width >= 72 && d.height >= 48).append("foreignObject")
    .attr("x", 6).attr("y", 6).attr("width", (d) => d.width - 12).attr("height", (d) => d.height - 12)
    .append("xhtml:div").attr("class", (d) => `tile-label ${d.width > d.height * 1.5 ? "wide" : "tall"}`)
    .style("color", (d) => textColor(describe.fill(d)))
    .html((d) => describe.label(d));
  tile.filter((d) => d.strip && d.height >= 120).append("text").attr("class", "strip-label")
    .attr("transform", `translate(${STRIP_WIDTH - 3}, ${height - 8}) rotate(-90)`).text(describe.strip);

  const move = (event, d) => {
    const [x, y] = d3.pointer(event, container);
    tooltip.attr("hidden", null).text(describe.text(d))
      .style("left", x > width / 2 ? "" : `${x + 14}px`)
      .style("right", x > width / 2 ? `${width - x + 14}px` : "")
      .style("top", `${Math.min(y + 16, height - 48)}px`);
  };
  tile.on("click", (event, d) => onOpen(d.code))
    .on("keydown", (event, d) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onOpen(d.code);
      }
    })
    .on("mouseenter", move).on("mousemove", move).on("mouseleave", () => tooltip.attr("hidden", ""))
    .on("focus", (event, d) => tooltip.attr("hidden", null).text(describe.text(d))
      .style("left", `${Math.min(d.x + 6, width / 2)}px`).style("right", "")
      .style("top", `${Math.min(d.y + 6, height - 64)}px`))
    .on("blur", () => tooltip.attr("hidden", ""));
}
```

Create `site/js/app.js`:

```javascript
// The page: reads the address, draws the map and the panel, and wires the controls.
import { forCode, parent, parse } from "./address.js";
import { footerHtml, methodHtml, rzsSource } from "./about.js";
import { escapeHtml, legendHtml, panel, prepare, textOf, tooltipText } from "./panel.js";
import { drawMap } from "./render.js";
import { buildIndex, search } from "./search.js";
import { currentScript, rememberScript, toCyrillic } from "./script.js";
import { SERVE_COMMAND, STRINGS, t, ui } from "./strings.js";
import { LAYERS } from "./treemap.js";

const app = document.getElementById("app");
const d3 = globalThis.d3;
const LAYER_KEY = { ilo: "layerIlo", model: "layerModel", wage: "layerWage" };
const SCRIPT_NAME = { lat: "Latinica", cyr: "Ćirilica" };  // each is shown in its own script

let data = null;
let index = [];
let layer = "ilo";
let query = "";
let hits = [];
let active = 0;  // the result marked in the search list
let lastWidth = 0;

// The code in the address: an occupation, a sub-major group, a major group, or null for an unknown or empty address.
function selection() {
  const code = parse(location.hash);
  const known = [data.occupations, data.submajors, data.groups].some((list) => list.some((member) => member.code === code));
  return code && known ? code : null;
}

const find = (list, code) => list.find((member) => member.code === code);
const open = (code) => { location.hash = code ? forCode(code) : ""; };
const openResult = (code) => { query = ""; hits = []; open(code); };

function header() {
  const other = currentScript() === "cyr" ? "lat" : "cyr";
  const layerButtons = LAYERS.map((name) =>
    `<button data-layer="${name}" aria-pressed="${name === layer}">${ui(LAYER_KEY[name])}</button>`).join("");
  return `<header><div class="title"><h1>${t(STRINGS.siteTitle)}</h1><p class="tagline">${ui("tagline")}</p></div>` +
    `<div class="controls"><div class="layers" role="group" aria-label="${ui("layerLabel")}">${layerButtons}</div>` +
    `<button id="open-method">${ui("methodOpen")}</button>` +
    `<button id="script-toggle" lang="${other === "cyr" ? "sr-Cyrl" : "sr-Latn"}">${toCyrillic(SCRIPT_NAME[other])}</button></div>` +
    `<div class="search"><input id="search" type="search" autocomplete="off" spellcheck="false"` +
    ` placeholder="${ui("searchPlaceholder")}" aria-label="${ui("searchLabel")}" aria-describedby="search-hint">` +
    `<p class="hint" id="search-hint">${ui("searchHint")}</p><ul id="results" role="listbox" aria-label="${ui("searchLabel")}" hidden></ul></div></header>`;
}

function crumbs(code) {
  if (!code) return "";
  const name = (member) => escapeName(member.name);
  const group = find(data.groups, code[0]);
  const items = [`<button data-code="">${ui("allGroups")}</button>`,
    code.length === 1 ? `<span>${name(group)}</span>` : `<button data-code="${group.code}">${name(group)}</button>`];
  if (code.length > 1) {
    const submajor = find(data.submajors, code.slice(0, 2));
    items.push(code.length === 2 ? `<span>${name(submajor)}</span>` : `<button data-code="${submajor.code}">${name(submajor)}</button>`);
  }
  return `<nav class="crumbs" aria-label="${ui("crumbsLabel")}">${items.join(" › ")}</nav>`;
}

const escapeName = (bilingual) => escapeHtml(textOf(bilingual));

function resultsHtml() {
  if (!hits.length) return query ? `<li class="empty">${ui("noResults")}</li>` : "";
  return hits.map(({ code, via }, k) => `<li role="option" aria-selected="${k === active}"><button data-code="${code}" class="${k === active ? "active" : ""}">` +
    `${escapeName(find(data.occupations, code).name)} <small>${code}${via ? " › " + escapeHtml(via) : ""}</small></button></li>`).join("");
}

function showResults() {
  const list = document.getElementById("results");
  list.innerHTML = resultsHtml();
  list.hidden = !list.children.length;
}

// What each tile looks like and says: a tile is a major group, or, inside one, a sub-major group.
// `code` is the code in the address; inside a group, the sub-major group it names is marked.
function describe(view, group, code) {
  const member = (tile) => find(group ? view.data.submajors : view.data.groups, tile.code);
  return {
    mapLabel: ui("mapLabel"),
    selected: code && code.length > 1 ? code.slice(0, 2) : null,
    strip: ui("notPublished"),
    fill: (tile) => (tile.strip ? "url(#stripes)" : view.fill(member(tile))),
    label: (tile) => {
      const [number, caption] = view.number(member(tile));
      return `<span class="tile-name">${escapeName(member(tile).name)}</span>` +
        `<span class="tile-number">${number}</span><span class="tile-caption">${caption}</span>`;
    },
    text: (tile) => (tile.strip
      ? `${escapeName(member(tile).name)} · ${ui("notPublished")}`
      : tooltipText(view, member(tile))),
  };
}

function draw() {
  const map = document.getElementById("map");
  const code = selection();
  const group = code ? code[0] : null;
  const members = group ? data.submajors.filter((member) => member.group === group) : data.groups;
  drawMap(d3, map, members, describe(prepare(data, layer), group, code), open);
  lastWidth = map.clientWidth;
}

function render() {
  const view = prepare(data, layer);
  const code = selection();
  document.documentElement.lang = currentScript() === "cyr" ? "sr-Cyrl" : "sr-Latn";
  document.title = t(STRINGS.siteTitle);
  app.innerHTML = header() +
    `<main><section class="map-column">${crumbs(code)}<div id="map" class="map"></div>${legendHtml(view)}${rzsSource()}` +
    `</section><aside id="panel" class="panel">${panel(view, code)}</aside></main>` +
    `<dialog id="method" aria-label="${ui("methodTitle")}"><button id="close-method" class="close" aria-label="${ui("close")}">×</button>` +
    methodHtml(data) + `</dialog>` + footerHtml(data);
  document.getElementById("search").value = query;
  showResults();
  draw();
}

async function share(code) {
  const url = new URL(`z/${code}.html`, document.baseURI).href;
  const status = document.getElementById("share-status");
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = ui("copied");
  } catch (error) {
    status.textContent = `${ui("copyFailed")} ${url}`;
  }
}

function wire() {
  app.addEventListener("click", (event) => {
    const layerButton = event.target.closest("[data-layer]");
    if (layerButton) {
      layer = layerButton.dataset.layer;
      render();
    } else if (event.target.closest("#script-toggle")) {
      const other = currentScript() === "cyr" ? "lat" : "cyr";
      rememberScript(other);
      const address = new URL(location.href);
      address.searchParams.set("script", other);
      history.replaceState(null, "", address);
      render();
    } else if (event.target.closest("#open-method")) {
      document.getElementById("method").showModal();
    } else if (event.target.closest("#close-method")) {
      document.getElementById("method").close();
    } else if (event.target.closest("#share")) {
      share(selection());
    } else if (event.target.closest("#results [data-code]")) {
      openResult(event.target.closest("[data-code]").dataset.code);
    } else if (event.target.closest("[data-code]")) {
      open(event.target.closest("[data-code]").dataset.code || null);
    }
  });

  app.addEventListener("input", (event) => {
    if (event.target.id !== "search") return;
    query = event.target.value;
    hits = search(index, query);
    active = 0;
    showResults();
  });

  app.addEventListener("keydown", (event) => {
    if (event.target.id !== "search") return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!hits.length) return;
      active = (active + (event.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length;
      showResults();
      document.querySelector("#results .active")?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (hits[active]) openResult(hits[active].code);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      query = "";
      event.target.value = "";
      hits = [];
      showResults();
      event.target.blur();
    }
  });

  // "/" moves the focus to the search, the left arrow returns to the parent, Esc closes the card.
  document.addEventListener("keydown", (event) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
    if (event.key === "/" && !typing) {
      event.preventDefault();
      document.getElementById("search").focus();
    } else if (event.key === "ArrowLeft" && !typing && !document.getElementById("method").open) {
      const code = selection();
      if (code) open(parent(code));
    } else if (event.key === "Escape") {
      const code = selection();
      if (code && code.length === 4 && !document.getElementById("method").open) open(parent(code));
    }
  });

  // The map is drawn again when its width changes by a step; a smaller change keeps the drawing.
  new ResizeObserver(() => {
    const map = document.getElementById("map");
    if (map && Math.abs(map.clientWidth - lastWidth) >= 24) draw();
  }).observe(app);
}

async function boot() {
  try {
    data = await (await fetch(new URL("data.json", document.baseURI))).json();
  } catch (error) {
    app.innerHTML = `<p class="error">${ui("failedToLoad")} <code>${SERVE_COMMAND}</code></p>`;
    return;
  }
  index = buildIndex(data.occupations);
  wire();
  render();
  window.addEventListener("hashchange", render);
}

boot();
```

Create `scripts/smoke.mjs`:

```javascript
// The site in headless Chromium: every point of the design's section 7, at a desk width and at 360 pixels.
// Run: NODE_PATH=$(npm root -g) node scripts/smoke.mjs        (needs the playwright package and a Chromium)
import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { toCyrillic } from "../site/js/script.js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PORT = 8790;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
};

// The newest Chromium in Playwright's cache, whichever version of Playwright put it there.
async function chromiumPath() {
  const root = join(homedir(), ".cache", "ms-playwright");
  const folders = await readdir(root).catch(() => []);
  const binaries = folders.flatMap((folder) => {
    if (folder.startsWith("chromium_headless_shell-")) return [join(root, folder, "chrome-headless-shell-linux64/chrome-headless-shell")];
    if (folder.startsWith("chromium-")) return [join(root, folder, "chrome-linux64/chrome")];
    return [];
  });
  return binaries.sort().at(-1);
}

const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", "site"], { stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 800));

const browser = await chromium.launch({ executablePath: await chromiumPath() });
const problems = [];
const watch = (page) => {
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
};
const open = async (page, path) => {
  await page.goto(`${ORIGIN}/${path}`, { waitUntil: "networkidle" });
  await page.waitForSelector(".tile", { timeout: 10000 });
};
const hash = (page) => page.evaluate(() => location.hash);
const text = (page, selector) => page.locator(selector).innerText();

try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  watch(page);

  await open(page, "index.html");
  check("the map shows ten major groups", (await page.locator(".tile").count()) === 10);
  check("the header offers three layers, the method panel and the script", (await page.locator("[data-layer]").count()) === 3 &&
    (await page.locator("#open-method").count()) === 1 && (await page.locator("#script-toggle").count()) === 1);
  check("every figure of RZS has its source with a link", (await text(page, ".map-column")).includes("Izvor: Republički zavod za statistiku") &&
    (await page.locator(".map-column a[href^='https://data.stat.gov.rs']").count()) === 1);

  await page.click(".tile >> nth=1");
  await page.waitForFunction(() => location.hash === "#/2" && document.querySelectorAll("#panel .row").length === 6);
  check("clicking a major group opens it: its sub-major groups on the map and in the panel",
    (await page.locator(".tile").count()) === 6 && (await page.locator("#panel .row").count()) === 6 && (await text(page, ".crumbs")).includes("Sve grupe"));
  await page.click(".tile >> nth=2");
  await page.waitForFunction(() => location.hash.length === 4 && document.querySelectorAll("#panel .job").length > 0);
  check("clicking a sub-major group lists its occupations sorted by ILO score", (await page.locator(".job").count()) > 0 &&
    (await page.locator(".tile.selected").count()) === 1, await hash(page));
  const scores = await page.locator(".job-scores span:first-child").allInnerTexts();
  const numbers = scores.map((line) => Number(line.replace("ILO ", "")));
  check("occupations are listed from the highest ILO score down", numbers.every((n, k) => k === 0 || numbers[k - 1] >= n), numbers.join(","));

  await page.click("[data-layer='wage']");
  const legend = await text(page, ".legend");
  check("the wage layer is green and says so", legend.includes("Zarada") && legend.includes("nisko 0") && legend.includes("visoko"));
  await page.click("[data-layer='model']");
  check("the model layer is there", (await text(page, ".legend")).includes("Ocena modela"));

  await open(page, "index.html?script=cyr");
  check("script=cyr shows the page in Cyrillic", (await text(page, "h1")) === toCyrillic("AI i zanimanja u Srbiji") &&
    (await page.evaluate(() => document.documentElement.lang)) === "sr-Cyrl", await text(page, "h1"));
  await page.click("#script-toggle");
  check("the script button returns to Latin, also when the address carried a script, and remembers the choice",
    (await text(page, "h1")) === "AI i zanimanja u Srbiji" && (await page.evaluate(() => location.search)) === "?script=lat" &&
    (await page.evaluate(() => localStorage.getItem("serbiajobs.script"))) === "lat");

  await open(page, "index.html");
  await page.keyboard.press("/");
  check("/ moves the focus to the search box", await page.evaluate(() => document.activeElement.id === "search"));
  await page.keyboard.type("PROGRAMER");
  await page.waitForFunction(() => document.getElementById("results").innerText.includes("2512"));
  const found = await text(page, "#results");
  check("the search finds a name in any script and without diacritics, and shows the synonym that matched",
    found.includes("2514") && found.includes("Programeri aplikacija") && found.includes("2512 › Programer"), found);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.hash.length > 2 && document.getElementById("results").hidden);
  check("Enter opens the first result and closes the list", (await hash(page)) !== "" && !(await page.locator("#results").isVisible()), await hash(page));

  await open(page, "index.html#/2512");
  const card = await text(page, "#panel .card");
  check("#/2512 opens the card of the occupation: both scores, the wage with RZS, the share button and the page",
    (await page.locator("#panel .card").count()) === 1 &&
    ["Izloženost po ILO-u", "Ocena modela", "RZS", "Podeli"].every((word) => card.includes(word)) &&
    (await page.locator('#panel a[href="z/2512.html"]').count()) === 1);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
  await page.click("#share");
  await page.waitForFunction(() => document.getElementById("share-status").textContent.length > 0);
  check("Podeli copies the address of the static page", (await text(page, "#share-status")) === "Veza je kopirana." &&
    (await page.evaluate(() => navigator.clipboard.readText())) === `${ORIGIN}/z/2512.html`);
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() => location.hash === "#/25");
  check("the left arrow returns to the parent", true);
  await open(page, "index.html#/2512");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => location.hash === "#/25");
  check("Esc closes the card", true);
  await open(page, "index.html#/zzz");
  check("an unknown address shows the plain map", (await page.locator(".tile").count()) === 10 && (await page.locator(".crumbs").count()) === 0);

  await page.click("#open-method");
  await page.waitForFunction(() => document.getElementById("method").open);
  const method = await text(page, "#method");
  check("the method panel explains the three labels, the coverage, the model and what a score does not mean",
    ["RZS", "ILO", "model", "ne pokriva Kosovo i Metohiju", "Nije predviđanje", "Gmyrek, P."].every((word) => method.includes(word)));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("method").open);
  check("Esc closes the method panel", true);
  const footer = await text(page, "footer");
  check("the footer names the sources and the attributions",
    ["Republički zavod za statistiku", "lfsa_egai2d", "© Eurostat", "ILO", "CC BY 4.0", "karpathy/jobs", "d3", "MIT"].every((word) => footer.includes(word)));

  await page.goto(`${ORIGIN}/z/2512.html`, { waitUntil: "networkidle" });
  check("the static page has the title and the description, and links to the map",
    (await page.title()).endsWith("— AI i zanimanja u Srbiji") &&
    (await page.locator('meta[name="description"]').getAttribute("content")).includes("Izloženost po ILO-u") &&
    (await page.locator('a[href="../index.html#/2512"]').count()) === 1, await page.title());

  const phone = await browser.newPage({ viewport: { width: 360, height: 740 } });
  watch(phone);
  await open(phone, "index.html#/2512");
  const map = await phone.locator("#map").boundingBox();
  const panel = await phone.locator("#panel").boundingBox();
  check("at 360 pixels the panel sits under the map and nothing scrolls sideways",
    map.width <= 360 && panel.y >= map.y + map.height && (await phone.evaluate(() => document.documentElement.scrollWidth)) <= 360,
    `map ${map.width}×${map.height}, panel y ${panel.y}`);

  check("no error in the browser's console", problems.length === 0, problems.join(" | "));
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} of ${results.length} checks pass`);
process.exit(failed ? 1 : 0);
```

Create `scripts/shots.mjs`:

```javascript
// Screenshots of the site into docs/images/ for the README: a local server and headless Chromium.
// Run: NODE_PATH=$(npm root -g) node scripts/shots.mjs        (needs the playwright package and its Chromium)
import { spawn } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PORT = 8791;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const OUT = "docs/images";
const PAGES = [
  ["index.html", "map", 1366],
  ["index.html#/2", "group", 1366],
  ["index.html#/25", "submajor", 1366],
  ["index.html#/2512", "occupation", 1366],
  ["index.html#/2512", "phone", 360],
  ["index.html?script=cyr", "cyrillic", 1366],
];

const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", "site"], { stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 800));

// The newest Chromium in Playwright's cache, whichever version of Playwright put it there.
async function chromiumPath() {
  const root = join(homedir(), ".cache", "ms-playwright");
  const folders = await readdir(root).catch(() => []);
  const binaries = folders.flatMap((folder) => {
    if (folder.startsWith("chromium_headless_shell-")) return [join(root, folder, "chrome-headless-shell-linux64/chrome-headless-shell")];
    if (folder.startsWith("chromium-")) return [join(root, folder, "chrome-linux64/chrome")];
    return [];
  });
  return binaries.sort().at(-1);
}

const browser = await chromium.launch({ executablePath: await chromiumPath() });
const problems = [];
try {
  await mkdir(OUT, { recursive: true });
  for (const [path, name, width] of PAGES) {
    const page = await browser.newPage({ viewport: { width, height: width < 600 ? 740 : 860 } });
    page.on("pageerror", (error) => problems.push(`${name}: ${error}`));
    page.on("console", (message) => { if (message.type() === "error") problems.push(`${name}: ${message.text()}`); });
    await page.goto(`${ORIGIN}/${path}`, { waitUntil: "networkidle" });
    await page.waitForSelector(".tile", { timeout: 10000 });
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    console.log(`${OUT}/${name}.png`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
```

- [ ] **Step 2: Run the unit tests again**

Run: `node --test "tests/js/**/*.test.js"`
Expected: `# tests 43`, `# pass 43`, `# fail 0` — `site/data.json` is on the branch, so the test over every Serbian name runs.

- [ ] **Step 3: Run the browser check**

Run: `NODE_PATH=$HOME/.nvm/versions/node/v22.23.4/lib/node_modules node scripts/smoke.mjs`
Expected: 24 lines starting with `PASS`, then `24 of 24 checks pass`, and exit code 0. The script takes the newest Chromium in `~/.cache/ms-playwright/`. If Playwright is not at that path, use `NODE_PATH=$(npm root -g)`.

If a check fails, read its line: it names the point of section 7 that does not work. Fix the page, never the check, unless the check itself is wrong — then say so in the report.

- [ ] **Step 4: Look at the page once**

Run: `NODE_PATH=$HOME/.nvm/versions/node/v22.23.4/lib/node_modules node scripts/shots.mjs`
Expected: six lines `docs/images/<name>.png` for `map`, `group`, `submajor`, `occupation`, `phone` and `cyrillic`, exit code 0. Open `docs/images/map.png`, `docs/images/occupation.png` and `docs/images/phone.png` and look: the ten tiles are readable, the card shows both scores, and at 360 pixels the panel is under the map. Before the score stage ran, the model layer is grey and says `model nije dao ocenu`: that is the state of the data, not a fault.

- [ ] **Step 5: Commit**

`docs/images/` is left out: the pictures for the README are taken after the model scores exist.

```bash
git add site/index.html site/style.css site/js/render.js site/js/app.js scripts/smoke.mjs scripts/shots.mjs
git commit -m "Add the page: the map, the panel and the browser check"
```

- [ ] **Step 6: Report**

Run `git status --short` and `git log --oneline main..HEAD`. Report the commit list, the output of the browser check and what the three pictures show. Do not merge.

---

## What happens after this plan

The orchestrator merges the branch, runs the score stage on the real sources, builds, checks and takes the pictures, and follows `docs/superpowers/plans/2026-12-18-serbiajobs-ship.md`.

---

## Note after the final review (2026-12-18)

The whole-branch review followed the tasks above. Its fixes are on `main` (the commit "Mark a flagged wage wherever it is shown; say where the numbers come from"). The code on `main` is the reference; this is what differs from the text of the tasks:

- `site/js/panel.js`: a wage the bulletin flagged (`wage_reliability: "low"`) is marked "manje pouzdano" in the lists, on hover and on the card. The text of Task 1 dropped the marker; group 6's wage is flagged in the real bulletin.
- `site/js/about.js`: the method panel says that the numbers of the employed come from Eurostat's table at both levels, with the RZS database as the cross-check, and that the wage is published for nine major groups.
- `site/js/app.js`: opening a search result also clears the result list.
- `scripts/smoke.mjs`: three checks more, 27 in all: the marker of a flagged wage on the map, in the list, on the card in every layer, and on the static page.
- `tests/js/`: one test more; the whole suite is 44.
