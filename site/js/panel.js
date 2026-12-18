// The panel beside the map: the legend, the sheet, the lists, the occupation tiles and the card, as HTML strings.
import { employed, iloScore, missing, wage } from "./format.js";
import { escapeHtml, figureNumber, mark, SOURCE_LABEL } from "./figures.js";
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
const SOURCE_OF = { ilo: "ilo", model: "model", wage: "rzs" };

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
    const flag = wageIsLow(view, member) ? ` · ${ui("lessReliable")}` : "";
    lines.push(caption ? `<b>${number}</b> ${caption}${flag} · ${source}` : `${number}${flag} · ${source}`);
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
      : `<b>${wage(group.wage_annual_mean)}</b> ${ui("perYear")} · ${RZS()}` +
        (group.wage_reliability === "low" ? ` · ${ui("lessReliable")}` : "") + `<p>${ui("wageCoverage")}</p>`) +
    `</dl><div class="actions"><button class="primary" id="share">${ui("share")}</button>` +
    `<a href="z/${occupation.code}.html">${ui("openPage")}</a></div><p class="status" id="share-status"></p></article>`;
}


// The marker that follows a flagged value in a table: no middle dot, the cell already separates them.
const cellFlag = (low) => (low ? `<i class="flag">${ui("lessReliable")}</i>` : "");
const decimal = (value) => value.toFixed(1).replace(".", ",");

// The sheet under the chart at the whole map: one row per major group, the marks in the column headings.
function sheet(view) {
  const cell = (value, absent, format) => (missing(value) ? absent : format(value));
  const byLayer = (layer) => (layer === view.layer ? view : prepare(view.data, layer));
  const views = { ilo: byLayer("ilo"), model: byLayer("model") };
  const head = `<thead><tr><th scope="col">${ui("code")}</th><th scope="col">${ui("name")}</th>` +
    `<th scope="col" class="n">${ui("employedColumn")} ${mark("rzs")}</th>` +
    `<th scope="col" class="n">${ui("layerIlo")} ${mark("ilo")}</th>` +
    `<th scope="col" class="n">${ui("layerModel")} ${mark("model")}</th>` +
    `<th scope="col" class="n">${ui("layerWage")} ${mark("rzs")}</th></tr></thead>`;
  const rows = view.data.groups.map((member) => {
    const ilo = views.ilo.value(member);
    const model = views.model.value(member);
    return `<tr><td class="n">${member.code}</td>` +
      `<td><button type="button" class="name" data-code="${member.code}">${nameOf(member.name)}</button></td>` +
      `<td class="n">${cell(member.employed, ui("notPublished"), employed)}${cellFlag(member.reliability === "low")}</td>` +
      `<td class="n">${cell(ilo, ui("noScore"), (value) => String(Math.round(value)))}</td>` +
      `<td class="n">${cell(model, ui("noModelScore"), decimal)}</td>` +
      `<td class="n">${cell(member.wage_annual_mean, ui("notPublished"), wage)}${cellFlag(member.wage_reliability === "low")}</td></tr>`;
  }).join("");
  return `<table class="sheet"><caption>${figureNumber(ui("table"), null)}. ${ui("tableGroups")}</caption>${head}<tbody>${rows}</tbody></table>`;
}

// The counts of the classification, ruled, as the sketch shows them in the left column.
export function countsHtml(data) {
  const counts = data.meta.counts;
  const row = (label, value) => `<tr><td>${label}</td><td class="n">${value}</td></tr>`;
  return `<table class="counts"><tbody>${row(ui("countsGroups"), counts.groups)}${row(ui("countsSubmajors"), counts.submajors)}${row(ui("countsOccupations"), counts.occupations)}</tbody></table>`;
}

// The legend and the layer switch in one: three rows, each with the five steps of its ramp, its name,
// its source mark and the ends of the scale. Under them one sentence names the colourless rectangle.
// The mark of a row is a span, not a mark(): one button cannot carry another, and the row stays a button.
const legendMark = (source) => {
  const label = SOURCE_LABEL[source]();
  return `<span class="src" data-source="${source}" aria-label="${ui("sourceOf")} ${label}">${label}</span>`;
};

export function legendHtml(view) {
  const rows = LAYERS.map((layer) => {
    const active = layer === view.layer;
    const max = scaleMax(layer, view.data.groups);
    const top = layer === "wage" ? wage(max) : String(max);
    return `<button type="button" class="legend-row${active ? " is-active" : ""}" data-layer="${layer}" aria-pressed="${active}">` +
      `<span class="ramp" aria-hidden="true">${STEPS[layer].map((fill) => `<i style="background:${fill}"></i>`).join("")}</span>` +
      `<span class="legend-name">${ui(LAYER_KEY[layer])}</span>${legendMark(SOURCE_OF[layer])}` +
      `<span class="ends">0 – ${top}</span></button>`;
  }).join("");
  const grey = view.layer === "wage" ? ui("submajorNoWage") : view.layer === "model" ? ui("noModelScore") : ui("noScore");
  return `<div class="legend">${rows}<p class="legend-note">${fill("legendNote", { grey })}</p></div>`;
}

// The note under the chart: what the surface and the colour of a rectangle say, with their sources.
export function chartNote(view, selection) {
  const key = view.layer === "wage" ? "noteChartWage" : view.layer === "model" ? "noteChartModel" : "noteChartIlo";
  return `<b>${t("Napomena")}.</b> ${fill(key, { rzs: mark("rzs"), ilo: mark("ilo"), model: mark("model") })}`;
}

// selection: null for the whole map, or the code of a major group, a sub-major group or an occupation.
export function panel(view, selection) {
  if (!selection) return sheet(view);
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
      ? `${heading}<h3>${ui("occupationsHeading")}</h3><p class="hint">${ui("sortByIlo")}</p>${jobs(view, list)}`
      : `${heading}<p class="hint">${ui("noOccupations")}</p>`;
  }
  return `${heading}<p class="back"><button data-code="${submajor.code}">&larr; ${ui("back")}</button></p>` +
    card(view, view.occupation(selection));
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
