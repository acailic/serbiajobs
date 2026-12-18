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
// A wage the bulletin prints in parentheses is less reliable: the marker follows it wherever the wage is shown.
const wageIsLow = (view, member) => view.layer === "wage" && member.wage_reliability === "low";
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
    const flag = wageIsLow(view, member) ? ", " + ui("lessReliable") : "";
    lines.push(`${numberLabel(view.layer)}: ${number}${caption ? " " + caption : ""} (${source}${flag})`);
  }
  return lines.join(" · ");
}
