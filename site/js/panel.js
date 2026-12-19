// The panel beside the map: the sheet of the level, the legend, the caption and the entry, as HTML strings.
import { decimal, employed, iloScore, missing, wage } from "./format.js";
import { escapeHtml, figure, figureNumber, mark, SOURCE_OF } from "./figures.js";
import { currentScript } from "./script.js";
import { fill, t, ui } from "./strings.js";
import { colorFor, LAYERS, NEUTRAL, numberLabel, occupationValue, scaleMax, STEPS, tileValue, valueCaption, valueText } from "./treemap.js";

export { escapeHtml };

// The three labels of the honesty rule. ILO is a protected name and stays Latin in both scripts.
const RZS = () => t("RZS");
const MODEL = () => t("model");

const isSubmajor = (member) => Boolean(member.group);
// A wage the bulletin prints in parentheses is less reliable: the marker follows it wherever the wage is shown.
const wageIsLow = (view, member) => view.layer === "wage" && member.wage_reliability === "low";
const script = () => (currentScript() === "cyr" ? "cyr" : "lat");
// The name in the script of the page, as it is stored in site/data.json.
export const textOf = (bilingual) => bilingual[script()];
export const nameOf = (bilingual) => escapeHtml(textOf(bilingual));

const LAYER_KEY = { ilo: "layerIlo", model: "layerModel", wage: "layerWage" };
// The word that names a figure in the stacked rows of a phone (carried item C): the word of its
// column. It is left off when the cell's own sentence already names its source ("model nije dao
// ocenu", "bez ocene ILO-a"), so no figure carries two words for one source.
const word = (label, printed) => (printed.toLowerCase().includes(label.toLowerCase()) ? "" : ` data-label="${label}"`);
// One cell of a sheet: its printed value, its flag, and the word of its column for a phone. A value
// the source did not publish prints its sentence, set quieter than a figure (F6): the neighbouring
// columns of the compact table must not read as one sentence.
const cell = (value, absent, format, label, flag = "") => {
  const present = !missing(value);
  const printed = present ? format(value) : "";
  const shown = present ? printed : `<i class="absent">${absent}</i>`;
  return `<td role="cell" class="n"${word(label, present ? printed : absent)}>${shown}${flag}</td>`;
};
const ILO = () => "ILO";  // the protected name stays Latin in both scripts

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

// The marker that follows a flagged value in a table: no middle dot, the cell already separates them.
const cellFlag = (low) => (low ? `<i class="flag">${ui("lessReliable")}</i>` : "");
// A row of a sheet: the whole row carries the code, and the row of the open level is marked. Every
// code the data carries goes through escapeHtml (I2), as on the static pages.
const trOpen = (member, selection) =>
  `<tr role="row" data-code="${escapeHtml(member.code)}"${member.code === selection ? " class=\"is-selected\"" : ""}>`;
const nameButton = (member) => `<button type="button" class="name" data-code="${escapeHtml(member.code)}">${nameOf(member.name)}</button>`;
// The values of both score layers, whatever the layer of the page: the sheets always show them.
const scoreViews = (view) => {
  const byLayer = (layer) => (layer === view.layer ? view : prepare(view.data, layer));
  return { ilo: byLayer("ilo"), model: byLayer("model") };
};

// The sheet under the chart at the whole map: one row per major group, the marks in the column headings.
function sheet(view) {
  const views = scoreViews(view);
  const head = `<thead><tr><th scope="col" role="columnheader">${ui("code")}</th><th scope="col">${ui("name")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("employedColumn")} ${mark("rzs")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("layerIlo")} ${mark("ilo")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("layerModel")} ${mark("model")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("layerWage")} ${mark("rzs")}</th></tr></thead>`;
  const rows = view.data.groups.map((member) => {
    const ilo = views.ilo.value(member);
    const model = views.model.value(member);
    return trOpen(member, null) +
      `<td role="cell" class="n">${escapeHtml(member.code)}</td>` +
      `<td role="cell">${nameButton(member)}</td>` +
      cell(member.employed, ui("notPublished"), employed, `${ui("employedColumn")} ${RZS()}`, cellFlag(member.reliability === "low")) +
      cell(ilo, ui("noScore"), (value) => String(Math.round(value)), ILO()) +
      cell(model, ui("noModelScore"), decimal, MODEL()) +
      cell(member.wage_annual_mean, ui("notPublished"), wage, `${ui("layerWage")} ${RZS()}`, cellFlag(member.wage_reliability === "low")) +
      `</tr>`;
  }).join("");
  return sheetHtml(null, ui("tableGroups"), head, rows);
}

// The sheet of a major group: its sub-major groups, the same without the wage.
function groupSheet(view, group, selection) {
  const views = scoreViews(view);
  const head = `<thead><tr><th scope="col" role="columnheader">${ui("code")}</th><th scope="col">${ui("name")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("employedColumn")} ${mark("rzs")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("layerIlo")} ${mark("ilo")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("layerModel")} ${mark("model")}</th></tr></thead>`;
  const rows = view.submajorsOf(group.code).map((member) => {
    const ilo = views.ilo.value(member);
    const model = views.model.value(member);
    return trOpen(member, selection) +
      `<td role="cell" class="n">${escapeHtml(member.code)}</td>` +
      `<td role="cell">${nameButton(member)}</td>` +
      cell(member.employed, ui("notPublished"), employed, `${ui("employedColumn")} ${RZS()}`, cellFlag(member.reliability === "low")) +
      cell(ilo, ui("noScore"), (value) => String(Math.round(value)), ILO()) +
      cell(model, ui("noModelScore"), decimal, MODEL()) +
      `</tr>`;
  }).join("");
  return sheetHtml(group.code, fill("tableSubmajors", { group: escapeHtml(group.code) }), head, rows);
}

// The sheet of a sub-major group: its occupations, sorted by the ILO score from the highest.
function submajorSheet(view, submajor, selection) {
  const head = `<thead><tr><th scope="col" role="columnheader">${ui("code")}</th><th scope="col">${ui("occupationColumn")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("layerIlo")} ${mark("ilo")}</th>` +
    `<th scope="col" role="columnheader" class="n">${ui("layerModel")} ${mark("model")}</th></tr></thead>`;
  const rows = view.occupationsOf(submajor.code).map((occupation) => {
    const ilo = String(iloScore(occupation.ilo.score));
    const model = occupation.llm ? String(occupation.llm.score) : `<i class="absent">${ui("noModelScore")}</i>`;
    return trOpen(occupation, selection) +
      `<td class="n">${escapeHtml(occupation.code)}</td>` +
      `<td>${nameButton(occupation)}</td>` +
      `<td role="cell" class="n"${word(ILO(), ilo)}>${ilo}</td>` +
      `<td role="cell" class="n"${word(MODEL(), occupation.llm ? model : ui("noModelScore"))}>${model}</td></tr>`;
  }).join("");
  return sheetHtml(submajor.code, fill("tableOccupations", { code: escapeHtml(submajor.code) }), head, rows);
}

// The roles are written out, because the ruled rows of a phone set display: block on the table's
// boxes and the explicit roles keep the table real for assistive technology (fix round B6).
const sheetHtml = (code, caption, head, rows) =>
  `<table class="sheet" role="table"><caption>${figureNumber(ui("table"), code)}. ${caption}</caption>` +
  `<thead role="rowgroup">${head}</thead><tbody role="rowgroup">${rows}</tbody></table>`;

// The counts of the classification, ruled, as the sketch shows them in the left column.
export function countsHtml(data) {
  const counts = data.meta.counts;
  const row = (label, value) => `<tr><td>${label}</td><td class="n">${value}</td></tr>`;
  return `<table class="counts"><tbody>${row(ui("countsGroups"), counts.groups)}${row(ui("countsSubmajors"), counts.submajors)}${row(ui("countsOccupations"), counts.occupations)}</tbody></table>`;
}

// The legend and the layer switch in one: three rows, each with the five steps of its ramp, its name,
// its source mark and the ends of the scale. Under them one sentence names the colourless rectangle.
// A button cannot carry another, so a row is a div with two siblings: the button that switches the
// layer and the button that opens the note about the source. The ends of the scale are a plain span
// of the row between them, so a phone can set them on the mark's line (defect 3).
export function legendHtml(view) {
  const rows = LAYERS.map((layer) => {
    const active = layer === view.layer;
    const max = scaleMax(layer, view.data.groups);
    const top = layer === "wage" ? wage(max) : String(max);
    return `<div class="legend-row${active ? " is-active" : ""}">` +
      `<button type="button" class="legend-layer" data-layer="${layer}" aria-pressed="${active}">` +
      `<span class="ramp" aria-hidden="true">${STEPS[layer].map((step) => `<i style="background:${step}"></i>`).join("")}</span>` +
      `<span class="legend-name">${ui(LAYER_KEY[layer])}</span></button>` +
      `<span class="ends">0 – ${top}</span>` +
      `${mark(SOURCE_OF[layer])}</div>`;
  }).join("");
  const grey = view.layer === "wage" ? ui("submajorNoWage") : view.layer === "model" ? ui("noModelScore") : ui("noScore");
  return `<div class="legend">${rows}<p class="legend-note">${fill("legendNote", { grey })}</p></div>`;
}

// The note under the chart: what the surface and the colour of a rectangle say, with their sources.
export function chartNote(view, selection) {
  const key = view.layer === "wage" ? "noteChartWage" : view.layer === "model" ? "noteChartModel" : "noteChartIlo";
  return `<b>${ui("chartNoteLabel")}.</b> ${fill(key, { rzs: mark("rzs"), ilo: mark("ilo"), model: mark("model") })}`;
}

// The caption of the chart: its number is the path to it (D4), its words the level, the layer and the year.
export function chartCaption(view, selection) {
  const level = selection ? fill("chartSubmajors", { group: escapeHtml(selection[0]) }) : ui("chartGroups");
  const byLayer = view.layer === "wage" ? ui("byWage") : view.layer === "model" ? ui("byModel") : ui("byIlo");
  const year = view.layer === "wage" ? view.data.meta.wages.year : view.data.meta.lfs.year;
  return `${figureNumber(ui("chart"), selection)}. ${level} ${byLayer}, ${year}.`;
}

// The level the chart shows for a path (missing check 5): behind an occupation it is the chart of
// its sub-major group, everywhere else the chart of the path itself.
export const chartSelection = (code) => (code && code.length === 4 ? code.slice(0, 2) : code);

// The entry of an occupation (D8): it takes the left column, where the other levels have their finding.
// Its path carries its own label (M1): the page of an occupation holds two navs, this one and the
// chart's, and they must not share a name.
export function card(view, occupation) {
  const group = view.group(occupation.group);
  const submajor = view.submajor(occupation.submajor);
  const synonyms = occupation.synonyms[script()];
  const ilo = iloScore(occupation.ilo.score);
  const model = occupation.llm;
  const fact = (label, body) => `<div><dt>${label}</dt><dd>${body}</dd></div>`;
  const flag = (low) => (low ? `<i class="flag"> · ${ui("lessReliable")}</i>` : "");
  return `<article class="entry">` +
    `<nav class="crumbs" aria-label="${ui("crumbsEntry")}">` +
      `<button data-code="${escapeHtml(group.code)}">${nameOf(group.name)}</button> › ` +
      `<button data-code="${escapeHtml(submajor.code)}">${nameOf(submajor.name)}</button></nav>` +
    `<h2>${nameOf(occupation.name)}</h2>` +
    (occupation.name_source === "isco-en" ? `<p class="hint">${ui("noSerbianName")}</p>` : "") +
    `<dl class="facts">${fact(ui("code"), escapeHtml(occupation.code))}` +
    (synonyms.length ? fact(ui("synonyms"), synonyms.map(escapeHtml).join(", ")) : "") +
    fact(ui("cardIlo"), `${figure(String(ilo), "ilo")} ${ui("of100")}` +
      `<p>${escapeHtml(occupation.ilo.category_sr[script()])}</p>`) +
    fact(ui("layerModel"), model
      ? `${figure(String(model.score), "model")} ${ui("of10")}<p>${escapeHtml(model.rationale[script()])}</p>`
      : `<p>${ui("cardNoModel")}</p>`) +
    fact(ui("cardWage"), missing(group.wage_annual_mean) ? ui("notPublished")
      : `${figure(wage(group.wage_annual_mean), "rzs")} ${ui("perYear")}${flag(group.wage_reliability === "low")}`) +
    `</dl><div class="actions"><button class="primary" id="share">${ui("share")}</button>` +
    `<a href="z/${escapeHtml(occupation.code)}.html">${ui("openPage")}</a></div><p class="status" id="share-status"></p>` +
    `<p class="back"><button data-code="${escapeHtml(submajor.code)}">${ui("back")}</button></p></article>`;
}

// selection: null for the whole map, a major group, a sub-major group, or an occupation, whose table
// is the one of its sub-major group with its own row marked.
export function panel(view, selection) {
  if (!selection) return sheet(view);
  if (selection.length === 1) return groupSheet(view, view.group(selection), null);
  const submajor = view.submajor(selection.slice(0, 2));
  return view.occupationsOf(submajor.code).length
    ? submajorSheet(view, submajor, selection.length === 4 ? selection : null)
    : `<p class="hint">${ui("noOccupations")}</p>`;
}

// What a tile says on hover and to a screen reader: its name, its number of employed, then the value of the layer.
export function tooltipText(view, member) {
  const lines = [textOf(member.name)];
  lines.push((missing(member.employed) ? ui("notPublished") : `${employed(member.employed)} ${ui("employed")}`) +
    (member.reliability === "low" ? ", " + ui("lessReliable") : "") + ` (${RZS()})`);
  if (view.layer !== "wage" || !isSubmajor(member)) {
    const [number, caption, source] = view.number(member);
    const flag = wageIsLow(view, member) ? ", " + ui("lessReliable") : "";
    lines.push(`${numberLabel(view.layer)}: ${number}${caption ? " " + caption : ""} (${source}${flag})`);
  }
  return lines.join(" · ");
}

// The path to the open level, above the caption: every ancestor a button, the level itself plain
// text. The codes ride through escapeHtml like any text of the data (I2).
export function crumbs(data, code) {
  if (!code) return "";
  const group = data.groups.find((member) => member.code === code[0]);
  const items = [`<button data-code="">${ui("allGroups")}</button>`,
    code.length === 1 ? `<span>${nameOf(group.name)}</span>` : `<button data-code="${escapeHtml(group.code)}">${nameOf(group.name)}</button>`];
  if (code.length > 1) {
    const submajor = data.submajors.find((member) => member.code === code.slice(0, 2));
    items.push(code.length === 2 ? `<span>${nameOf(submajor.name)}</span>` : `<button data-code="${escapeHtml(submajor.code)}">${nameOf(submajor.name)}</button>`);
  }
  return `<nav class="crumbs" aria-label="${ui("crumbsLabel")}">${items.join(" › ")}</nav>`;
}

// The search: one ruled line with the placeholder and the slash that focuses it; the results drop
// under it. The input is the combobox of the results (I1): it owns the list, says when the results
// are open, and names the active option for assistive technology; the options carry the clicks.
export const searchBlock = () => `<div class="find"><input id="search" type="search" role="combobox" autocomplete="off" spellcheck="false"` +
  ` aria-autocomplete="list" aria-expanded="false" aria-controls="results"` +
  ` placeholder="${ui("searchPlaceholder")}" aria-label="${ui("searchLabel")}" aria-describedby="search-hint">` +
  `<kbd aria-hidden="true">/</kbd><p class="hint" id="search-hint">${ui("searchHint")}</p>` +
  `<ul id="results" role="listbox" aria-label="${ui("searchLabel")}" hidden></ul></div>`;

// The results are ruled rows and the options of the combobox (I1): each option carries its own
// click (no button sits inside an option), the id the input names while it is active, and
// aria-selected; every code, name and synonym of the data goes through escapeHtml (I2). An empty
// query has no results; a query with none shows its sentence as an option a screen reader reads.
export function resultsHtml(hits, data, query, active) {
  if (!hits.length) return query ? `<li class="empty" role="option" aria-disabled="true">${ui("noResults")}</li>` : "";
  return hits.map(({ code, via }, k) => {
    const occupation = data.occupations.find((member) => member.code === code);
    return `<li role="option" id="result-${k}" data-code="${escapeHtml(code)}" aria-selected="${k === active}" class="${k === active ? "active" : ""}">` +
      `<span class="hit-name">${nameOf(occupation.name)}</span>` +
      `<small>${escapeHtml(code)} · ILO ${iloScore(occupation.ilo.score)}${via ? ` › ${escapeHtml(via)}` : ""}</small></li>`;
  }).join("");
}
