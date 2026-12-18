# serbiajobs: AI and occupations in Serbia

**Status:** design approved in dialogue on 2026-12-18 and amended the same day on one point (D1, section 2). Awaiting the user's review of this written spec.
**Repository:** `~/Documents/github/serbiajobs`, GitHub `acailic/serbiajobs`, private until the user says "objavi".
**Inspiration:** [karpathy/jobs](https://github.com/karpathy/jobs) by Andrej Karpathy: 342 US occupations, scored by a language model, drawn as a treemap. That repository carries no licence, so nothing is taken from it, neither code nor prompt text. The rubric in section 6.5 is written from scratch.

## 1. Purpose

A static website, in Serbian, that answers two questions about a job in Serbia: how exposed is it to AI, and how many people do it. It is drawn as a nested treemap.

| Level | What is drawn | Size of a tile |
|---|---|---|
| 1 | the 10 major groups of ISCO-08 | employed persons in Serbia in 2025 (RZS Labour Force Survey) |
| 2 | the 43 sub-major groups of ISCO-08 | employed persons in Serbia in 2025 (the same survey) |
| 3 | 427 occupations with Serbian names | equal tiles, no headcount |

Each occupation carries an exposure score taken from the ILO and a score from 0 to 10 with a rationale of two or three sentences in Serbian, written by a language model from the occupation's official task list. Each occupation has its own address, so that a shared link shows a title and the two scores.

The repository exists so that this can be browsed, shared and later grown. It is a tool for exploring, not a scientific publication, and it does not predict job loss. The first release is sized for one weekend.

## 2. Binding decisions

| # | Decision | Made by | Date |
|---|---|---|---|
| D1 | Nested map: 10 major groups, then 43 sub-major groups, then 427 occupations as equal tiles. Headcounts stop at the sub-major group; **no occupation gets a headcount.** | User ("Ugnježđeno", then "A. Jedna stepenica") | 2026-12-18 |
| D2 | Two score layers. The ILO score colours the default layer; a second layer shows the model's score from 0 to 10 with its Serbian rationale. | User ("ILO + LLM sloj") | 2026-12-18 |
| D3 | The UI is in **Serbian, Latin and Cyrillic script**. Latin is authored, Cyrillic is generated. There is no English UI. | carried over from serbiaciv; part of the approved design | 2026-12-18 |
| D4 | Wages are shown **only at the level of the 10 major groups**, from the RZS bulletin on the 2022 earnings structure survey. | User ("Odobravam sve") | 2026-12-18 |
| D5 | New repository `serbiajobs`. It stays private until the user says "objavi", then becomes public with GitHub Pages. `serbiaciv` is not modified. | approved design, section 9 | 2026-12-18 |
| D6 | Nothing is copied from karpathy/jobs, which has no licence. | verified fact; approved | 2026-12-18 |

**Amendment to D1, 2026-12-18, after approval.** The approved design estimated the size of the 43 sub-major groups from EU-27 shares. While this spec was being prepared, Eurostat turned out to publish Serbia's Labour Force Survey at the two-digit level, and its major-group totals equal the RZS database to the decimal (section 3). The sizes of the sub-major groups are therefore **measured**, and the estimator is dropped. The question was put to the user and was not answered. The change rests on my judgment and is the first thing for the user to confirm or revert in this review. Everything else in D1 stands.

## 3. Verified facts

All checked on 2026-12-18.

**karpathy/jobs.** 342 occupation pages. A pipeline of scrape, parse, tabulate, score (a language model through OpenRouter), site data, static treemap. The GitHub API reports `license: null`. HEAD is `d7ecbd7aef16`.

**RZS dissemination database** (data.stat.gov.rs). Dataset `240003020206`, "Zaposleni prema zanimanju, polu i regionu", is annual and holds 2021 to 2025. Its occupation dimension has only the ten major groups, ids `1` to `9` and `0`. The same limit holds for `240003020214`, for census 2022 (`3104020803`) and for census 2011 (`3102010006`). No dataset of the database goes below that level. An export is a POST to `Home/DisplayResult` and must select the indicator, as in `indicators=240003020206IND01`. A record carries `nZanimanje`, `God+Mes`, `IDTer`, `Vrednost`, `IDStatusPodatka` (`A` means final) and `IDJedinicaMere` (`THS`, thousands). RZS answers 403 to curl's default user agent and asks for at most one request a second.

**Eurostat `lfsa_egai2d`**, "Employed persons by detailed occupation (ISCO-08 two digit level)". With `geo=RS`, `sex=T` and `age=Y_GE15`, for 2024 and 2025, every sub-major group has a value except `OC63` and `OC95`. `OC01`, `OC02` and `OC95` carry the status `u`, low reliability. The unit is thousands of persons. The ten major-group values for 2025 are 114.5, 539.5, 350.4, 228.8, 434.1, 300.0, 328.7, 347.6, 205.6 and 20.3, and they equal the RZS database exactly; so do those for 2024. With `age=Y15-74` the values differ, a total of 2,848.0 against 2,869.5, so the RZS figures are those for age 15 and over.

**ILO exposure scores.** Repository `pgmyrek/2025_GenAI_scores_ISCO08`, HEAD `ce5fc25c2a0db2757c5bfa797c4cfc8b408431ea`, licence CC-BY-4.0. The file `Final_Scores_ISCO08_Gmyrek_et_al_2025.xlsx` has 3,265 task rows for 427 ISCO-08 unit groups. Its columns include `ISCO_08`, `Title`, `Task_ISCO`, `score_2025`, `mean_score_2025`, `SD_2025` and `potential25`. Scores run from 0 to 1 and measure technical potential, not expected job loss.

**RZS Klasifikacija zanimanja**, `publikacije.stat.gov.rs/G2011/Pdf/G201121007.pdf`, 2011, 208 pages, Cyrillic. In the systematic list every four-digit unit group has a title line, followed by synonym lines under the same code. For 2112 the title is "Метеоролози" and the synonyms start with "Агрометеоролог" and "Климатолог". Groups at one, two and three digits have title lines of their own. The text comes out with `pdftotext -layout`.

**RZS Bilten "Istraživanje o strukturi zarada, 2022"**, `publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf`, 76 pages, Cyrillic. Table 2.1.4 gives, for the nine major groups and both sexes together, the mean annual earnings in RSD: from 2,269,852 for managers down to 879,025 for elementary occupations, 1,366,633 in total. It also gives the median annual earnings and further columns. A value in parentheses is less reliable and `/` means not available. The survey covers businesses with ten or more employees in NACE B to S and was not conducted in Kosovo and Metohija.

**Not used.** Eurostat's 2022 earnings survey tables for Serbia, `earn_ses22_*`, exist with occupation at the one-digit level but returned no values for the filters tried. The OECD publishes no per-occupation file that I could find. A German version of karpathy/jobs, mentioned in the user's notes, was not found in two searches.

## 4. The honesty rule

Every number on the site carries exactly one of three labels, shown in its tooltip and explained in the method panel.

| Label | Meaning | Where it appears |
|---|---|---|
| **RZS** | an official statistic of the Statistical Office of the Republic of Serbia | employment at levels 1 and 2, wages at level 1 |
| **ILO** | the ILO's score, taken over unchanged | level 3 |
| **model** | our language model's score and text | level 3 |

Three rules follow.

1. Colour is inherited only when the number is really that of the tile. In the wage layer the sub-major groups are grey.
2. A value the source does not publish is shown as "nije objavljeno", never as zero.
3. A value the source flags as less reliable is shown with the marker "manje pouzdano".

No number on the site is an estimate of ours.

## 5. Data model

`site/data.json` has four parts.

```
meta: {
  lfs:  {dataset: "lfsa_egai2d", geo: "RS", sex: "T", age: "Y_GE15", year, retrieved},
  ilo:  {repository, commit, paper},
  wages:{source, table, year},
  llm:  {model, scored},
  counts:{occupations, submajors, groups}
}
groups:      [{code, name, employed, reliability, wage_annual_mean, wage_annual_median, wage_reliability}]
submajors:   [{code, name, group, employed, reliability}]
occupations: [{code, name, name_source, synonyms, title_en, submajor, group,
               ilo: {score, sd, category, tasks} or null,
               llm: {score, rationale} or null}]
```

Every text that is shown has the form `{lat, cyr}`; `synonyms` too, as a list in each script.

Rules:

- `code` is a string of one digit for a group, two for a sub-major group and four for an occupation. An occupation's `group` and `submajor` are prefixes of its `code`.
- `employed` is a number of persons: the source's thousands are multiplied by 1,000. The site shows it rounded to the nearest hundred.
- `reliability` is `ok`, or `low` when Eurostat's status is `u`. `employed` is `null` when the source publishes no value.
- `name` comes from the RZS classification when the code has a title line there; then `name_source` is `"rzs"`. Otherwise the English ISCO title stands in both scripts, `name_source` is `"isco-en"`, and the occupation is listed in the build report. The names of groups and sub-major groups come from the classification in the same way.
- `category` is the ILO's `potential25`, one of six values. The site maps each value to a fixed sentence in Serbian.
- `wage_reliability` is `ok`, `low` when the bulletin prints the value in parentheses, or `none` when there is no value.
- The label of a number follows from its field: `employed` and `wage_*` are **RZS**, `ilo.*` is **ILO**, `llm.*` is **model**.

## 6. Pipeline

Python 3.11 or later with uv. Dependencies are `openpyxl` and `pdftotext` from poppler-utils; everything else is the standard library. The command is `uv run python -m pipeline <stage>` with the stages below, and `all` for 6.1 to 6.4, 6.6 and 6.7.

Downloads are cached under `data/raw/<source>/` with a manifest that records url, sha256, size and time. `--offline` uses only the cache. Requests to the RZS dissemination database are at least 1.1 seconds apart; the two PDFs are ordinary downloads.

**6.1 `fetch`** downloads the ILO spreadsheet at the pinned commit, the classification PDF, the bulletin PDF and the Eurostat table, and exports the RZS table.

**6.2 `occupations`** writes `data/interim/occupations.json`. From the ILO spreadsheet it takes one record per occupation: code, English title, mean score, standard deviation, category, number of tasks and the English task texts. From the classification PDF it takes the names. Between the heading of the systematic list and the heading "Структура класификације занимања", a line that starts with a code of one to four digits, then spaces, then a name, is an entry. The first line of a code's block is its title. The later lines of a four-digit block are its synonyms. Cyrillic is converted to Latin with the transliteration tables of serbiaciv's `srtext.py`. The task texts are kept for scoring and are not published.

**6.3 `lfs`** writes `data/interim/lfs.json`. It reads the Eurostat table with `geo=RS`, `sex=T` and `age=Y_GE15` for its latest year, converts thousands to persons and keeps the status flags. It reads the RZS export for the same year, for the cross-check in 9.

**6.4 `wages`** writes `data/interim/wages.json` from the block "Укупно" of table 2.1.4 in the bulletin text. The nine rows are mapped to codes 1 to 9 by their fixed Cyrillic names. A row is split on whitespace. Its first token is the mean annual earnings and its fifth token is the median. `/` counts as a token and reads as `null`. A token in parentheses is kept with `wage_reliability: "low"`. The row "Свега" must read 1366633. Group 0 gets `null`.

**6.5 `score`** is the only stage that needs a key. Its settings come from a git-ignored `.env`, documented by `.env.example`: the address of any OpenAI-compatible chat endpoint, its key and the model's name. The first run is a smoke test on five occupations. A full run scores all 427 occupations, at most four requests at a time, at temperature 0.2, and saves after every answer to `data/interim/llm_scores.json`, so that an interrupted run resumes. An occupation gets up to three attempts, 2 and 4 seconds apart; then its `llm` is `null`.

The system prompt is in Serbian and states four things: judge only from the task list; give no numbers and make no claims about Serbia; write two or three plain sentences in Serbian Latin; answer with JSON only, `{"ocena": <whole number from 0 to 10>, "obrazlozenje": "<text>"}`. It calibrates the score with six anchors:

| Score | The work is… |
|---|---|
| 0–1 | almost entirely physical, in surroundings that cannot be predicted |
| 2–3 | mostly physical or face to face; AI helps with side tasks |
| 4–5 | a mix; AI helps with the part that handles information |
| 6–7 | mostly knowledge work that still needs human judgement, relationships or presence |
| 8–9 | almost entirely work at a computer |
| 10 | routine handling of information with no physical part |

The user message holds the Serbian name, the English title, the code and the numbered English task list.

**6.6 `build`** merges the interim files into `site/data.json`, writes one static page per occupation to `site/z/<code>.html`, and writes `docs/build-report.md`. The report lists the counts, the occupations without a Serbian name, those without a model score, the values flagged less reliable or not published, and the 30 highest and 30 lowest model scores with their rationales.

**6.7 `check`** verifies the invariants of section 9. It prints `PASS` or `FAIL` for every one of them and exits with 1 if any has failed, so that one run shows everything that is wrong. `check --data-only` leaves out invariant 3 and is the check for the run before any score exists.

## 7. Site

Static files under `site/`: `index.html`, `style.css`, `js/`, the vendored `vendor/d3.v7.min.js`, `data.json` and `z/`. There is no front-end build step, and at runtime the site requests nothing from any other server.

- **Header.** The title "AI i zanimanja u Srbiji", the layer switch with "Izloženost po ILO-u", "Ocena modela" and "Zarada", the script switch with "Latinica" and "Ћирилица", and the search box.
- **Treemap.** A tile of level 1 is a major group. The tiles of level 2 are its sub-major groups. A tile shows its name and its number with its label. A tile too small for its label shows the label on hover only. In the two exposure layers a light colour is low and dark red is high. The wage layer uses shades of green. A sub-major group without a published value is drawn as a narrow strip labelled "nije objavljeno".
- **Colour of a tile.** The unweighted mean of the scores of the occupations inside it: ILO scores in the ILO layer, model scores in the model layer. A tile without a scored occupation is grey. In the wage layer only the ten major groups are coloured.
- **Panel.** Clicking a sub-major group lists its occupations as equal tiles sorted by ILO score, highest first, each with both scores. Clicking an occupation opens its card: name, synonyms, code, ILO score with its category sentence, model score with its rationale, the mean annual wage of its major group with the **RZS** label and the coverage note of the earnings survey, and a button "Podeli" that copies the address of the occupation's static page, because that address gives a preview when shared. A sub-major group with no occupation shows the sentence that ISCO-08 divides it no further.
- **Search.** It matches a name or a synonym in either script. The query is transliterated to Latin, put in lower case and stripped of diacritics, then matched as a substring. Names are stripped in the same way before matching. The search key replaces č with c, ć with c, dž with dz, đ with dj, š with s and ž with z, digraphs first. Hits on a name come before hits on a synonym. It shows at most twelve results, works with the arrow keys and Enter, and `/` moves the focus to the box.
- **Keys.** Esc closes the card. The left arrow returns to the parent.
- **Addresses.** `index.html#/2512` opens an occupation, `#/25` a sub-major group and `#/2` a major group. An unknown address shows the plain map.
- **Static pages.** `site/z/<code>.html` carries the title "‹name› — AI i zanimanja u Srbiji" and a description with the two scores, so that a link pasted into Viber, WhatsApp or Telegram shows a preview. The page shows the same card and links to the map.
- **Script.** `?script=cyr` or `?script=lat` in the address wins. Otherwise the last choice is kept in `localStorage`. The default is Latin.
- **Method panel.** "Odakle brojevi" explains the three labels, the coverage of the two surveys, the role of the model, and what an exposure score does not mean.
- **Footer.** The sources with links and the attributions of section 8.
- **Screens.** The site works from 360 pixels wide upwards. On a narrow screen the panel sits under the map.

## 8. Licensing and attribution

- **Our code:** MIT in `LICENSE`, Copyright (c) 2026 Aleksandar Ilic.
- **serbiaciv:** `NOTICE.md` states that `pipeline/core/fetch.py`, `rzs.py` and `srtext.py` are adapted from serbiaciv, MIT, Copyright (c) 2026 Andrej Karpathy, under the licence of the upstream usaciv.
- **ILO data:** CC-BY-4.0. The method panel and the README cite "Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K., Troszyński, M. 2025. Generative AI and Jobs: A Refined Global Index of Occupational Exposure. ILO Working Paper 140. Geneva: International Labour Office. © ILO. https://doi.org/10.54394/HETP0387". They state that the scores were taken over unchanged and that the six category sentences are our translation. The licence text in the ILO file's repository asks for two disclaimers, one for translations and one for adaptations; the method panel and `NOTICE.md` carry both, each in the English original and in a Serbian translation that is ours. No ILO emblem or logo is used. The ILO is named only as the source of the scores, and nothing on the site presents the site as an ILO product.
- **RZS:** every RZS figure is accompanied by "Izvor: Republički zavod za statistiku" and a link, as the office requires.
- **Eurostat:** the dataset code, the extraction date and "© Eurostat".
- **karpathy/jobs:** named as the inspiration in the README.
- **d3:** ISC, vendored with its licence header.

## 9. Tests and invariants

Python tests use `unittest` and run with `uv run python -m unittest discover -s tests`. JavaScript tests run with `node --test "tests/js/**/*.test.js"`. Node 22 runs no tests for a bare directory, so the pattern is always given. Fixtures live under `tests/fixtures/`: three pages of the classification as `pdftotext` output, the text of table 2.1.4, a twelve-row spreadsheet, a trimmed RZS result page with its export, and a sample of the Eurostat table.

**Python tests**

- Classification parser: the title and the synonyms of a block that runs over a page break; titles at one, two and three digits; nothing read outside the systematic list.
- Wage parser: all nine rows, a parenthesised median, a `/`; the total row is 1366633.
- ILO reader: one record per occupation with its number of tasks; a score outside the interval from 0 to 1 is rejected.
- LFS reader: thousands become persons; the status `u` gives `low`; a missing value gives `null`; every major group equals the RZS export within 50 persons.
- RZS page parser and export request on the fixtures, adapted from serbiaciv.
- Scoring client against a fake endpoint: plain JSON, JSON in code fences, invalid JSON three times gives `null`; a saved file resumes.
- Transliteration round trip.

**`check` fails when any of these is false**

1. There are exactly 427 occupations, 43 sub-major groups and 10 groups. Codes are unique and have the right length. An occupation's group and sub-major group are prefixes of its code.
2. At most 8 occupations, just under 2%, have no Serbian name.
3. At most 21 occupations, 5%, have no model score. Every model score is a whole number from 0 to 10 with a rationale that is not empty.
4. Every ILO score lies between 0 and 1 or is `null`.
5. For every major group with a published value, the sum of its published sub-major values differs from it by at most 500 persons.
6. Every major-group value equals the RZS export within 50 persons.
7. Nine major groups have a mean annual wage or are listed as not available. No wage is negative.
8. Every number in `site/data.json` sits in a field that section 5 gives a label.

**JavaScript tests**

Search in both scripts, with synonyms and without diacritics. Address parsing. The colour domain of each layer. A tile never renders a number from a field without a label.

**Browser check**

Before publishing, one screenshot of the map and one of a static page are taken in headless Chromium and kept under `docs/images/`. This is done by hand and is not a test.

## 10. Repository layout

```
pipeline/   __main__.py, config.py, build.py, check.py
            core/     fetch.py, rzs.py, srtext.py        adapted from serbiaciv
            sources/  ilo.py, classification.py, lfs.py, wages.py, llm.py
site/       index.html, style.css, js/, vendor/
            data.json and z/ are generated and committed
data/raw/ and data/interim/   generated, not committed
tests/      Python tests and fixtures; tests/js/ for the JavaScript tests
scripts/    smoke.mjs and shots.mjs: the site in headless Chromium
docs/       superpowers/specs/, METHOD.md, build-report.md (generated), images/, LAUNCH.md
```

GitHub Pages serves `site/` once the repository is public. It serves a folder of a branch only when that folder is the root or `docs/`, so publishing goes through a small workflow that uploads `site/`; `docs/LAUNCH.md` holds the workflow file and the steps. The workflow file is added on the day of publishing, so that pushes to the private repository do not start a job that cannot succeed.

## 11. Milestones

| | Scope | Done when |
|---|---|---|
| M1 Data spine | 6.1 to 6.4, 6.6 and 6.7 with model scores still empty | `all` and then `check --data-only` pass on the real sources |
| M2 Scores | 6.5 | 427 answers are saved and `check` passes with them |
| M3 Site | section 7 | every item of section 7 works in a desktop browser and at 360 pixels |
| M4 Ship | README in Serbian with a short English summary, `METHOD.md`, `NOTICE.md`, screenshots, `LAUNCH.md` | the user can say "objavi" |

## 12. Out of scope for the first release

Headcounts per occupation. Wages below the ten major groups. Regions. An English UI. A translation of the ILO task texts. Projections or growth. Change from 2018 to 2022. Continuous integration.

## 13. Risks and handling

| Risk | Handling |
|---|---|
| A code has no title line in the classification | The English title stands in both scripts and the occupation is listed in the build report. `check` fails above 8. |
| The model returns invalid JSON or refuses | Three attempts, then "nema ocene". `check` fails above 21. |
| The model states numbers or claims about Serbia | The prompt forbids it. The build report lists the 30 highest and 30 lowest scores for the user to read before publishing. |
| Eurostat revises the table or its flags | The raw table is cached and hashed. `meta` records the retrieval date. |
| RZS changes the shape of its export | Fixture-backed parser tests. The cross-checks in 9.5 and 9.6 fail loudly. |
| The Labour Force Survey leaves out Kosovo and Metohija | Confirmed from the survey's metadata in M1 and written into the method panel. |
| A reader takes a score for a forecast of job loss | The method panel and every static page say what a score does not mean. |
| The site is read as an ILO product | The naming rule of section 8. |

## 14. Checks to run first in the plan

Each is time-boxed and has a defined outcome. None of them changes this spec.

1. **LFS coverage, 30 minutes.** Read the survey's reference metadata for the sentence on Kosovo and Metohija and copy it into the method panel. Confirm that `OC63` and `OC95` are still unpublished on the day of the build.
2. **Classification coverage, 60 minutes.** Count how many of the 427 codes have a title line and read twenty names at random. If more than 8 are missing, report to the user before building, because the fallback is not enough.
3. **Model smoke test, 30 minutes.** Send five occupations through the configured endpoint and write the model's name that works into `.env.example`. If the endpoint refuses, the user picks another one by changing two variables. The code does not change.

## 15. Notes from planning, 2026-12-18

Written while the three plans were prepared and everything in them was run on the real sources. None of it changes a binding decision; each point records a choice the design had left open.

1. **Amendment to D1, for the user to confirm.** The size of the 43 sub-major groups is measured, not estimated: Eurostat publishes Serbia at the two-digit level from the same survey, and its totals equal the RZS database. The estimator that D1 allowed is not built.
2. **The ILO category sentences** (the six values of `potential25`, said in Serbian) are written by the `build` stage into `occupations[].ilo.category_sr` in both scripts, so that neither the site nor the static pages keep a table of their own.
3. **The wage layer at level 2.** Only the ten major groups are coloured, as section 7 says. A sub-major group in that layer is drawn without colour and shows its number of employed with the RZS label, so that the tile still says something true.
4. **A tile without a score says why.** "bez ocene ILO-a" or "model nije dao ocenu"; "nije objavljeno" is kept for values that a source did not publish.
5. **The search lists the synonym that matched**, after the name, so that a hit on "programer" makes sense when the name is "Stručnjaci za razvoj softvera". A hit on a name still comes before a hit on a synonym.
6. **The script button changes the address too**, so that it works also when the address carries `?script=cyr` or `?script=lat`.
7. **`scripts/smoke.mjs`** runs the 24 checks of section 7 in headless Chromium, at 1,366 and at 360 pixels, and `scripts/shots.mjs` takes the six pictures of `docs/images/`. Both need Playwright, which is installed on the machine and is not a dependency of the project. They are run by hand, not in continuous integration.
8. **`tests/js/script.test.js`** compares the page's transliteration with every Serbian name in `site/data.json` when that file exists.
9. **`package.json` at the root** says only that the JavaScript files are ES modules — no scripts, no dependencies — because Node 22 otherwise prints a warning for every file it has to guess about. There is still no build step.
