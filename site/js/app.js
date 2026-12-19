// The page: the bulletin's shell, the finding, the chart, and the wiring of every control.
import { forCode, parent, parse } from "./address.js";
import { CODE, footerHtml, methodHtml } from "./about.js";
import { employed, missing } from "./format.js";
import { figure, mark, noteHtml, SOURCE_OF } from "./figures.js";
import { finding } from "./finding.js";
import { card, chartCaption, chartNote, chartSelection, countsHtml, crumbs, escapeHtml, legendHtml, nameOf, panel, prepare, resultsHtml, searchBlock, textOf, tooltipText } from "./panel.js";
import { drawMap } from "./render.js";
import { buildIndex, search } from "./search.js";
import { currentScript, rememberScript, toCyrillic } from "./script.js";
import { SERVE_COMMAND, STRINGS, fill, t, ui } from "./strings.js";
import { fitLabel, textColor, valueText } from "./treemap.js";

const app = document.getElementById("app");
const d3 = globalThis.d3;
const SCRIPT_NAME = { lat: "Latinica", cyr: "Ćirilica" };  // each is shown in its own script

let data = null;
let index = [];
let layer = "ilo";
let query = "";
let hits = [];
let active = 0;  // the result marked in the search list
let lastWidth = 0;
let lastHeight = 0;
let openNote = null;  // the mark whose source note is open
let shownCode = null;  // the code the page currently shows
let shownLayer = null;  // the layer of the shown page: the lead tweens only when it keeps its kind

const motionOk = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
// Below 480 px the search shows a shorter placeholder, so it never clips (fix round B3); the
// listener keeps it true when the visitor rotates the phone.
const narrow = matchMedia("(max-width: 479.98px)");
const placeholder = () => {
  const input = document.getElementById("search");
  if (input) input.placeholder = ui(narrow.matches ? "searchPlaceholderShort" : "searchPlaceholder");
};
narrow.addEventListener?.("change", placeholder);

// The lead figure of the finding tweens from its previous value to the new one (D10) whenever the
// navigation keeps its kind; a layer switch or an entry fades instead. Reduced motion leaves the new
// value standing.
const PRINTED = new Intl.NumberFormat("de-DE");  // thousands separated by a dot, as numbers are written in Serbian
const parseFigure = (text) => Number(text.replace(/\./g, ""));

function tweenLead(fromText) {
  const el = document.querySelector(".fig-lead");
  if (!el || !motionOk()) return;
  const from = parseFigure(fromText);
  const to = parseFigure(el.textContent);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return;
  // The lead figure is a number of employed or a wage: always grouped integers, never a decimal.
  const print = (value) => PRINTED.format(Math.round(value));
  // While the digits roll, no number is on the page that a source published (M7): the figure and
  // its mark dim together for the whole roll and settle at the published value at full strength.
  const box = el.closest(".fig");
  if (box) box.classList.add("is-rolling");
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / 400);
    const eased = 1 - (1 - t) ** 3;  // exponential ease-out
    el.textContent = print(from + (to - from) * eased);
    if (t < 1) requestAnimationFrame(step);
    else if (box) box.classList.remove("is-rolling");
  };
  requestAnimationFrame(step);
}

// The code in the address: an occupation, a sub-major group, a major group, or null for an unknown or empty address.
function selection() {
  const code = parse(location.hash);
  const known = [data.occupations, data.submajors, data.groups].some((list) => list.some((member) => member.code === code));
  return code && known ? code : null;
}

const find = (list, code) => list.find((member) => member.code === code);
const open = (code) => { location.hash = code ? forCode(code) : ""; };
const openResult = (code) => { query = ""; hits = []; showResults(); open(code); };

// The running head of the bulletin: the name on the left; the year, the script and the code on the right.
// The year is a span of its own so a phone can set it alone on the second line (defect 5).
function runningHead() {
  const other = currentScript() === "cyr" ? "lat" : "cyr";
  // Each name is shown in its own script: Cyrillic letters for Ćirilica, Latin for Latinica (B1).
  const otherName = other === "cyr" ? toCyrillic(SCRIPT_NAME.cyr) : SCRIPT_NAME.lat;
  return `<header class="running"><span>${ui("bulletin")}</span>` +
    `<span class="r"><span class="year">${fill("dataFor", { year: String(data.meta.lfs.year) })}</span>` +
    `<button id="script-toggle" lang="${other === "cyr" ? "sr-Cyrl" : "sr-Latn"}">${otherName}</button>` +
    `<a id="repo" href="${CODE}" aria-label="${ui("repoLabel")}">GitHub</a></span></header>`;
}

// The left column opens with the finding; an occupation has none, so its entry takes the column.
const columnHead = (view, code) => (code && code.length === 4
  ? card(view, view.occupation(code))
  : `<div class="finding">${finding(view, code).map((line) => `<p>${line}</p>`).join("")}</div>`);

// Under the chart, before the table: the three sources of the page with their marks and notes, what
// is not our estimate, and the two doors — the method and the code.
const sourcesBlock = () => `<div class="sources">` +
  ["rzs", "ilo", "model"].map((source) => `<p>${mark(source)} ${noteHtml(source, data)}</p>`).join("") +
  `<p>${ui("noEstimate")}</p>` +
  `<p><button id="open-method" aria-expanded="false" aria-controls="method">${ui("methodOpen")}</button>` +
  ` · <a href="${CODE}" aria-label="${ui("repoLabel")}">GitHub</a></p></div>`;

// What each tile looks like and says: a tile is a major group, or, inside one, a sub-major group.
// `code` is the code in the address; inside a group, the sub-major group it names is marked.
function describe(view, group, code) {
  const member = (tile) => find(group ? view.data.submajors : view.data.groups, tile.code);
  // The figures a tile prints at its bottom: the value of the layer, then the number of the
  // employed — as raw texts with their marks, so the fit can measure each of them (fix round B2).
  const figuresOf = (tile) => {
    const m = member(tile);
    const list = [];
    if (!(view.layer === "wage" && m.group) && !missing(view.value(m))) {
      list.push({ text: valueText(view.layer, view.value(m)), mark: SOURCE_OF[view.layer] });
    }
    if (!missing(m.employed)) list.push({ text: employed(m.employed), mark: "rzs" });
    return list;
  };
  return {
    mapLabel: ui("mapLabel"),
    selected: code && code.length > 1 ? code.slice(0, 2) : null,
    strip: ui("notPublished"),
    fill: (tile) => (tile.strip ? "url(#stripes)" : view.fill(member(tile))),
    ink: (tile) => textColor(view.fill(member(tile))),
    label: (tile) => {
      const m = member(tile);
      // What fits in this tile (D12, defect 4): the type steps down, a short wide tile sets its
      // figures in a row, the name is clamped to its lines, a smaller tile keeps one figure, a
      // smaller one the name alone, and a tile too small for even that shows no label (the tooltip
      // says everything).
      const figures = figuresOf(tile);
      const fit = fitLabel(tile.width, tile.height, textOf(m.name), figures);
      if (!fit) return "";
      // The fit hands back the name to set: the whole name, or the cut of the word-wrap model —
      // whole words and a real ellipsis, never a mid-word break (F1). It is the data's name with
      // words removed, escaped as any text of the data is.
      const shown = figures.slice(0, fit.figures).filter((f) => fit.figSize !== null).map((f) =>
        `<span class="tile-fig" style="font-size:${fit.figSize.toFixed(1)}px">${figure(f.text, f.mark)}</span>`).join("");
      return `<span class="tile-name" style="font-size:${fit.nameSize.toFixed(1)}px;` +
        `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${fit.nameLines};overflow:hidden">${escapeHtml(fit.name)}</span>` +
        `<span class="tile-figures"${fit.figureRow ? ' style="flex-direction:row;column-gap:.35em"' : ""}>${shown}</span>`;
    },
    text: (tile) => {
      const m = member(tile);
      return tile.strip ? `${nameOf(m.name)} · ${ui("notPublished")}` : tooltipText(view, m);
    },
  };
}

function draw() {
  const map = document.getElementById("map");
  const code = selection();
  const group = code ? code[0] : null;
  const members = group ? data.submajors.filter((member) => member.group === group) : data.groups;
  drawMap(d3, map, members, describe(prepare(data, layer), group, code), open);
  lastWidth = map.clientWidth;
  lastHeight = map.clientHeight;
}

function render() {
  const view = prepare(data, layer);
  const code = selection();
  // The lead figure tweens whenever the navigation keeps its kind (a number of the employed on both
  // sides: the whole map to a group or a sub-major group, and between the levels back up, D10.1); a
  // layer switch changes the sentence, and an occupation replaces it with the entry — those fade in.
  // An occupation is guarded explicitly (F11): the entry has no lead, so tweenLead would return
  // anyway, but the stale query must not mark a finding that no longer exists as tweened.
  const prevLead = document.querySelector(".fig-lead");
  const intoEntry = Boolean(code) && code.length === 4;
  const tweenFrom = prevLead && !intoEntry && shownLayer === layer && shownCode !== code ? prevLead.textContent : null;
  // The chart's svg survives the render: while the level of the chart stays, its rectangles keep
  // their elements and the fill and stroke transition; when the level changes, they fade in.
  const keep = document.getElementById("map")?.children ?? [];
  document.documentElement.lang = currentScript() === "cyr" ? "sr-Cyrl" : "sr-Latn";
  document.title = t(STRINGS.siteTitle);
  // The chart is the whole map, or the sub-major groups of a major group (also behind an occupation).
  const chartCode = chartSelection(code);
  const table = `<div id="panel">${panel(view, code)}</div>`;
  const sources = sourcesBlock();
  // At a sub-major group, and behind an occupation, the table of occupations is the content the
  // visitor came for: it stands between the note and the sources, and opens inside the first
  // viewport. The other levels keep the sources right under the note. The single column orders the
  // blocks by the level marker below (carried item A): the tail after the chart follows the DOM.
  const afterNote = code && code.length >= 2 ? `${table}${sources}` : `${sources}${table}`;
  const level = !code ? "root" : code.length === 1 ? "group" : code.length === 2 ? "submajor" : "occupation";
  app.innerHTML = runningHead() +
    `<h1 class="title">${t(STRINGS.siteTitle)}</h1><p class="subtitle">${ui("subtitle")}</p>` +
    `<div class="folio" data-level="${level}"><aside class="column">${columnHead(view, code)}${searchBlock()}${legendHtml(view)}${countsHtml(data)}</aside>` +
    `<section class="figure">${crumbs(data, code)}` +
    `<p class="ptitle">${chartCaption(view, chartCode)}</p>` +
    `<div id="map" class="map"></div><p class="chart-note">${chartNote(view, code)}</p>` +
    afterNote +
    `</section></div>` +
    `<footer class="notes"><p>${ui("areaNote")}</p></footer>` +
    `<section id="method" class="method" hidden aria-label="${ui("methodTitle")}">${methodHtml(data)}</section>` +
    footerHtml(data) +
    `<aside id="source-note" class="source-note" role="note" hidden></aside>`;
  if (keep.length) document.getElementById("map").replaceChildren(...keep);
  shownCode = code;
  shownLayer = layer;
  document.getElementById("search").value = query;
  placeholder();
  showResults();
  draw();
  if (tweenFrom) {
    document.querySelector(".finding")?.classList.add("is-tweened");  // the digits tween alone, without the fade
    tweenLead(tweenFrom);
  }
}

// The note about a source: one sentence, opened beside the mark that called it.
const note = () => document.getElementById("source-note");

function closeNote() {
  const el = note();
  if (!el || el.hidden) return;
  el.hidden = true;
  el.classList.remove("open");
  if (openNote) openNote.setAttribute("aria-expanded", "false");
  openNote = null;
}

function toggleNote(markEl) {
  const el = note();
  if (!el) return;
  if (!el.hidden && openNote === markEl) return closeNote();
  if (openNote) openNote.setAttribute("aria-expanded", "false");
  openNote = markEl;
  markEl.setAttribute("aria-expanded", "true");
  el.innerHTML = noteHtml(markEl.dataset.source, data);
  el.hidden = false;
  el.classList.remove("open");
  const width = Math.min(360, window.innerWidth - 16);
  const rect = markEl.getBoundingClientRect();
  el.style.width = `${width}px`;
  el.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
  el.style.top = `${Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 140))}px`;
  requestAnimationFrame(() => el.classList.add("open"));
}

// The results are the combobox's options (I1): the input says when the list is open and names the
// active option; with no result open it names none. The listbox is the truth of "open" (N1) — it
// stands while a query has no results too, holding the sentence, and the combobox says so.
function showResults() {
  const list = document.getElementById("results");
  list.innerHTML = resultsHtml(hits, data, query, active);
  list.hidden = !list.children.length;
  const input = document.getElementById("search");
  if (!input) return;
  input.setAttribute("aria-expanded", String(!list.hidden));
  if (hits.length) input.setAttribute("aria-activedescendant", `result-${active}`);
  else input.removeAttribute("aria-activedescendant");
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
    const src = event.target.closest(".src");
    if (src) {
      toggleNote(src);
      return;
    }
    closeNote();
    if (event.target.closest("#script-toggle")) {
      const other = currentScript() === "cyr" ? "lat" : "cyr";
      rememberScript(other);
      const address = new URL(location.href);
      address.searchParams.set("script", other);
      history.replaceState(null, "", address);
      render();
    } else if (event.target.closest("#open-method")) {
      const method = document.getElementById("method");
      const openNow = method.hidden;
      method.hidden = !openNow;
      event.target.setAttribute("aria-expanded", String(openNow));
      if (openNow) method.scrollIntoView({ behavior: motionOk() ? "smooth" : "auto", block: "start" });
    } else if (event.target.closest("#share")) {
      share(selection());
    } else if (event.target.closest("#results [data-code]")) {
      openResult(event.target.closest("[data-code]").dataset.code);
    } else if (event.target.closest("[data-layer]")) {
      layer = event.target.closest("[data-layer]").dataset.layer;
      render();
    } else if (event.target.closest("[data-code]")) {
      open(event.target.closest("[data-code]").dataset.code || null);
    }
  });

  // A click outside the note and its mark closes it.
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".src") && !event.target.closest(".source-note")) closeNote();
  });

  // The note sits beside the mark that opened it, so it belongs to that one place (M4): a scroll of
  // the window moves the mark away and closes the note; a resize closes it only when the width
  // changes — a phone's address bar changes the height without the visitor moving anything.
  window.addEventListener("scroll", closeNote, { passive: true });
  let noteWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth !== noteWidth) {
      noteWidth = window.innerWidth;
      closeNote();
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
      // With a query the search clears itself and keeps the event (as today); with an empty one
      // Escape goes on to the document's order — the note, then the method, then the entry (M5).
      if (query) {
        event.stopPropagation();
        query = "";
        event.target.value = "";
        hits = [];
        showResults();
        event.target.blur();
      }
    }
  });

  // "/" moves the focus to the search; Esc closes the note, then the method, then the entry;
  // the left arrow returns to the parent.
  document.addEventListener("keydown", (event) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
    if (event.key === "/" && !typing) {
      event.preventDefault();
      document.getElementById("search").focus();
    } else if (event.key === "Escape" && openNote) {
      closeNote();
    } else if (event.key === "Escape" && !document.getElementById("method").hidden) {
      document.getElementById("method").hidden = true;
      const button = document.getElementById("open-method");
      if (button) button.setAttribute("aria-expanded", "false");
    } else if (event.key === "ArrowLeft" && !typing) {
      const code = selection();
      if (code) open(parent(code));
    } else if (event.key === "Escape") {
      const code = selection();
      if (code && code.length === 4) open(parent(code));
    }
  });

  // The map is drawn again when its box changes by a step; a smaller change keeps the drawing.
  new ResizeObserver(() => {
    const map = document.getElementById("map");
    if (map && (Math.abs(map.clientWidth - lastWidth) >= 24 || Math.abs(map.clientHeight - lastHeight) >= 24)) draw();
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
