// The page: reads the address, draws the map and the panel, and wires the controls.
import { forCode, parent, parse } from "./address.js";
import { CODE, footerHtml, methodHtml, rzsSource } from "./about.js";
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
const openResult = (code) => { query = ""; hits = []; showResults(); open(code); };

function header() {
  const other = currentScript() === "cyr" ? "lat" : "cyr";
  const layerButtons = LAYERS.map((name) =>
    `<button data-layer="${name}" aria-pressed="${name === layer}">${ui(LAYER_KEY[name])}</button>`).join("");
  return `<header><div class="title"><h1>${t(STRINGS.siteTitle)}</h1><p class="tagline">${ui("tagline")}</p></div>` +
    `<div class="controls"><div class="layers" role="group" aria-label="${ui("layerLabel")}">${layerButtons}</div>` +
    `<button id="open-method">${ui("methodOpen")}</button>` +
    `<button id="script-toggle" lang="${other === "cyr" ? "sr-Cyrl" : "sr-Latn"}">${toCyrillic(SCRIPT_NAME[other])}</button>` +
    `<a id="repo" href="${CODE}" aria-label="${t("Kod na GitHub-u")}">GitHub</a></div>` +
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
