# Bilten Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the look of the site in "Bilten" — a statistical bulletin that became a living page — chosen by the user on 2026-12-18, with every function, both scripts and the honesty rule intact.

**Architecture:** The data and the pipeline stages do not change. The page shell, the panel module, the map drawing and the stylesheet are rewritten around two new modules: `figures.js` (the source of every figure: its mark and the note that explains it) and `finding.js` (the sentences that say where the visitor is). Fonts are served from the site. The static pages take the same world from one shared stylesheet.

**Tech Stack:** static HTML + CSS + vanilla ES modules, d3 v7 (already vendored), Python 3.11+ pipeline for the static pages, `node --test`, `unittest`, a Playwright smoke script.

## Global Constraints

Every task's requirements include this section.

1. **Honesty rule.** Every number carries exactly one label: RZS, ILO or `model`. A value the source did not publish reads "nije objavljeno"; a value the source flagged reads "manje pouzdano". Nothing is estimated. ILO is a protected name and stays Latin in both scripts.
2. **Language.** The interface is Serbian only. Every new sentence is written in Serbian Latin in `STRINGS` (`site/js/strings.js`) or in the pipeline's text module and goes through `t()` / `ui()` (JS) or `to_cyrillic` (Python). Cyrillic is never typed by hand. Code and docs stay in English.
3. **Functions stay.** Three layers (`ilo`, `model`, `wage`), search over names and synonyms in either script, addresses `#/4132`, `#/43`, `#/4`, the occupation card, the keyboard (`/` focuses the search, `Esc` closes, the left arrow returns to the parent), the script switch remembered and carried in the address, the share button, the link to the static page.
4. **Runtime.** The site asks nothing from any other server. Fonts are files under `site/fonts/` declared in `site/fonts.css`; no font stylesheet from another host, no font data URI.
5. **Escaping.** Every piece of text that comes from `site/data.json` goes through `escapeHtml` before it enters markup.
6. **Tests.** `uv run python -m unittest discover -s tests -b` (81 today), `node --test "tests/js/**/*.test.js"` (44 today) and `NODE_PATH=$HOME/.nvm/versions/node/v22.23.4/lib/node_modules node scripts/smoke.mjs` (27 today) pass at the end of every task. A new behaviour gets its test first, seen failing.
7. **Secrets.** Never print, read or commit the API key; `.env` stays ignored. Never touch `~/Documents/github/serbiaciv`.
8. **Craft floor** (`/home/nistrator/.zcode/skills/impeccable/reference/craft-floor.md`): no kicker or eyebrow above a heading; no hero-metric block (a big number with a small label over it and supporting stats around it); numbers only where they carry information; no modal dialog for reading; no hard offset shadows, no pills, no gradients, no rounded card shells; body text contrast ≥ 4.5:1 and large text ≥ 3:1; no system font as the display voice; selection, caret, focus ring and scrollbars themed; `prefers-reduced-motion: reduce` removes every transition.
9. **Composition contract.** `.impeccable/mocks/decision/grounded-bilten.html` is the first viewport at 1440 × 900: its arrangement, palette, type and density are what the build matches, with the deltas of the Design Specification below. At 1280–1600 px wide the first viewport keeps the running head, the title, the finding, the search, the legend and the chart. At 360 px nothing scrolls sideways.
10. **Work in the worktree** `~/Documents/github/serbiajobs/.worktrees/bilten` on branch `redesign/bilten`. Never work on `main`.

---

## Design Specification

### D1 Tokens

```css
:root {
  --paper: #f6f1e6;            /* the ground */
  --ink: #1c1a17;              /* text and hairlines */
  --ink-soft: #5d574c;         /* secondary text, tinted from the ink */
  --oxblood: #7a1f2b;          /* the one accent: lead figures, the active state */
  --rule: rgba(28, 26, 23, .4);/* hairline rules */
  --neutral: #e7e1d3;          /* a tile with no value in this layer */
  --bare: #dcd6c8;             /* a tile with no score at all */
  --serif: "PT Serif", Georgia, "Times New Roman", serif;
  --sans: "PT Sans Narrow", "Arial Narrow", Arial, sans-serif;
  --margin: clamp(20px, 4.45vw, 64px);
  --column: clamp(330px, 31.1vw, 448px);
  --gap: clamp(28px, 3.9vw, 56px);
}
```

Colour ramps, five steps from low to high, one per layer (`STEPS` in `site/js/treemap.js`, mirrored as `--ramp-ilo`, `--ramp-model`, `--ramp-wage`):

| Step | ilo | model | wage | Text on it |
| --- | --- | --- | --- | --- |
| 0 | `#eef1f6` | `#f6e9e6` | `#eef3ea` | ink |
| 1 | `#cdd7e5` | `#e3c3bc` | `#cfdfc4` | ink |
| 2 | `#9fb4cf` | `#cc8f85` | `#a3c294` | ink |
| 3 | `#4a6a92` | `#8f2f3a` | `#3f6b36` | paper |
| 4 | `#14355e` | `#6b1a26` | `#22471f` | paper |

### D2 The first viewport at 1440 × 900

Measured from the sketch; lift the rules from the sketch by the selector in brackets.

| Part | Where | Notes |
| --- | --- | --- |
| Running head [`.run`] | top 34, left/right 64 | left "Statistički bilten"; right "Podaci za {year}. godinu", the script switch, "GitHub". Hairline rule under it. |
| Title [`h1`] | top 70, 50 px / 1.1, weight 600 | "Veštačka inteligencija i zanimanja u Srbiji" |
| Subtitle [`.sub`] | top 140, 14.5 px, letter-spacing .14em, uppercase | "Izloženost po ILO-u, ocena modela i zarada po grupama zanimanja" |
| Left column | left 64, top 206, width 448 | in this order: the finding, the search, the legend, the counts table |
| Figure caption [`.ptitle`] | left 568, top 196, italic 13.5 px | "Grafikon 1. …" |
| Chart | left 568, top 224, 808 × 540 | ten outlined rectangles |
| Notes [`.notes`] | left/right 64, top 786 | the note, the sources, the legend ends, the links |

Deltas from the sketch, each forced by the craft floor: the kicker "Ukupno zaposlenih" and the bare giant number become **the finding** (D5); the kicker "Sloj boje" and the numbered list become **the legend that switches the layer** (D6); the kicker "Pronađite zanimanje" goes, the search keeps its placeholder and `aria-label`.

### D3 The chart

- `#map` gets its height from CSS: `clamp(360px, calc(100vh - 430px), 540px)` in two columns (accepted deviation from 360: the sources row closes the first viewport), `clamp(300px, 60vw, 460px)` in one. `drawMap` reads `container.clientHeight`.
- A rectangle: fill from the ramp; `stroke: rgba(28,26,23,.55)`, 1 px; the selected one `stroke: var(--oxblood)`, 2 px; on hover and focus the stroke becomes the ink. No other effect.
- A rectangle's label, when it is at least 72 × 48: the name (serif 700, 12–26 px by the rectangle's size, as today), then at the bottom its figures, each `figure(value, source)` in serif 700 tabular, 18–56 px by size: the layer's value (ILO score, model score or wage) and the number of employed. In the wage layer a sub-major group prints only its employed. A rectangle without a value prints no figure.
- A sub-major group with no published number stays the strip on the right with "nije objavljeno".
- The tooltip keeps its text (`tooltipText`) and becomes a small ruled note on paper.

### D4 Figure numbers and captions

The number of a figure is the path to it.

```js
// "Grafikon 1", "Grafikon 1.4", "Tabela 1.4.3": the number is the path from the whole map.
export function figureNumber(word, selection) {
  return [word, "1", ...(selection ?? "")].join(".");
}
```

`selection` is the code in the address: `null`, `"4"` or `"43"`. The chart caption is `figureNumber(ui("chart"), selection)` followed by the level (`ui("chartGroups")` = "Glavne grupe zanimanja", or `ui("chartSubmajors")` = "Podgrupe glavne grupe {group}"), the layer (`ui("byIlo")` = "po izloženosti veštačkoj inteligenciji", `ui("byModel")` = "po oceni modela", `ui("byWage")` = "po prosečnoj godišnjoj zaradi") and the year (`meta.wages.year` in the wage layer, else `meta.lfs.year`), ending with a period: "Grafikon 1. Glavne grupe zanimanja po izloženosti veštačkoj inteligenciji, 2025."

### D5 The finding

One or two sentences in the left column, set in serif at 26–30 px, that change with the path and the layer. A figure inside them is `figure(value, source)`: the first figure of the page (`.fig-lead`) is set at 56–64 px in oxblood, the others at the size of the sentence in oxblood. A group named in a finding is a button that opens it (`<button type="button" class="name" data-code="4">`). "manje pouzdano" follows a flagged figure as `<i class="flag"> · manje pouzdano</i>` (the same middle dot the page has always used).

| Where | Layer | Sentences |
| --- | --- | --- |
| whole map | ilo, model | "U Srbiji je {year}. radilo {employed} ljudi{RZS}." Then, when some group has a value: "Najveću prosečnu ocenu izloženosti ima glavna grupa {name}: {value} od 100{ILO}." or "Najveću prosečnu ocenu modela ima glavna grupu {name}: {value} od 10{model}." |
| whole map | wage | "Najvišu prosečnu godišnju zaradu u {wageYear}. imala je glavna grupa {name}: {value} dinara{RZS}" + its flag; then the sentence with the employed. When no group has a wage, only the sentence with the employed. |
| major group | ilo, model | "U glavnoj grupi {name} radi {employed} ljudi{RZS}" + flag. Then "Prosečna ocena izloženosti u njoj je {value} od 100{ILO}." or "Prosečna ocena modela u njoj je {value} od 10{model}."; without a value "Za ovu grupu nema ocene ILO-a." or "Za ovu grupu model nije dao ocenu." |
| major group | wage | "Prosečna godišnja zarada u glavnoj grupi {name} bila je {wageYear}. {value} dinara{RZS}" + flag, or "Za glavnu grupu {name} zarada nije objavljena." Then "U njoj radi {employed} ljudi{RZS}" + flag. |
| sub-major group | ilo, model | "U podgrupi {name} radi {employed} ljudi{RZS}" + flag, or "Za podgrupu {name} broj zaposlenih nije objavljen." Then the sentence with the average, as for a major group but with "podgrupu": "Prosečna ocena izloženosti u njoj je {value} od 100{ILO}.", or without a value "Za ovu podgrupu nema ocene ILO-a." or "Za ovu podgrupu model nije dao ocenu." |
| sub-major group | wage | "Zarada podgrupe {name} nije objavljena; prosečna godišnja zarada glavne grupe {name} bila je {wageYear}. {value} dinara{RZS}" + flag; without a group wage "Zarada podgrupe {name} nije objavljena, ni zarada glavne grupe {name}." |

An ILO average is rounded to a whole number; a model average has one decimal and a comma (`7,0`); employed and wages use `employed()` and `wage()` from `format.js`. An occupation has no finding: the entry takes the column.

### D6 Source marks, notes, legend

- `mark(source)` is `<button type="button" class="src" data-source="rzs" aria-label="Izvor RZS" aria-expanded="false">RZS</button>` with `rzs` → `t("RZS")`, `ilo` → `ILO`, `model` → `t("model")`. It is set raised (`vertical-align: super; font-size: .52em`) in the narrow sans, weight 700, with a 1 px dotted underline.
- One note for the page, `<aside id="source-note" class="source-note" role="note" hidden>`, opens beside the mark that was activated (tapping the same mark again, `Esc`, or a click outside closes it). Its text is one sentence: `noteRzs` = "Republički zavod za statistiku: broj zaposlenih je iz Ankete o radnoj snazi za {lfs}. godinu, a zarade iz Istraživanja o strukturi zarada za {wages}. godinu.", `noteIlo` = "Međunarodna organizacija rada: ocena izloženosti po zanimanju, iz radne sveske 140 (2025).", `noteModel` = "Jezički model {model}: ocena od 0 do 10 je njegovo mišljenje o zadacima zanimanja, ne merenje." The RZS note carries the link to the RZS database, the ILO note the link to the repository (both constants move from `about.js` to `figures.js` as exports).
- `legendHtml(view)` is the legend and the layer switch in one: three rows (`<div class="legend-row">` holding two sibling buttons: `<button type="button" class="legend-layer" data-layer="ilo" aria-pressed="true">` and the source `mark()` — a button cannot sit inside a button), the layer button with the five steps of its ramp, the layer's name and the ends "0 – 100", "0 – 10" or "0 – {wage max}". The active row has its name in oxblood and an oxblood rule under it. Under the rows one sentence says what the colour means and names the colourless rectangle: `bez ocene ILO-a`, `model nije dao ocenu` or `zarada podgrupe nije objavljena`.

### D7 Tables

The lists of the panel become tables (`<table class="sheet">`) under the chart, in the order the data has them.

| Level | Caption | Columns |
| --- | --- | --- |
| whole map | "Tabela 1. Glavne grupe zanimanja: broj zaposlenih, ocene i zarada" | Šifra · Naziv · Zaposleni {RZS} · Izloženost po ILO-u {ILO} · Ocena modela {model} · Zarada {RZS} |
| major group | "Tabela 1.4. Podgrupe glavne grupe 4: broj zaposlenih i ocene" | the same without Zarada |
| sub-major group | "Tabela 1.43. Zanimanja podgrupe 43, poredana po izloženosti po ILO-u, od najviše" | Šifra · Zanimanje · Izloženost po ILO-u {ILO} · Ocena modela {model} |

The source marks sit in the column headings; the cells print bare values in tabular figures, right-aligned. A missing value prints its sentence; a flagged value is followed by `<i class="flag">manje pouzdano</i>`. The name is a button (`data-code`) that opens the row; the row of the selection has the class `is-selected` and an oxblood rule on top. A sub-major group with no occupations prints `ui("noOccupations")` instead of the table.

### D8 The entry

At `#/4132` the entry replaces the finding in the left column: the path (`ui("crumbsLabel")`), the name as `h2`, the hint `ui("noSerbianName")` when due, then a definition list — `ui("code")`, `ui("synonyms")`, `ui("cardIlo")` with `figure(ilo, "ilo")` + "od 100" and the category sentence, `ui("layerModel")` with `figure(score, "model")` + "od 10" and the rationale, `ui("cardWage")` with `figure(wage, "rzs")` followed by `ui("perYear")` and its flag — then `ui("share")`, `ui("openPage")` and the share status, and `ui("back")`.

### D9 The notes and the method

- Under the chart: `chartNote(view, selection)`: "Napomena. Površina pravougaonika odgovara broju zaposlenih{RZS}; boja je prosečna ocena izloženosti veštačkoj inteligenciji{ILO} po zanimanjima grupe." (model: "…boja je prosečna ocena modela{model} po zanimanjima grupe."; wage: "…boja je prosečna godišnja zarada glavne grupe{RZS}; podgrupe nemaju objavljenu zaradu.").
- The sources block sits directly under the chart's note, inside the first viewport, and the table of the level comes after it: the three sources with their marks and notes, the sentence "Ništa na ovoj mapi nije naša procena.", `Odakle brojevi?` and `GitHub`. `ui("areaNote")` and `footerHtml(data)` close the document.
- `Odakle brojevi?` is a button (`#open-method`, `aria-expanded`, `aria-controls="method"`) that shows `<section id="method" class="method" hidden>` under the notes and scrolls to it; `Esc` hides it. `methodHtml(data)` from `about.js` is its content, unchanged in substance.
- `footerHtml(data)` stays the last block.

### D10 Motion, authored once

1. The lead figure of the finding tweens its digits from its previous value to the new one in 400 ms when the sentence keeps its shape (the whole map → a group); otherwise the finding fades in over 160 ms.
2. When the level changes, the chart's rectangles fade in from opacity .4 in 180 ms; when only the layer changes, fill and stroke transition in 240 ms with `cubic-bezier(.2, .8, .2, 1)`.
3. The source note opens over 120 ms from 4 px below.
4. `prefers-reduced-motion: reduce`: CSS sets every duration to 0 and the JavaScript checks `matchMedia("(prefers-reduced-motion: reduce)").matches` before tweening.

### D11 Browser surfaces

```css
::selection { background: var(--oxblood); color: var(--paper); }
html { caret-color: var(--oxblood); scrollbar-color: var(--rule) var(--paper); }
:focus-visible { outline: 2px solid var(--oxblood); outline-offset: 2px; }
a { color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .18em; }
a:hover { color: var(--oxblood); }
```

### D12 Responsive

- Two columns from 1180 px. Below that one column, in this order: the finding or the entry, the search, the legend, the chart, the counts table, the table.
- Type scales with the viewport: title `clamp(30px, 3.5vw, 50px)`, the finding `clamp(22px, 2.1vw, 30px)`, its lead figure `clamp(44px, 4.5vw, 64px)`.
- At 360 px the body text is 16 px and nothing overflows.

---

## File Structure

| File | Responsibility | Task |
| --- | --- | --- |
| `site/fonts/*.woff2`, `site/fonts/OFL-*.txt`, `site/fonts.css` | the two families, served from the site | 1 |
| `site/js/figures.js` (new) | source marks, figure numbers, the note of a source | 2 |
| `site/js/finding.js` (new) | the sentences that say where the visitor is | 2 |
| `site/js/treemap.js` | ramps, the colour of a step, the colour of text on it | 2 |
| `site/js/strings.js` | every new sentence | 2, 3, 4 |
| `site/js/panel.js` | the legend, the tables, the entry, the tooltip text | 2, 3 |
| `site/js/render.js` | rectangles and labels in the bulletin's grammar | 2 |
| `site/js/app.js` | the shell and the wiring | 2, 3 |
| `site/js/about.js` | the method section and the footer; constants move to `figures.js` | 3 |
| `site/style.css` | the world: tokens, type, layout, states, motion, breakpoints | 2, 3, 5 |
| `site/index.html` | fonts preloaded, the title | 2 |
| `pipeline/build.py`, `pipeline/core/…` text, `site/z/*.html` | static pages in the same world | 4 |
| `scripts/smoke.mjs`, `scripts/shots.mjs` | the browser checks and the pictures | 2–5 |
| `README.md`, `docs/LAUNCH.md`, `NOTICE.md`, `PRODUCT.md` | what changed | 6 |

---

### Task 1: Fonts served from the site

**Files:**
- Create: `site/fonts.css`, `site/fonts/pt-serif-{regular,bold,italic}-{lat,cyr}.woff2`, `site/fonts/pt-sans-narrow-{regular,bold}-{lat,cyr}.woff2`, `site/fonts/OFL-PTSerif.txt`, `site/fonts/OFL-PTSansNarrow.txt`
- Modify: `NOTICE.md` (a section "Fonts"), `tests/test_fonts.py` (new), `pyproject.toml` (a dependency group `fonts` with `fonttools[woff]`, used only by the check script)
- Create: `scripts/check_fonts.py`

**Interfaces:**
- Produces: `site/fonts.css` declaring the families `PT Serif` (400, 700, 400 italic) and `PT Sans Narrow` (400, 700), each face split in two files by `unicode-range`: `-lat` covers U+0000–00FF, U+0100–017F, U+2000–206F, U+20AC, U+2122, U+2190–2199; `-cyr` covers U+0400–045F and U+2116.

- [ ] **Step 1: Write the failing test** in `tests/test_fonts.py`:

```python
import re
import unittest
from pathlib import Path

SITE = Path(__file__).resolve().parents[1] / "site"
CSS = (SITE / "fonts.css").read_text(encoding="utf-8")


class FontsTest(unittest.TestCase):
    def test_every_face_the_stylesheet_declares_is_a_file_on_the_site(self):
        sources = re.findall(r"url\(\"(fonts/[^\"]+\.woff2)\"\)", CSS)
        self.assertGreaterEqual(len(sources), 10)
        for source in sources:
            self.assertTrue((SITE / source).is_file(), source)
        self.assertNotIn("http", CSS)  # nothing is loaded from another host

    def test_both_families_and_the_italic_are_declared(self):
        for declaration in ('font-family: "PT Serif";', 'font-family: "PT Sans Narrow";'):
            self.assertIn(declaration, CSS)
        self.assertEqual(CSS.count("font-style: italic;"), 2)

    def test_the_licence_travels_with_the_files(self):
        self.assertTrue((SITE / "fonts" / "OFL-PTSerif.txt").is_file())
        self.assertTrue((SITE / "fonts" / "OFL-PTSansNarrow.txt").is_file())
```

- [ ] **Step 2: Run it and see it fail.** `uv run python -m unittest tests.test_fonts -v` → `FileNotFoundError` for `site/fonts.css`.
- [ ] **Step 3: Fetch the fonts into a scratch directory outside the repository** (`/tmp/sj-fonts/src/`, an empty directory of its own; never run a tool from inside it). The upstream files are in the google/fonts repository, under `ofl/ptserif/` and `ofl/ptsansnarrow/` (`https://github.com/google/fonts/tree/main/ofl/ptserif`): the TTF or OTF sources of PT Serif Regular, Bold, Italic and PT Sans Narrow Regular, Bold, and each directory's `OFL.txt`. Record the commit the files were taken from (`git ls-remote https://github.com/google/fonts HEAD`).
- [ ] **Step 4: Check the coverage before choosing.** `scripts/check_fonts.py` opens every source with fontTools (run it as `python -I` on the downloaded files) and fails when any of these codepoints is missing in a family: Latin — U+0030–0039, U+0041–005A, U+0061–007A, U+00B7, U+00A9, U+00AB, U+00BB, U+00F3, U+0106, U+0107, U+010C, U+010D, U+0110, U+0111, U+0141, U+0142, U+0144, U+015B, U+0160, U+0161, U+017C, U+017D, U+017E; Cyrillic — U+0410–044F, U+0402, U+0408, U+0409, U+040A, U+040B, U+040F, U+0452, U+0458, U+0459, U+045A, U+045B, U+045F, U+2116; punctuation — U+2013, U+2014, U+2018, U+2019, U+201C, U+201D, U+201E, U+2026, U+2190, U+2192. If PT Serif fails, the fallback in order is Source Serif 4 (`ofl/sourceserif4`), then Noto Serif (`ofl/notoserif`); the fallback for PT Sans Narrow is PT Sans (`ofl/ptsans`). The check prints, per family, the number of glyphs, the feature tags that include `tnum`, and the list of missing codepoints.
- [ ] **Step 5: Subset and convert** with pyftsubset from the dependency group, one call per file, for example:

```
uv run --group fonts pyftsubset /tmp/sj-fonts/src/ptserif/PTSerif-Regular.ttf \
  --unicodes="U+0000-00FF,U+0100-017F,U+2000-206F,U+20AC,U+2122,U+2190-2199" \
  --layout-features="kern,liga,clig,calt,locl,ccmp,mark,mkmk" --name-IDs="*" --flavor=woff2 \
  --output-file=site/fonts/pt-serif-regular-lat.woff2
```

and the same with `--unicodes="U+0400-045F,U+2116"` and the `-cyr` name. Run the subset back through `scripts/check_fonts.py` before accepting it. Target: no file above 60 KB.
- [ ] **Step 6: Write `site/fonts.css`**: one `@font-face` per file, `font-display: swap`, the `unicode-range` of its script.
- [ ] **Step 7: Run the tests**: `uv run python -m unittest tests.test_fonts -v` → pass; the whole suite → 84 passing.
- [ ] **Step 8: Record in `NOTICE.md`** under a new "Fonts" section: the two families, "SIL Open Font License 1.1", the copyright line from each `OFL.txt`, the repository and commit they were taken from, and the sentence that the files are subsets covering Serbian Latin, Serbian Cyrillic, the letters of the ILO citation and punctuation.
- [ ] **Step 9: Commit.** `git add site/fonts site/fonts.css scripts/check_fonts.py tests/test_fonts.py pyproject.toml uv.lock NOTICE.md && git commit -m "Serve the bulletin's two typefaces from the site"`

---

### Task 2: The shell, the finding and the chart at the whole map

**Files:**
- Create: `site/js/figures.js`, `site/js/finding.js`, `tests/js/figures.test.js`, `tests/js/finding.test.js`
- Modify: `site/js/treemap.js`, `site/js/strings.js`, `site/js/panel.js`, `site/js/render.js`, `site/js/app.js`, `site/style.css`, `site/index.html`, `tests/js/panel.test.js`, `tests/js/treemap.test.js`, `scripts/smoke.mjs`

**Interfaces:**
- Consumes: `site/fonts.css` (Task 1).
- Produces:
  - `figures.js`: `SOURCE_LABEL`, `mark(source) → html`, `figure(value, source) → html`, `noteHtml(source, data) → html`, `figureNumber(word, selection) → string`, `RZS_DATABASE`, `ILO_REPOSITORY`.
  - `finding.js`: `finding(view, selection) → string[] | null` (the sentences as HTML; `null` for an occupation).
  - `treemap.js`: `STEPS`, `colorFor(layer, value, max)`, `textColor(fill)`, `NEUTRAL`, `GREY`, plus the existing exports.
  - `panel.js`: `legendHtml(view)`, `chartNote(view, selection)`, `countsHtml(data)`, `nameOf(bilingual)`, `tooltipText(view, member)`, `escapeHtml`.
  - `app.js` renders, inside `#app`: `header.running`, `h1.title`, `p.subtitle`, `div.folio` (`aside.column` and `section.figure`), `footer.notes`, `section#method`.

- [ ] **Step 1: Write the failing tests.**

`tests/js/figures.test.js`:

```js
import assert from "node:assert/strict";
import { test } from "node:test";
import { figure, figureNumber, mark, noteHtml } from "../../site/js/figures.js";
import { sample } from "./sample.js";

test("A figure carries its source as a raised mark; ILO keeps its name in both scripts", () => {
  const html = figure("539.500", "rzs");
  assert.equal(html, '<span class="fig">539.500<button type="button" class="src" data-source="rzs" aria-label="Izvor RZS" aria-expanded="false">RZS</button></span>');
  assert.ok(mark("ilo").endsWith(">ILO</button>"));
});

test("The number of a figure is the path from the whole map", () => {
  assert.equal(figureNumber("Grafikon", null), "Grafikon 1");
  assert.equal(figureNumber("Grafikon", "4"), "Grafikon 1.4");
  assert.equal(figureNumber("Tabela", "43"), "Tabela 1.43");
});

test("The note on a source is one sentence, with the years and the model's name from the data", () => {
  const html = noteHtml("rzs", sample());
  assert.ok(html.includes("Ankete o radnoj snazi za 2025"));
  assert.ok(html.includes("Istraživanja o strukturi zarada za 2022"));
  assert.ok(html.includes('href="https://data.stat.gov.rs'));
  assert.ok(noteHtml("model", sample()).includes("glm-test"));
});
```

`tests/js/finding.test.js` (the sample has group 2 with 1.000 employed, a mean ILO score of 75 and a mean model score of 7; group 9 with 600 employed flagged and no scored occupation; sub-major 95 with no published number):

```js
import assert from "node:assert/strict";
import { test } from "node:test";
import { finding } from "../../site/js/finding.js";
import { prepare } from "../../site/js/panel.js";
import { sample } from "./sample.js";

const data = sample();
const text = (html) => html.replace(/<[^>]+>/g, "");

test("On the whole map the finding counts the employed and names the most exposed group", () => {
  const lines = finding(prepare(data, "ilo"), null);
  assert.equal(text(lines[0]), "U Srbiji je 2025. radilo 1.600 ljudi.");
  assert.equal(text(lines[1]), "Najveću prosečnu ocenu izloženosti ima glavna grupa Stručnjaci i umetnici: 55 od 100.");
  assert.ok(lines[1].includes('data-code="2"'));
});

test("In the wage layer the finding leads with the wage and its year", () => {
  const lines = finding(prepare(data, "wage"), null);
  assert.equal(text(lines[0]), "Najvišu prosečnu godišnju zaradu u 2022. imala je glavna grupa Stručnjaci i umetnici: 2.000.000 dinara.");
});

test("Inside a group the finding counts its people and says the average; what is missing says so", () => {
  const lines = finding(prepare(data, "ilo"), "9");
  assert.equal(text(lines[0]), "U glavnoj grupi Jednostavna zanimanja radi 600 ljudi · manje pouzdano.");
  assert.equal(text(lines[1]), "Za ovu grupu nema ocene ILO-a.");
  const bare = finding(prepare(data, "ilo"), "95");
  assert.equal(text(bare[0]), "Za podgrupu Ulični prodavci broj zaposlenih nije objavljen.");
});

test("Every figure of a finding has exactly one source, and no other number is loose", () => {
  for (const layer of ["ilo", "model", "wage"]) {
    for (const code of [null, "2", "9", "25", "95"]) {
      for (const line of finding(prepare(data, layer), code)) {
        for (const fig of line.match(/<span class="fig">.*?<\/button><\/span>/g) ?? []) {
          assert.equal((fig.match(/class="src"/g) ?? []).length, 1, fig);
        }
        const rest = line.replace(/<span class="fig">.*?<\/button><\/span>/g, "").replace(/\d{4}\./g, "")
          .replace(/ od 100/g, "").replace(/ od 10/g, "");
        assert.ok(!/\d/.test(rest), rest);
      }
    }
  }
});

test("An occupation has no finding", () => {
  assert.equal(finding(prepare(data, "ilo"), "2512"), null);
});
```

- [ ] **Step 2: Run them and see them fail.** `node --test tests/js/figures.test.js tests/js/finding.test.js` → `Cannot find module`.
- [ ] **Step 3: Add the strings** to `STRINGS` in `site/js/strings.js` (Serbian Latin, verbatim): `bulletin: "Statistički bilten"`, `dataFor: "Podaci za {year}. godinu"`, `subtitle: "Izloženost po ILO-u, ocena modela i zarada po grupama zanimanja"`, `sourceOf: "Izvor"`, `noteRzs`, `noteIlo`, `noteModel` (D6), `chart: "Grafikon"`, `table: "Tabela"`, `chartGroups: "Glavne grupe zanimanja"`, `chartSubmajors: "Podgrupe glavne grupe {group}"`, `byIlo`, `byModel`, `byWage` (D4), the sentences of D5 (`findingRoot`, `findingTopIlo`, `findingTopModel`, `findingTopWage`, `findingGroup`, `findingNoScore`, `findingGroupWage`, `findingGroupNoWage`, `findingInside`, `findingAverageIlo`, `findingAverageModel`, `findingNoIlo`, `findingNoModel`, `findingSubmajor`, `findingSubmajorBare`, `findingSubmajorWage`, `findingSubmajorNoWage`), `noteChartIlo`, `noteChartModel`, `noteChartWage` (D9), `noEstimate: "Ništa na ovoj mapi nije naša procena."`, `name: "Naziv"`, `employedColumn: "Zaposleni"`, `occupationColumn: "Zanimanje"`.
- [ ] **Step 4: Write `figures.js` and `finding.js`** exactly as D4–D6 specify; `finding.js` builds each sentence with a `say(key, values)` that replaces `{placeholders}` in `ui(key)` with the given HTML.
- [ ] **Step 5: Change `treemap.js`**: `STEPS = { ilo: [...], model: [...], wage: [...] }` with the table of D1; `colorFor` reads `STEPS[layer]`; `textColor(fill)` returns `#1c1a17` for steps 0–2 and `#f6f1e6` for steps 3–4 and `GREY`; `NEUTRAL = "#e7e1d3"`, `GREY = "#dcd6c8"`. Add to `tests/js/treemap.test.js`:

```js
test("Every step of every ramp carries its text at 4.5:1 or better", () => {
  const luminance = (hex) => {
    const channel = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * channel[0] + 0.7152 * channel[1] + 0.0722 * channel[2];
  };
  for (const steps of Object.values(STEPS)) {
    steps.forEach((fill, k) => {
      const text = textColor(fill);
      const [a, b] = [luminance(text), luminance(fill)].sort((x, y) => y - x);
      assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${fill} with ${text}`);
      assert.equal(k >= 3, text !== "#1c1a17");
    });
  }
});
```

and update the colour expectations of the existing test "Colour: light is low, dark is high" and of `panel.test.js` "The legend has five steps…" to the ramps of D1.
- [ ] **Step 6: Rewrite `legendHtml(view)`** as D6 says, add `chartNote(view, selection)` and `countsHtml(data)` (a ruled table with `Glavne grupe`, `Podgrupe`, `Zanimanja` and `data.meta.counts`), export `nameOf`, and make `panel(view, selection)` at the whole map return the table of D7's first row. Keep `panel`'s other branches as they are until Task 3.
- [ ] **Step 7: Rewrite the shell** in `app.js` (`runningHead`, `title`, `folio`, `notes`, the method section hidden) and `describe()` so a rectangle's label is D3; make `drawMap` read `container.clientHeight` and drop the fixed `mapSize` height.
- [ ] **Step 8: Rewrite `site/style.css`**: tokens (D1), base type (`html { font: 16px/1.55 var(--serif); color: var(--ink); background: var(--paper); }`), the parts of D2 with their rules lifted from the sketch, the finding, the search, the legend rows, the source marks and the note, the chart and the tooltip, the table, the notes, browser surfaces (D11), motion variables (`--t-fast: 120ms; --t: 240ms;` set to `0ms` under reduced motion) and the two breakpoints of D12. `site/index.html` preloads `fonts/pt-serif-regular-lat.woff2`, `fonts/pt-serif-bold-lat.woff2` and `fonts/pt-sans-narrow-regular-lat.woff2` and links `fonts.css` before `style.css`.
- [ ] **Step 9: Update `scripts/smoke.mjs`**: the checks "the header offers three layers…" now find the layer switch in `.legend-row[data-layer]`; add "the first viewport at 1440 × 900 holds the title, the finding, the search, the legend and the chart" (each `#app h1`, `.finding`, `#search`, `.legend`, `#map` inside the viewport), "the fonts come from the site and are used" (`document.fonts.check('16px "PT Serif"')` and no request to another host), "the note on a source opens and closes", "the page fits 390 px" (`scrollWidth <= 390`).
- [ ] **Step 10: Run everything**: `node --test "tests/js/**/*.test.js"`, the Python suite, the smoke script; all green.
- [ ] **Step 11: Look at it**: `node scripts/shots.mjs` and read `docs/images/map.png` against `.impeccable/mocks/decision/grounded-bilten.html`; fix what differs in arrangement, palette or density.
- [ ] **Step 12: Commit.** `git commit -am "Build the page as a bulletin: the finding, the chart, the legend that switches the layer"`

---

### Task 3: Every level — tables, the entry, search, the method section

**Files:**
- Modify: `site/js/panel.js`, `site/js/app.js`, `site/js/about.js`, `site/js/strings.js`, `site/style.css`, `tests/js/panel.test.js`, `tests/js/about.test.js`, `scripts/smoke.mjs`

**Interfaces:**
- Consumes: Task 2's modules.
- Produces: `panel(view, selection)` returns the table for `null`, `"4"` and `"43"`/`"4132"` (D7), or the entry for an occupation inside the left column (`card(view, occupation)` in the bulletin's markup, D8); `chartCaption(view, selection)`; the method section is inline (D9).

- [ ] **Step 1: Update the failing tests** in `tests/js/panel.test.js`: "The whole map lists the major groups…" and "A major group lists its sub-major groups only" and "A sub-major group lists its occupations sorted…" now assert the table (`<table class="sheet">`, one `<tr data-code>` per member, the source marks in `<th>`, "1.000", "55", "7", "2.000.000"); "The card…" asserts the markup of D8 (`>90<button …>ILO</button></span> od 100`); "On hover, and to a screen reader…" is unchanged in substance. Add:

```js
test("A caption numbers the chart and the table by the path, in the layer's words", () => {
  assert.equal(chartCaption(prepare(data, "ilo"), null), "Grafikon 1. Glavne grupe zanimanja po izloženosti veštačkoj inteligenciji, 2025.");
  assert.equal(chartCaption(prepare(data, "wage"), "2"), "Grafikon 1.2. Podgrupe glavne grupe 2 po prosečnoj godišnjoj zaradi, 2022.");
});

test("The entry of an occupation says its wage is not published, and marks a flagged one", () => {
  const html = card(prepare(data, "wage"), data.occupations[0]);
  assert.ok(html.includes("nije objavljeno"));
});
```

- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Build the tables** of D7 in `panel.js` (`tableHtml`, `chartCaption`), move the source constants from `about.js` to `figures.js`, add the strings (`tableGroups`, `tableSubmajors`, `tableOccupations`, the headings).
- [ ] **Step 4: Build the entry** (D8) and place it in the left column; wire the keyboard: `Esc` closes the source note first, then the method section, then the entry (`open(parent(code))`); the left arrow returns to the parent.
- [ ] **Step 5: Make the method section inline** (D9): `#open-method` toggles `hidden`, sets `aria-expanded`, scrolls into view; `about.test.js` keeps passing with `methodHtml` unchanged except the heading level.
- [ ] **Step 6: Search results** are ruled rows (`#results li`), each with the occupation's name, its code and its ILO score; nothing else changes in `search.js`.
- [ ] **Step 7: Motion** (D10): the tween of the lead figure and the chart transitions in `app.js`/`render.js`, guarded by the reduced-motion check.
- [ ] **Step 8: Styles** for the table, the entry, the results, the method section; states: hover, focus-visible, selected, empty (`ui("noResults")`, `ui("noOccupations")`), the flagged and the missing values.
- [ ] **Step 9: Update `scripts/smoke.mjs`** for every level: clicking a group gives "Grafikon 1.4" and a table of its sub-major groups; clicking a sub-major group outlines it and gives "Tabela 1.43" of occupations sorted by ILO score; an occupation's entry has both scores with their marks, the wage with its flag when due, the share button and the page link; the layers switch the ramp; the search finds "konobar" in both scripts; `/`, `Esc` and the left arrow do their work; the method section opens and closes; `#repo` still links the repository with the Serbian `aria-label`.
- [ ] **Step 10: Run everything; all green. Commit.** `git commit -am "Walk the bulletin: tables by level, the entry of an occupation, the method section"`

---

### Task 4: The static pages in the same world

**Files:**
- Modify: `pipeline/build.py` (`PAGE`), the pipeline's text for the page, `tests/test_build.py`, `site/z/*.html` (rebuilt), `site/style.css` (a `.entry-page` block)

- [ ] **Step 1: Update the failing test** `test_a_static_page` to assert the new page: `<link rel="stylesheet" href="../fonts.css">` before `<link rel="stylesheet" href="../style.css">`, `<h1>Name 1110</h1>`, both scores each followed by its source mark written as plain `<span class="src">ILO</span>` (no button on a page without scripts), the sentence "Ocena izloženosti nije predviđanje nestanka posla.", the list of sources with the three notes, and the link `../index.html#/1110`. Keep `test_a_wage_printed_in_parentheses_is_marked_on_the_page` meaning: `<i class="flag">manje pouzdano</i>` follows the wage.
- [ ] **Step 2: See it fail.**
- [ ] **Step 3: Rewrite `PAGE`**: the running head (`Statistički bilten · zanimanje {code}`, a link back to the map), the name as `h1` with the Cyrillic name under it (`lang="sr-Cyrl"`), the scores as the entry of D8, the sources as a list with the three notes, the same tokens from `../style.css`. No inline style block.
- [ ] **Step 4: Rebuild with the real cache**: copy `data/interim` and `data/raw` from the main checkout into the worktree (both are ignored), then `uv run python -m pipeline build && uv run python -m pipeline check`.
- [ ] **Step 5: Python suite green (84), `node --test`, smoke (with the static-page check updated), `scripts/smoke.mjs` loads `z/2512.html` and finds the stylesheet and the fonts among the page's own requests. Commit.** `git commit -am "Print the static pages in the bulletin's world"`

---

### Task 5: Responsive, motion and accessibility verified

**Files:**
- Modify: `site/style.css`, `scripts/shots.mjs`, `scripts/smoke.mjs`

- [ ] **Step 1: Add the checks** to `scripts/smoke.mjs`: at 1280, 1440 and 1600 px the first viewport holds the title, the finding, the search, the legend and the chart; at 390 and 360 px `document.documentElement.scrollWidth` equals the viewport; with `prefers-reduced-motion: reduce` emulated the page sets no transition longer than 0 ms (`getComputedStyle` of `.tile rect`, `.finding`, `.source-note`); the focus order by `Tab` reaches the script switch, the search, the legend rows and the chart's rectangles in the order of the page.
- [ ] **Step 2: See them fail or pass, and fix the stylesheet** until they pass (D12).
- [ ] **Step 3: Capture** into `.impeccable/review/`: `desktop.png` (1440, full page), `mobile.png` (390), `w1280.png`, `w1600.png`, `w360.png`, and one picture per state at 1440 (group, sub-major group, entry, search open, method open, Cyrillic, the wage layer, the model layer) named by state. Open every file once and confirm it shows what its name says.
- [ ] **Step 4: Update `scripts/shots.mjs`** so `docs/images/` shows the new page (six pictures), and the README's picture with it.
- [ ] **Step 5: All green. Commit.** `git commit -am "Hold the first viewport from 1280 to 1600 and fit a 360 px phone"`

---

### Task 6: What the repository says

**Files:**
- Modify: `README.md`, `docs/LAUNCH.md`, `PRODUCT.md`

- [ ] **Step 1: README** — the opening sentence stays; "Šta mapa pokazuje" describes the bulletin (the finding, the chart with figure numbers, the tables, the entry, the legend that switches the layer, the note on each source); "Sadržaj" lists `site/fonts/`; the English paragraph says the same in English; the picture is the new one.
- [ ] **Step 2: `docs/LAUNCH.md`** — fonts are part of the site and travel with it; nothing to install.
- [ ] **Step 3: `PRODUCT.md`** — under Capabilities and Constraints replace the paragraph on the redesign with the commitment: "Visual world since 2026-12-18: Bilten, a statistical bulletin that became a living page (direction contract in `.impeccable/surfaces/site-index-html.md`). The visible title of the map is 'Veštačka inteligencija i zanimanja u Srbiji'; the name used by `<title>` and by shared links stays 'AI i zanimanja u Srbiji'." Add to Brand Commitments: "Tone of the page: the calm of a printed bulletin; one accent (oxblood); every figure with its source beside it."
- [ ] **Step 4: Link check and tests green. Commit.** `git commit -am "Describe the bulletin in the README, the launch notes and the product record"`

---

## After the tasks

1. Final whole-branch review (`superpowers:requesting-code-review`) on `main..redesign/bilten`.
2. `impeccable detect --json site/index.html site/style.css` from the worktree; fix what is mechanical.
3. The finish reviewer (shipped agent `impeccable-finish-reviewer`, spawned fresh) with the captures of Task 5; act on its disposition.
4. The documenter (shipped agent `impeccable-documenter`) writes `DESIGN.md` and `.impeccable/design.json`.
5. Merge `--no-ff` into `main`, push, verify the live site, update memory, report in Serbian.
