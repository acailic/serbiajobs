// The site in headless Chromium: every point of the design's section 7, at a desk width and at 360 pixels.
// Run: NODE_PATH=$(npm root -g) node scripts/smoke.mjs        (needs the playwright package and a Chromium)
import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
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
// The published numbers, for the checks that compare the page against what the sources state.
const DATA = JSON.parse(readFileSync(new URL("../site/data.json", import.meta.url), "utf8"));
const PRINTED = new Intl.NumberFormat("de-DE");  // thousands separated by a dot, as numbers are written in Serbian
const publishedEmployed = (member) => PRINTED.format(Math.round(member.employed / 100) * 100);

// The newest Chromium in Playwright's cache, whichever version of Playwright put it there.
// CHROMIUM_BUILD=chrome or CHROMIUM_BUILD=shell pins one of the two kinds; the headless shell of a
// version sorts after the full browser of the same version, so the default prefers the shell.
const BUILD = process.env.CHROMIUM_BUILD;
async function chromiumPath() {
  const root = join(homedir(), ".cache", "ms-playwright");
  const folders = await readdir(root).catch(() => []);
  const shells = [], full = [];
  for (const folder of folders) {
    if (folder.startsWith("chromium_headless_shell-")) shells.push(join(root, folder, "chrome-headless-shell-linux64/chrome-headless-shell"));
    if (folder.startsWith("chromium-")) full.push(join(root, folder, "chrome-linux64/chrome"));
  }
  if (BUILD === "chrome") return full.sort().at(-1);
  if (BUILD === "shell") return shells.sort().at(-1);
  return [...shells, ...full].sort().at(-1);
}

const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", "site"], { stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 800));

const browser = await chromium.launch({ executablePath: await chromiumPath() });
console.log(`INFO chromium build: ${BUILD ?? "newest in cache"} → ${(await chromiumPath()).split("/").slice(-3, -1).join("/")}`);
const problems = [];
const watch = (page) => {
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
};
// M2, on every page the smoke opens: the heading order from h1 skips no level (h1, then h2, then
// h3 or h4 under it).
const headingProblems = [];
const headingOrder = (scope) => scope.evaluate(() => {
  const levels = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((h) => Number(h.tagName[1]));
  let previous = null;
  for (const level of levels) {
    if (previous === null) { if (level !== 1) return `the first heading is h${level}`; }
    else if (level > previous + 1) return `h${previous} is followed by h${level}`;
    previous = level;
  }
  return levels.length ? null : "no headings at all";
});
// A goto whose target differs from the current address only by the fragment can be same-document in
// Chromium and keep the old level, so the fragment the path asks for is pinned in the page itself.
const open = async (page, path) => {
  await page.goto(`${ORIGIN}/${path}`, { waitUntil: "networkidle" });
  const wanted = path.includes("#") ? `#${path.split("#")[1]}` : "";
  await page.evaluate((fragment) => {
    if (location.hash !== fragment) location.hash = fragment;
  }, wanted);
  await page.waitForSelector(".tile", { timeout: 10000 });
  const skipped = await headingOrder(page);
  if (skipped) headingProblems.push(`${path}: ${skipped}`);
};
const hash = (page) => page.evaluate(() => location.hash);
const text = (page, selector) => page.locator(selector).innerText();
// The text as written: innerText applies the CSS uppercase of the running head and the legend rows.
const rawText = (page, selector) => page.locator(selector).first().evaluate((el) => el.textContent);
const waitLayer = (scope, layer) => scope.waitForFunction(
  (l) => document.querySelector(`.legend-row.is-active .legend-layer[data-layer='${l}']`) !== null, layer);
// M4: the note closes on a scroll of the window, and the browser's own scroll-into-view before a
// click is such a scroll — so a check that opens or toggles a note brings its mark into view first,
// while the note is closed, and lets the scroll settle before it clicks.
const bringIntoView = async (scope, selector) => {
  await scope.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: "center" }), selector);
  await scope.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
};

try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  watch(page);

  await open(page, "index.html");
  check("the map shows ten major groups", (await page.locator(".tile").count()) === 10);
  check("the legend offers three layers, the notes offer the method, the head the script and the repository",
    (await page.locator(".legend-layer[data-layer]").count()) === 3 &&
    (await page.locator("#open-method").count()) === 1 && (await page.locator("#script-toggle").count()) === 1 &&
    (await rawText(page, "#repo")) === "GitHub" &&
    (await page.locator("#repo").getAttribute("aria-label")) === "Kod na GitHub-u" &&
    (await page.locator('#repo').getAttribute("href")) === "https://github.com/acailic/serbiajobs");
  check("the sources under the chart carry their marks, notes and links",
    (await text(page, ".sources")).includes("Republički zavod za statistiku") &&
    (await text(page, ".sources")).includes("Međunarodna organizacija rada") &&
    (await text(page, ".sources")).includes("glm-5.3-flash") &&
    (await text(page, ".sources")).includes("Ništa na ovoj mapi nije naša procena.") &&
    (await page.locator(".sources .src").count()) === 3 &&
    (await page.locator(".sources a[href^='https://data.stat.gov.rs']").count()) === 1);

  await page.click(".tile >> nth=1");
  await page.waitForFunction(() => location.hash === "#/2" && document.querySelectorAll("#panel tr[data-code]").length === 6);
  check("clicking a major group opens it: its sub-major groups on the map and in a numbered table",
    (await page.locator(".tile").count()) === 6 && (await page.locator("#panel tr[data-code]").count()) === 6 &&
    (await text(page, ".ptitle")).startsWith("Grafikon 1.2.") &&
    (await text(page, "#panel caption")).startsWith("Tabela 1.2.") &&
    (await text(page, "#panel caption")).includes("Podgrupe glavne grupe 2: broj zaposlenih i ocene"));
  check("the path above the caption names the way back",
    (await text(page, ".crumbs")).includes("Sve grupe") &&
    (await text(page, ".crumbs")).includes("Stručnjaci i umetnici") &&
    (await page.locator(".crumbs").getAttribute("aria-label")) === "Put do onoga što je otvoreno");
  await page.click(".crumbs button >> nth=0");
  await page.waitForFunction(() => location.hash === "" && document.querySelectorAll(".tile").length === 10);
  check("Sve grupe returns to the whole map", (await page.locator(".crumbs").count()) === 0);
  // D10: opening a group keeps the sentence's shape, so the lead figure tweens to its new value,
  // and the chart's rectangles are replaced, fading in from below full opacity to settle at 1.
  await page.evaluate(() => {
    window.__fade = new Promise((resolve) => {
      const samples = [];
      const t0 = performance.now();
      const tick = () => {
        const tile = document.querySelector(".tile");
        if (tile) samples.push(Number(getComputedStyle(tile).opacity));
        if (performance.now() - t0 < 1200) requestAnimationFrame(tick);
        else resolve(samples.length > 0 && samples.some((o) => o < 1) && samples[samples.length - 1] === 1);
      };
      requestAnimationFrame(tick);
    });
  });
  const before = await page.textContent(".fig-lead");
  const tileLabel = await page.locator(".tile >> nth=1").getAttribute("aria-label");
  const expected = /([\d.]+) zaposlenih/.exec(tileLabel)?.[1] ?? "";  // the published number the lead must settle at
  await page.click(".tile >> nth=1");
  const mid = await page.evaluate((start) => new Promise((resolve) => {
    const t0 = performance.now();
    let dim = 1, firstChanged = "";
    const tick = () => {  // across the whole roll: the first changed text, the lowest opacity
      const box = document.querySelector(".finding .fig.is-rolling");
      if (box) dim = Math.min(dim, Number(getComputedStyle(box).opacity));
      const now = document.querySelector(".fig-lead")?.textContent ?? "";
      if (!firstChanged && now !== start) firstChanged = now;
      if (performance.now() - t0 < 400) requestAnimationFrame(tick);
      else resolve({ text: firstChanged || now, dim });
    };
    requestAnimationFrame(tick);
  }), before);
  await page.waitForFunction(() => location.hash === "#/2" && document.querySelectorAll("#panel tr[data-code]").length === 6);
  // No fixed wait (M7): the roll is over when the class goes, the dim when the opacity is back.
  await page.waitForFunction(() => document.querySelector(".finding .fig.is-rolling") === null);
  await page.waitForFunction(() => {
    const box = document.querySelector(".finding .fig");
    return box !== null && getComputedStyle(box).opacity === "1";
  });
  const after = await page.textContent(".fig-lead");
  check("the lead figure tweens its digits when the sentence keeps its shape",
    mid.text !== "" && mid.text !== before && mid.text !== after, `${before} → ${mid.text} → ${after}`);
  const settled = await page.evaluate(() => {
    const box = document.querySelector(".finding .fig");
    return { opacity: getComputedStyle(box).opacity, mark: Boolean(box.querySelector(".src")),
      text: document.querySelector(".fig-lead").textContent };
  });
  check("while the digits roll the lead and its mark are dimmed; they settle at the published value, its mark present, both at full opacity (M7)",
    mid.dim < 1 && settled.opacity === "1" && settled.mark && settled.text === expected,
    `dim ${mid.dim.toFixed(2)}, settled ${JSON.stringify(settled)}, published ${expected}`);
  check("on a level change the chart's rectangles fade in from below full opacity and settle at 1",
    await page.evaluate(() => window.__fade));

  // D10.1 pinned (fix round A8): the tween is time-based, so its last frame lands about 400 ms
  // after the click, whatever the frame rate of a busy page. The sampler runs alone.
  await page.click(".crumbs button >> nth=0");
  await page.waitForFunction(() => location.hash === "");
  await page.waitForTimeout(500);
  const t0 = await page.evaluate(() => performance.now());
  await page.evaluate((start) => {
    window.__lead = new Promise((resolve) => {
      const samples = [];
      const tick = () => {
        samples.push([performance.now(), document.querySelector(".fig-lead")?.textContent ?? ""]);
        if (performance.now() - start < 1100) requestAnimationFrame(tick); else resolve(samples);
      };
      requestAnimationFrame(tick);
    });
  }, t0);
  const leadBefore = await page.textContent(".fig-lead");
  await page.click(".tile >> nth=1");
  const samples = await page.evaluate(() => window.__lead);
  const moved = samples.filter(([, v]) => v && v !== leadBefore);
  // The tween's own frames are its changes; the render's first frame may briefly show the final
  // value before the first tween frame rewrites it, so the end is the last change, not the first
  // sample that equals it.
  const changes = [];
  for (let k = 1; k < moved.length; k++) if (moved[k][1] !== moved[k - 1][1]) changes.push(moved[k]);
  const endAt = changes.length ? changes[changes.length - 1][0] : -1;
  const distinct = new Set(moved.map(([, v]) => v)).size;
  check("the lead figure's tween takes about its 400 ms",
    distinct >= 3 && endAt - t0 >= 360 && endAt - t0 <= 620,
    `${distinct} values, last change ${(endAt - t0).toFixed(0)} ms from the click`);
  await page.click(".tile >> nth=2");
  await page.waitForFunction(() => location.hash.length === 4 &&
    document.querySelector("#panel caption")?.textContent.startsWith(`Tabela 1.${location.hash.slice(2)}`));
  check("clicking a sub-major group outlines it and lists its occupations sorted by ILO score",
    (await page.locator("#panel tbody tr").count()) > 0 && (await page.locator(".tile.selected").count()) === 1 &&
    (await text(page, "#panel caption")).startsWith("Tabela 1."), await hash(page));
  const numbers = await page.$$eval("#panel tbody tr", (rows) => rows.map((r) => Number(r.cells[2].textContent)));
  check("occupations are listed from the highest ILO score down", numbers.every((n, k) => k === 0 || numbers[k - 1] >= n), numbers.join(","));

  // The numbered figures of the brief: the chart and the table of group 4 and of its sub-major group 43.
  await open(page, "index.html#/4");
  check("at a major group the chart is Grafikon 1.4 and the table Tabela 1.4 of its sub-major groups",
    (await text(page, ".ptitle")).startsWith("Grafikon 1.4.") &&
    (await text(page, "#panel caption")).startsWith("Tabela 1.4.") &&
    (await page.locator("#panel tr[data-code]").count()) === 4, await text(page, "#panel caption"));
  await open(page, "index.html#/43");
  check("at a sub-major group the table is Tabela 1.43 of occupations sorted by ILO score, and the tile is outlined",
    (await text(page, "#panel caption")).startsWith("Tabela 1.43.") &&
    (await text(page, "#panel caption")).includes("poredana po izloženosti po ILO-u, od najviše") &&
    (await page.locator(".tile.selected").count()) === 1, await text(page, "#panel caption"));
  const numbers43 = await page.$$eval("#panel tbody tr", (rows) => rows.map((r) => Number(r.cells[2].textContent)));
  check("the occupations of 43 are listed from the highest ILO score down",
    numbers43.every((n, k) => k === 0 || numbers43[k - 1] >= n), numbers43.join(","));

  await page.click("[data-layer='wage']");
  const legend = await rawText(page, ".legend");
  check("the wage layer is green and says so", legend.includes("Zarada") && legend.includes("0 – 2.300.000") &&
    legend.includes("zarada podgrupe nije objavljena"));
  await page.click("[data-layer='model']");
  check("the model layer is there", (await rawText(page, ".legend")).includes("Ocena modela"));
  const topStep = () => page.locator(".legend-row.is-active .ramp i").last().getAttribute("style");
  check("the layers switch the ramp of five steps", (await topStep()).includes("6b1a26"));
  await page.click("[data-layer='ilo']");
  check("the ILO layer is blue again", (await topStep()).includes("14355e"));
  // D10: a layer switch keeps the chart's rectangles and blends their fill on the same elements —
  // the computed fill passes through intermediate colours, so the check can tell a blend from a snap.
  await page.evaluate(() => {
    window.__chart = document.querySelector("#map svg");
    window.__fill = document.querySelector(".tile rect").getAttribute("fill");
    window.__blend = new Promise((resolve) => {
      const fills = new Set();
      const t0 = performance.now();
      const tick = () => {
        fills.add(getComputedStyle(document.querySelector(".tile rect")).fill);
        if (performance.now() - t0 < 1200) requestAnimationFrame(tick);
        else resolve(fills.size >= 3);
      };
      requestAnimationFrame(tick);
    });
  });
  await page.click("[data-layer='model']");
  await page.waitForTimeout(320);
  check("a layer switch keeps the chart's rectangles and blends their fill through intermediate colours",
    (await page.evaluate(() => document.querySelector("#map svg") === window.__chart)) &&
    (await page.evaluate(() => document.querySelector(".tile rect").getAttribute("fill"))) !== (await page.evaluate(() => window.__fill)) &&
    (await page.evaluate(() => window.__blend)));
  await page.click("[data-layer='ilo']");
  // M3: on keyboard focus the darkest tile of each layer outlines itself at 2 px in its own label
  // colour — the colour the label on that fill is set in — at full strength within one frame.
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const layer of ["ilo", "model"]) {
    await open(page, "index.html");
    await page.click(`[data-layer='${layer}']`);
    await waitLayer(page, layer);
    const target = await page.evaluate(async (layerName) => {
      const { STEPS, textColor } = await import("./js/treemap.js");
      const order = STEPS[layerName];  // light → dark
      let best = -1, bestStep = -1, ink = "";
      [...document.querySelectorAll(".tile rect")].forEach((r, k) => {
        const step = order.indexOf(r.getAttribute("fill"));
        if (step > bestStep) { bestStep = step; best = k; ink = textColor(r.getAttribute("fill")); }
      });
      const rgb = (hex) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
      return { index: best, ink: rgb(ink) };
    }, layer);
    await page.locator(".tile").nth(target.index).focus();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const ring = await page.evaluate(() => {
      const c = getComputedStyle(document.querySelector(".tile:focus rect"));
      return { stroke: c.stroke, width: c.strokeWidth, property: c.transitionProperty };
    });
    check(`on ${layer} the darkest tile at keyboard focus is outlined 2 px in its own label colour, without a stroke transition (M3)`,
      ring.stroke === target.ink && ring.width === "2px" && !ring.property.includes("stroke"),
      `expected ${target.ink}, got ${JSON.stringify(ring)}`);
  }
  await page.evaluate(() => document.activeElement?.blur?.());

  // G1: no line of the finding opens with punctuation — the colon after a named group stays bound
  // to the group's last word, in both scripts, at every width of the list and in every layer.
  const punctuationStarts = async (scope) => scope.evaluate(() => {
    const finding = document.querySelector(".finding");
    if (!finding) return ["no finding on the page"];
    const walker = document.createTreeWalker(finding, NodeFilter.SHOW_TEXT);
    const chars = [];
    let node;
    while ((node = walker.nextNode())) {
      const text = node.textContent;
      for (let i = 0; i < text.length; i++) {
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = range.getClientRects()[0];
        if (rect && rect.width) chars.push({ top: rect.top, left: rect.left, ch: text[i] });
      }
    }
    chars.sort((a, b) => a.top - b.top || a.left - b.left);
    const lines = [];
    for (const c of chars) {
      const line = lines.find((l) => Math.abs(l.top - c.top) < 4);
      if (line) line.chars.push(c);
      else lines.push({ top: c.top, chars: [c] });
    }
    return lines
      .map((l, k) => ({ line: k + 1, ch: l.chars[0].ch }))
      .filter((l) => ":,.;!?…›".includes(l.ch))
      .map((l) => `line ${l.line} opens with "${l.ch}"`);
  });
  for (const [width, height, script] of [
    [1440, 900, "lat"], [1280, 720, "lat"], [360, 740, "lat"],
    [1440, 900, "cyr"], [1280, 720, "cyr"], [360, 740, "cyr"],
  ]) {
    for (const layer of ["ilo", "model", "wage"]) {
      await page.setViewportSize({ width, height });
      await open(page, script === "cyr" ? "index.html?script=cyr" : "index.html");
      if (layer !== "ilo") { await page.click(`[data-layer='${layer}']`); await waitLayer(page, layer); }
      const bad = await punctuationStarts(page);
      check(`at ${width} × ${height} in ${script} on ${layer} no finding line opens with punctuation (G1)`,
        bad.length === 0, bad.join(" | "));
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });  // the blocks below assume the desk

  // The wage of group 6 is printed in parentheses in the bulletin: it is less reliable and says so everywhere.
  await open(page, "index.html");
  await page.click("[data-layer='wage']");
  const marked = page.locator(".tile[aria-label*='manje pouzdano']");
  check("a wage the bulletin prints in parentheses is marked less reliable on the map and in the sheet",
    (await marked.count()) === 1 && (await marked.getAttribute("aria-label")).includes("Zarada:") &&
    (await page.locator(".sheet td .flag", { hasText: "manje pouzdano" }).count()) === 1);
  await open(page, "index.html#/6111");
  const wageLine = "dinara godišnje · manje pouzdano";
  const entry6 = await text(page, ".column .entry");  // the page opens in the ILO layer
  await page.click("[data-layer='wage']");
  const inWage = await text(page, ".column .entry");
  await page.click("[data-layer='model']");
  check("the entry of an occupation of that group marks the wage in every layer",
    entry6.includes(wageLine) && inWage.includes(wageLine) && (await text(page, ".column .entry")).includes(wageLine));

  await open(page, "index.html?script=cyr");
  check("script=cyr shows the page in Cyrillic", (await text(page, "h1")) === toCyrillic("Veštačka inteligencija i zanimanja u Srbiji") &&
    (await page.locator("#repo").getAttribute("aria-label")) === toCyrillic("Kod na GitHub-u") &&
    (await page.evaluate(() => document.documentElement.lang)) === "sr-Cyrl", await text(page, "h1"));
  check("in Cyrillic no placeholder of a sentence leaks onto the page",
    !(await text(page, "#app")).includes("{") && !(await text(page, "footer:not(.notes)")).includes("{"));
  await page.click("#script-toggle");
  check("the script button returns to Latin, also when the address carried a script, and remembers the choice",
    (await text(page, "h1")) === "Veštačka inteligencija i zanimanja u Srbiji" && (await page.evaluate(() => location.search)) === "?script=lat" &&
    (await page.evaluate(() => localStorage.getItem("serbiajobs.script"))) === "lat");

  await open(page, "index.html");
  await page.keyboard.press("/");
  check("/ moves the focus to the search box", await page.evaluate(() => document.activeElement.id === "search"));
  await page.keyboard.type("PROGRAMER");
  await page.waitForFunction(() => document.getElementById("results").innerText.includes("2512"));
  const found = await text(page, "#results");
  check("the search finds a name in any script and without diacritics, and shows the synonym that matched",
    found.includes("2514") && found.includes("Programeri aplikacija") && found.includes("2512 · ILO") &&
    found.includes("› Programer"), found);
  // I1: the input is the combobox of the list — expanded while results are shown, naming the active
  // option, and the option the arrows move is the one aria-selected.
  const combo = () => page.evaluate(() => {
    const input = document.getElementById("search");
    return { expanded: input.getAttribute("aria-expanded"), active: input.getAttribute("aria-activedescendant"),
      selected: [...document.querySelectorAll("#results li")].filter((li) => li.dataset.code).map((li) => li.getAttribute("aria-selected")) };
  });
  const atOpen = await combo();
  check("the open list is the search combobox's: expanded, its first option named and selected (I1)",
    atOpen.expanded === "true" && atOpen.active === "result-0" && atOpen.selected[0] === "true", JSON.stringify(atOpen));
  await page.keyboard.press("ArrowDown");
  const second = await combo();
  await page.keyboard.press("ArrowDown");
  const third = await combo();
  check("aria-activedescendant follows the active option through two ArrowDown presses (I1)",
    second.active === "result-1" && third.active === "result-2" && third.selected[2] === "true",
    JSON.stringify([second, third]));
  await page.keyboard.press("Enter");
  // The render that follows the hashchange replaces the page: wait for it, or the steps below
  // type into an input that is about to be taken out of the DOM.
  await page.waitForFunction(() => location.hash.length > 2 && document.getElementById("results").hidden &&
    document.querySelector(".column .entry") !== null);
  check("Enter opens the first result and closes the list", (await hash(page)) !== "" && !(await page.locator("#results").isVisible()), await hash(page));
  const closed = await combo();
  check("with the list closed the combobox says so and names no option (I1)",
    closed.expanded === "false" && closed.active === null, JSON.stringify(closed));
  // N1: the listbox speaks for the combobox while it stands, even when it holds only the sentence.
  await page.keyboard.press("/");
  await page.keyboard.type("zzzzqqqq");
  await page.waitForFunction(() => !document.getElementById("results").hidden &&
    document.getElementById("results").innerText.includes("Ništa ne odgovara."));
  const empty = await combo();
  check("a query with no results shows the sentence and the combobox says expanded (N1)",
    empty.expanded === "true" && empty.active === null, JSON.stringify(empty));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.getElementById("results").hidden);
  const afterEmpty = await combo();
  check("with the list hidden again the combobox says collapsed and names no option (N1)",
    afterEmpty.expanded === "false" && afterEmpty.active === null, JSON.stringify(afterEmpty));

  // Every hit is a ruled row with the name, the code and the ILO score; "konobar" is found in both scripts.
  await open(page, "index.html");
  await page.keyboard.press("/");
  await page.keyboard.type("konobar");
  await page.waitForFunction(() => !document.getElementById("results").hidden);
  const konobar = await text(page, "#results");
  check("the search finds konobar and shows its code and ILO score",
    konobar.includes("5131") && konobar.includes("ILO"), konobar);
  // The option carries its own click (I1): no button sits inside it, so the click lands on the li.
  await page.click("#results li[data-code] >> nth=0");
  await page.waitForFunction(() => location.hash.length > 2 && document.getElementById("results").hidden);
  check("a click on an option itself opens it, with no button inside the option", true, await hash(page));
  await open(page, "index.html?script=cyr");
  await page.keyboard.press("/");
  await page.keyboard.type(toCyrillic("konobar"));  // Cyrillic is generated, never typed by hand
  await page.waitForFunction(() => !document.getElementById("results").hidden);
  check("the search finds konobar in the Cyrillic script", (await page.locator("#results li:not(.empty)").count()) >= 1);

  await open(page, "index.html#/2512");
  const entry = await text(page, ".column .entry");
  check("#/2512 opens the entry of the occupation: both scores with their marks, the wage with RZS, the share button and the page",
    (await page.locator(".column .entry").count()) === 1 && (await page.locator(".finding").count()) === 0 &&
    (await page.locator('.column .entry .src[data-source="ilo"]').count()) === 1 &&
    (await page.locator('.column .entry .src[data-source="model"]').count()) === 1 &&
    (await page.locator('.column .entry .src[data-source="rzs"]').count()) === 1 &&
    ["Izloženost po ILO-u", "Ocena modela", "RZS", "Podeli", "Nazad na podgrupu"].every((word) => entry.includes(word)) &&
    (await page.locator('.column a[href="z/2512.html"]').count()) === 1, entry);
  check("behind the entry the table of the sub-major group stands, with the open occupation's row marked",
    (await text(page, "#panel caption")).startsWith("Tabela 1.25.") &&
    (await page.locator('#panel tr.is-selected[data-code="2512"]').count()) === 1);
  // Missing check (5): behind an occupation the chart keeps the number of its sub-major group.
  check("behind an occupation the chart's caption is Grafikon 1.<sub-major>",
    (await text(page, ".ptitle")).startsWith("Grafikon 1.25."), await text(page, ".ptitle"));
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

  // From a level with a finding into an occupation: the entry replaces the finding, which has no
  // lead to roll (F11) — the stale tween query must leave nothing behind on the page.
  await open(page, "index.html#/25");
  await page.click("#panel .name >> nth=0");
  await page.waitForFunction(() => location.hash.length === 6 && document.querySelector(".column .entry") !== null);
  check("opening an occupation from a level with a finding leaves no tween of the lead behind (the entry has none)",
    await page.evaluate(() => document.querySelector(".is-tweened") === null), await hash(page));

  await page.click("#open-method");
  await page.waitForFunction(() => !document.getElementById("method").hidden);
  const method = await text(page, "#method");
  check("the method section explains the three labels, the coverage, the model and what a score does not mean",
    ["RZS", "ILO", "model", "ne pokriva Kosovo i Metohiju", "Nije predviđanje", "Gmyrek, P."].every((word) => method.includes(word)));
  check("the button says the method section is open", (await page.locator("#open-method").getAttribute("aria-expanded")) === "true");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.getElementById("method").hidden);
  check("Esc hides the method section and the button says so",
    (await page.locator("#open-method").getAttribute("aria-expanded")) === "false");

  // The mark inside a tile belongs to itself: clicking it, or pressing Enter on it, opens the note
  // of the source and never the tile.
  await open(page, "index.html");
  await page.click(".tile-label .src >> nth=0");
  await page.waitForFunction(() => !document.getElementById("source-note").hidden);
  check("clicking a tile's mark opens the note and leaves the tile closed",
    (await hash(page)) === "" && (await text(page, "#source-note")).length > 0);
  await page.click(".tile-label .src >> nth=0");
  await page.waitForFunction(() => document.getElementById("source-note").hidden);
  await page.focus(".tile-label .src >> nth=0");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.getElementById("source-note").hidden);
  check("Enter on a focused tile mark opens the note and leaves the tile closed", (await hash(page)) === "");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.getElementById("source-note").hidden);

  // Moving the pointer from a tile onto one of its marks hides the tile's tooltip, so a note can be read.
  const tileBox = await page.locator(".tile").nth(1).boundingBox();
  await page.mouse.move(tileBox.x + tileBox.width / 2, tileBox.y + tileBox.height / 2);
  await page.waitForFunction(() => !document.querySelector("#map .tooltip").hidden);
  const markBox = await page.locator(".tile").nth(1).locator(".src").first().boundingBox();
  await page.mouse.move(markBox.x + markBox.width / 2, markBox.y + markBox.height / 2);
  check("moving the pointer from a tile onto its source mark hides the tile's tooltip",
    await page.evaluate(() => document.querySelector("#map .tooltip").hidden));

  // A tooltip that is open at the moment of navigation must not survive it: the keyboard path opens a
  // tile with Enter while its tooltip shows, and no pointer ever leaves the tile to clear it. The
  // wait is on the rendered level, not on the hash, which changes a task before the page reacts.
  await open(page, "index.html");
  await page.locator(".tile").nth(1).focus();
  const openBox = await page.locator(".tile").nth(1).boundingBox();
  await page.mouse.move(openBox.x + openBox.width / 2, openBox.y + openBox.height / 2);
  await page.waitForFunction(() => !document.querySelector("#map .tooltip").hidden);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.hash === "#/2" && document.querySelector("#panel .sheet") !== null);
  // No fixed wait (F10): the frames after the render settle the browser's synthetic re-dispatch,
  // so two painted frames are the condition the state below relies on.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const tipState = await page.evaluate(() => {
    const tip = document.querySelector("#map .tooltip");
    return tip ? (tip.hidden ? "hidden" : `shown: ${tip.textContent.slice(0, 24)}`) : "no tooltip";
  });
  check("opening a tile with Enter while its tooltip shows leaves no tooltip over the new level",
    tipState === "hidden", tipState);
  await open(page, "index.html");  // the strip checks below assume the whole map

  // A strip exists only for a member whose employed is not published; a group without a score in the
  // layer is a regular rectangle and says its employed.
  check("at the whole map no tile is a strip and the group without a score still says its employed",
    (await page.locator(".tile.strip").count()) === 0 &&
    (await page.locator(".tile[aria-label*='Vojna zanimanja']").getAttribute("aria-label")).includes("20.300 zaposlenih"));
  await open(page, "index.html#/9");
  check("a sub-major group without published employed is the strip with nije objavljeno",
    (await page.locator(".tile.strip").count()) === 1 &&
    (await page.locator(".tile.strip").getAttribute("aria-label")).endsWith("nije objavljeno"));

  // The note on a source: it opens beside the mark and closes when the mark is tapped again.
  await open(page, "index.html");
  await bringIntoView(page, ".sheet .src[data-source='rzs']");
  await page.click(".sheet .src[data-source='rzs']");
  await page.waitForFunction(() => !document.getElementById("source-note").hidden);
  const noteText = await text(page, "#source-note");
  check("the note on a source opens beside the mark and tells the years of the data",
    noteText.includes("Ankete o radnoj snazi za 2025") && noteText.includes("Istraživanja o strukturi zarada za 2022") &&
    (await page.locator(".sheet .src[data-source='rzs']").first().getAttribute("aria-expanded")) === "true", noteText);
  await page.click(".sheet .src[data-source='rzs']");
  await page.waitForFunction(() => document.getElementById("source-note").hidden);
  check("tapping the same mark again closes the note", true);

  // M4: the note belongs to the mark's one place — a scroll of the window closes it, a resize only
  // when the width changes (a phone's address bar changes the height alone).
  await bringIntoView(page, ".sheet .src[data-source='rzs']");
  await page.click(".sheet .src[data-source='rzs']");
  await page.waitForFunction(() => !document.getElementById("source-note").hidden);
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(() => document.getElementById("source-note").hidden);
  check("a scroll of the window closes the note about a source (M4)", true);
  await bringIntoView(page, ".sheet .src[data-source='rzs']");
  await page.click(".sheet .src[data-source='rzs']");
  await page.waitForFunction(() => !document.getElementById("source-note").hidden);
  const box = await page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight }));
  await page.setViewportSize({ width: box.w, height: box.h + 120 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const keptOpen = await page.evaluate(() => !document.getElementById("source-note").hidden);
  await page.setViewportSize({ width: box.w - 120, height: box.h + 120 });
  await page.waitForFunction(() => document.getElementById("source-note").hidden);
  check("a resize that changes only the height keeps the note open; a change of the width closes it (M4)",
    keptOpen, `kept open after the height change: ${keptOpen}`);

  // M5: with the focus in the search and an empty query, Escape goes on to the document's order —
  // the note first; with a query it clears the query as before.
  await bringIntoView(page, ".sheet .src[data-source='rzs']");
  await page.click(".sheet .src[data-source='rzs']");
  await page.waitForFunction(() => !document.getElementById("source-note").hidden);
  await page.keyboard.press("/");
  check("/ moves the focus to the search box", await page.evaluate(() => document.activeElement.id === "search"));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.getElementById("source-note").hidden);
  check("Escape in an empty search closes an open note: the document's order goes on (M5)", true);
  await page.keyboard.type("konobar");
  await page.waitForFunction(() => !document.getElementById("results").hidden);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.getElementById("search").value === "" && document.getElementById("results").hidden);
  check("Escape with a query clears the query and closes the list", true);

  // The first viewport at 1440 × 900 and the fonts of the site.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "index.html");
  const inView = async (selector) => {
    const box = await page.locator(selector).first().boundingBox();
    return box && box.y >= 0 && box.y + box.height <= 900 && box.x >= 0 && box.x + box.width <= 1440;
  };
  check("the first viewport at 1440 × 900 holds the title, the finding, the search, the legend, the chart and the sources",
    await inView("#app h1") && await inView(".finding") && await inView("#search") &&
    await inView(".legend") && await inView("#map") && await inView(".sources"));
  check("a source mark's box encloses its glyphs, in the legend and in the finding",
    (await page.evaluate(() => document.querySelector(".legend-row .src").getBoundingClientRect().height)) >= 12 &&
    (await page.evaluate(() => document.querySelector(".finding .fig .src").getBoundingClientRect().height)) >= 12);
  // The controller's resolution: at a sub-major group (and behind an occupation) the table of
  // occupations is the content, so it stands before the sources and opens inside the first viewport;
  // the whole map and a major group keep the sources right under the chart's note.
  await open(page, "index.html#/43");
  const tableTop = await page.locator("#panel caption").boundingBox();
  check("at #/43 the table of occupations begins inside the first viewport at 1440 × 900",
    tableTop !== null && tableTop.y >= 0 && tableTop.y < 900, String(tableTop && Math.round(tableTop.y)));
  await open(page, "index.html#/4");
  const sourcesTop = await page.locator(".sources").boundingBox();
  check("at #/4 the sources block still begins inside the first viewport",
    sourcesTop !== null && sourcesTop.y >= 0 && sourcesTop.y < 900, String(sourcesTop && Math.round(sourcesTop.y)));
  await open(page, "index.html#/4311");
  check("behind an occupation the table of the sub-major group also stands before the sources",
    await page.evaluate(() => {
      const figure = document.querySelector("section.figure");
      const panel = figure.querySelector("#panel");
      const sources = figure.querySelector(".sources");
      return panel && sources && (panel.compareDocumentPosition(sources) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }));
  const foreign = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(ORIGIN) && !request.url().startsWith("data:")) foreign.push(request.url());
  });
  await page.reload({ waitUntil: "networkidle" });
  check("the fonts come from the site and are used", await page.evaluate(() => document.fonts.check('16px "PT Serif"')) &&
    await page.evaluate(() => document.fonts.check('700 16px "PT Sans Narrow"')) && foreign.length === 0,
    foreign.join(" | "));
  const footer = await text(page, "footer:not(.notes)");
  check("the footer names the sources and the attributions",
    ["Republički zavod za statistiku", "lfsa_egai2d", "© Eurostat", "ILO", "CC BY 4.0", "karpathy/jobs", "d3", "MIT"].every((word) => footer.includes(word)));

  const own = [];  // the requests of one page at a time
  page.on("request", (request) => own.push(request.url()));
  await page.goto(`${ORIGIN}/z/2512.html`, { waitUntil: "networkidle" });
  const staticSkipped = await headingOrder(page);
  if (staticSkipped) headingProblems.push(`z/2512.html: ${staticSkipped}`);
  check("the static page has the title and the description, links to the map, and no button of a script",
    (await page.title()).endsWith("— AI i zanimanja u Srbiji") &&
    (await page.locator('meta[name="description"]').getAttribute("content")).includes("Izloženost po ILO-u") &&
    (await page.locator('a[href="../index.html#/2512"]').count()) === 1 &&
    (await page.locator("button").count()) === 0, await page.title());
  check("the page of an occupation requests nothing from another host",
    own.every((url) => url.startsWith(ORIGIN) || url.startsWith("data:")), own.join(" | "));
  const unmarked = !(await text(page, ".facts")).includes("manje pouzdano");  // still the page of 2512
  const first = own.slice();  // the requests of z/2512.html, kept for the check on the fonts
  own.length = 0;
  await page.goto(`${ORIGIN}/z/6111.html`, { waitUntil: "networkidle" });
  check("the static page marks that wage, and the page of an occupation of another group does not",
    (await text(page, ".facts")).includes("manje pouzdano") && unmarked);
  check("the static page takes its world from the site: the stylesheets and the fonts among its own requests, and nothing from another host",
    first.some((url) => url.endsWith("/fonts.css")) && first.some((url) => url.endsWith("/style.css")) &&
    first.some((url) => url.includes("pt-serif-regular-cyr.woff2")) && first.some((url) => url.includes(".woff2")) &&
    own.every((url) => url.startsWith(ORIGIN) || url.startsWith("data:")), own.join(" | "));

  const phone = await browser.newPage({ viewport: { width: 360, height: 740 } });
  watch(phone);
  await open(phone, "index.html#/2512");
  const map = await phone.locator("#map").boundingBox();
  const cardBox = await phone.locator(".column .entry").boundingBox();
  check("at 360 pixels the entry comes before the chart and nothing scrolls sideways",
    map.width <= 360 && cardBox.y + cardBox.height <= map.y && (await phone.evaluate(() => document.documentElement.scrollWidth)) <= 360,
    `map ${map.width}×${map.height}, card y ${cardBox.y}`);
  await phone.setViewportSize({ width: 390, height: 800 });
  await open(phone, "index.html");
  check("the page fits 390 px", (await phone.evaluate(() => document.documentElement.scrollWidth)) <= 390,
    String(await phone.evaluate(() => document.documentElement.scrollWidth)));

  // ---- Task 5: responsive, motion and accessibility (D10–D12; defects 1–5; carried A–C; the 2560 measure) ----

  const WIDTHS = [
    [360, 740], [390, 844], [414, 896], [768, 1024], [1024, 768], [1180, 900],
    [1280, 900], [1440, 900], [1600, 900], [2560, 1040],
  ];
  const SWEEP_PAGES = [
    ["index.html", "root"], ["index.html#/2", "group"], ["index.html#/1", "group"],
    ["index.html#/5", "group"], ["index.html#/13", "submajor"], ["index.html#/33", "submajor"],
    ["index.html#/96", "submajor"], ["index.html#/43", "submajor"], ["index.html#/2512", "occupation"],
  ];

  // Everything outside the chart whose right edge crosses the viewport.
  const beyondRight = (scope) => scope.evaluate(() => {
    const vw = window.innerWidth, bad = [];
    const name = (el) => (typeof el.className === "string" ? el.className : el.className?.baseVal ?? "");
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest("#map")) continue;  // the chart may use its whole box
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.right > vw + 0.5)
        bad.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${name(el)}@${Math.round(r.right)}`);
    }
    return bad.slice(0, 4);
  });

  // Every tile label sits inside its own box, part by part (A3; defect 4): the container and each
  // child — the name and the figures — hold their own content, and the name ends above the figures.
  // The container alone can pass while a squeezed child clips (the flex children used to shrink),
  // so each part is measured on its own.
  const tileLabelsFit = (scope) => scope.evaluate(() => {
    const bad = [];
    const over = (el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
    for (const g of document.querySelectorAll("g.tile")) {
      const label = g.querySelector(".tile-label");
      if (!label) continue;
      const box = label.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;  // no label: the tile is too small, as today
      const name = g.querySelector(".tile-name"), figs = g.querySelector(".tile-figures");
      for (const [part, el] of [["label", label], ["name", name], ["figures", figs]]) {
        if (el && over(el))
          bad.push(`"${(g.getAttribute("aria-label") ?? "").slice(0, 14)}" ${part} ${el.scrollWidth}x${el.scrollHeight} over ${el.clientWidth}x${el.clientHeight}`);
      }
      if (name && figs) {
        const nb = name.getBoundingClientRect(), ft = figs.getBoundingClientRect();
        if (nb.bottom > ft.top + 1)
          bad.push(`"${(g.getAttribute("aria-label") ?? "").slice(0, 14)}" name bottom ${Math.round(nb.bottom)} under figures top ${Math.round(ft.top)}`);
      }
    }
    return bad.slice(0, 3);
  });

  // The switch of the script offers the other script, written in that other script (fix round B1):
  // "Ćirilica" in Cyrillic letters on the Latin page, "Latinica" in Latin letters on the Cyrillic
  // page, and the lang attribute follows the letters.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "index.html");
  const offer = await page.evaluate(() => {
    const b = document.getElementById("script-toggle");
    return { text: b.textContent, lang: b.getAttribute("lang") };
  });
  check("on the Latin page the switch offers Ćirilica, written in Cyrillic, with lang=sr-Cyrl",
    offer.text === toCyrillic("Ćirilica") && offer.lang === "sr-Cyrl", JSON.stringify(offer));
  await page.click("#script-toggle");
  await page.waitForFunction(() => document.documentElement.lang === "sr-Cyrl", null, { timeout: 8000 }).catch(() => {});
  const turned = await page.evaluate(() => {
    const b = document.getElementById("script-toggle");
    return { text: b.textContent, lang: b.getAttribute("lang"), search: location.search, h1: document.querySelector("h1").textContent };
  });
  check("after the click the page reads in Cyrillic and the switch now offers Latinica, written in Latin",
    turned.text === "Latinica" && turned.lang === "sr-Latn" && turned.search === "?script=cyr" &&
    turned.h1 === toCyrillic("Veštačka inteligencija i zanimanja u Srbiji"), JSON.stringify(turned));
  await open(page, "index.html?script=cyr");
  const offerCyr = await page.evaluate(() => {
    const b = document.getElementById("script-toggle");
    return { text: b.textContent, lang: b.getAttribute("lang") };
  });
  check("on the Cyrillic page the switch offers Latinica, written in Latin, with lang=sr-Latn",
    offerCyr.text === "Latinica" && offerCyr.lang === "sr-Latn", JSON.stringify(offerCyr));
  await page.click("#script-toggle");
  await page.waitForFunction(() => document.documentElement.lang === "sr-Latn", null, { timeout: 8000 }).catch(() => {});
  const back = await page.evaluate(() => location.search);
  check("after the click on the Cyrillic page the address carries script=lat", back === "?script=lat", back);
  await open(page, "index.html");  // back to Latin for everything below

  // The placeholder of the search fits its box on a phone, in both scripts (fix round B3).
  for (const [width, path] of [[360, "index.html"], [390, "index.html"], [414, "index.html"], [360, "index.html?script=cyr"]]) {
    await page.setViewportSize({ width, height: 740 });
    await open(page, path);
    const fits = await page.evaluate(() => {
      const input = document.getElementById("search");
      const c = document.createElement("canvas").getContext("2d");
      c.font = getComputedStyle(input).font;
      return { text: c.measureText(input.placeholder).width, box: input.getBoundingClientRect().width, ph: input.placeholder };
    });
    check(`the search placeholder fits its ${width} px box${path.includes("cyr") ? " in Cyrillic" : ""}`,
      fits.text <= fits.box + 0.5, `"${fits.ph}" measured ${fits.text.toFixed(0)} in ${fits.box.toFixed(0)}`);
  }

  // The tiles of a phone keep their names (fix round B2): a label steps down, turns its figures or
  // keeps the name alone, but a decent tile is not left nameless. F2: the taller phone chart holds
  // for the whole phone range, so the whole range 360–430 px names as many tiles as 360 does (A5).
  // At 360 the honest floor is 7 of 10 (A5, lowered with the measured reason): the unnamed three
  // are width-bound, and a taller chart (tried at 1.4 × the width) names none of them — "Rukovaoci"
  // sits on a 78 px tile whose line holds neither "Rukovaoci…" (74 real px + the 12 px insets in a
  // 66 px line) nor a lone ellipsis (A4 forbids it); the "Rukovođenje" tile is 35 px wide for a 95
  // px word; "Vojna zanimanja" is a 12 px sliver. From 390 px the tiles have the width and 8 hold.
  for (const [width, height, path, minimum] of [
    [360, 740, "index.html", 7], [360, 740, "index.html#/2", 5],
    [390, 844, "index.html", 8], [390, 844, "index.html#/2", 5],
    [400, 850, "index.html", 8], [400, 850, "index.html#/2", 5],
    [414, 896, "index.html", 8], [414, 896, "index.html#/2", 5],
    [430, 932, "index.html", 8], [430, 932, "index.html#/2", 5],
  ]) {
    await page.setViewportSize({ width, height });
    await open(page, path);
    const named = await page.evaluate(() => {
      let n = 0, boxes = 0;
      for (const g of document.querySelectorAll("g.tile")) {
        const label = g.querySelector(".tile-label");
        if (!label || !label.getBoundingClientRect().width) continue;
        boxes++;
        if (label.querySelector(".tile-name")?.textContent.trim()) n++;
      }
      return { n, boxes };
    });
    check(`at ${width} on ${path} at least ${minimum} tiles carry a name`, named.n >= minimum,
      `${named.n} named, ${named.boxes} with a label box`);
  }

  // One page margin on both sides of every block of the list (defect 1), as a function of its page.
  const marginProblems = (scope) => scope.evaluate(() => {
    const vw = window.innerWidth;
    const margin = parseFloat(getComputedStyle(document.querySelector(".running")).marginLeft);
    const bad = [];
    for (const sel of [".finding", ".entry", ".find", ".legend", ".figure .crumbs", "#map", ".chart-note", ".sources", ".counts", "#panel"]) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (Math.abs(r.left - margin) > 0.75) bad.push(`${sel} left ${Math.round(r.left)} ≠ ${margin}`);
      if (Math.abs(vw - r.right - margin) > 0.75) bad.push(`${sel} right ${Math.round(vw - r.right)} ≠ ${margin}`);
    }
    return bad;
  });

  // The sweep: every width of the list, the whole map, two major groups, a sub-major group and an
  // occupation, all three layers: one margin on both sides (defect 1), nothing sideways, the sheet
  // inside its box (carried C), every tile label inside its tile (defect 4).
  for (const [width, height] of WIDTHS) {
    await page.setViewportSize({ width, height });
    for (const [path, level] of SWEEP_PAGES) {
      await open(page, path);
      const problems = [];
      for (const layer of ["ilo", "model", "wage"]) {
        if (layer !== "ilo") { await page.click(`[data-layer='${layer}']`); await waitLayer(page, layer); }
        const { scroll, inner } = await page.evaluate(() =>
          ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
        if (scroll !== inner) problems.push(`${layer}: scrollWidth ${scroll} ≠ ${inner}`);
        const over = await beyondRight(page);
        if (over.length) problems.push(`${layer}: past the right edge ${over.join(",")}`);
        const panelOver = await page.evaluate(() => {
          const p = document.getElementById("panel");
          return p ? p.scrollWidth - p.clientWidth : 0;
        });
        if (panelOver > 0) problems.push(`${layer}: the sheet overflows its box by ${panelOver}px`);
        const tiles = await tileLabelsFit(page);
        if (tiles.length) problems.push(`${layer} labels: ${tiles.join(" | ")}`);
      }
      await page.click("[data-layer='ilo']");
      await waitLayer(page, "ilo");
      check(`at ${width} × ${height} on ${path}: nothing scrolls sideways, the sheet fits its box, every tile label sits in its tile (ilo, model, wage)`,
        problems.length === 0, problems.join(" | "));

      if (width <= 1179) {  // one column: one page margin on both sides (defect 1)
        const bad = await marginProblems(page);
        check(`at ${width} × ${height} on ${path}: every block keeps one page margin on both sides`,
          bad.length === 0, bad.join(" | "));
      }

      if (width === 2560) {  // the measure of very wide screens: one centred column of about 1800 px
        const edges = await page.evaluate(() => {
          const sels = [".running", ".title", ".subtitle", ".folio", ".notes", "footer:not(.notes)"];
          const lefts = sels.map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left));
          const rights = sels.map((s) => Math.round(document.querySelector(s).getBoundingClientRect().right));
          return { lefts, rights, vw: window.innerWidth };
        });
        check("at 2560 the top-level blocks share one centred measure, at least 300 px from each edge",
          new Set(edges.lefts).size === 1 && new Set(edges.rights).size === 1 &&
          edges.lefts[0] >= 300 && edges.vw - edges.rights[0] >= 300, JSON.stringify(edges));
      }
      if (width === 1600) {
        const edges = await page.evaluate(() => {
          const sels = [".running", ".title", ".subtitle", ".folio", ".notes", "footer:not(.notes)"];
          const margin = parseFloat(getComputedStyle(document.querySelector(".running")).marginLeft);
          const bad = [];
          for (const s of sels) {
            const r = document.querySelector(s).getBoundingClientRect();
            if (Math.abs(r.left - margin) > 1 || Math.abs(window.innerWidth - r.right - margin) > 1) bad.push(s);
          }
          return bad;
        });
        check("at 1600 the top-level blocks keep the paper margin, unmoved by the wide measure",
          edges.length === 0, edges.join(" | "));
      }

      if (width === 360 || width === 1024) {  // carried A: the visual order is the DOM order, per level
        const found = await page.evaluate(() => {
          const top = (sel) => document.querySelector(sel)?.getBoundingClientRect().top ?? null;
          const fig = document.querySelector("section.figure");
          const panel = fig?.querySelector("#panel"), sources = fig?.querySelector(".sources");
          return {
            map: top("#map"), note: top(".chart-note"), sources: top(".sources"),
            counts: top(".counts"), panel: top("#panel"),
            domPanelFirst: Boolean(panel && sources && (panel.compareDocumentPosition(sources) & Node.DOCUMENT_POSITION_FOLLOWING)),
          };
        });
        const tableFirst = level === "submajor" || level === "occupation";
        const seq = tableFirst
          ? ["map", "note", "panel", "sources", "counts"]
          : ["map", "note", "sources", "counts", "panel"];
        const ordered = seq.every((part, k) => k === 0 || (found[part] !== null && found[seq[k - 1]] !== null && found[part] >= found[seq[k - 1]]));
        check(`at ${width} on ${path}: the blocks under the chart stand in the DOM order (${seq.join(" → ")})`,
          ordered && found.domPanelFirst === tableFirst, JSON.stringify(found));
      }

      if ((width === 360 || width === 1024) && level !== "root") {  // defect 2: the way back clears the legend
        const gap = await page.evaluate(() => {
          const legend = document.querySelector(".legend")?.getBoundingClientRect();
          const crumbs = document.querySelector(".figure .crumbs")?.getBoundingClientRect();
          const ptitle = document.querySelector(".ptitle")?.getBoundingClientRect();
          if (!legend || !crumbs || !ptitle) return null;
          return { gap: crumbs.top - legend.bottom, caption: ptitle.top - crumbs.bottom };
        });
        check(`at ${width} on ${path}: the way back sits at least 24 px under the legend, the caption after it`,
          gap !== null && gap.gap >= 24 && gap.caption >= -1, JSON.stringify(gap));
      }
    }

    if (width === 360) {  // the static page at a phone
      await page.goto(`${ORIGIN}/z/2512.html`, { waitUntil: "networkidle" });
      const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
      const over = await beyondRight(page);
      check("z/2512.html at 360: nothing scrolls sideways and no block crosses the right edge",
        scroll === 360 && over.length === 0, `scrollWidth ${scroll}; ${over.join(",")}`);
    }

    if (width === 360 || width === 390 || width === 414) {  // defect 3: the legend rows on a phone
      await open(page, "index.html");
      const rows = await page.evaluate(() => {
        const out = [];
        for (const row of document.querySelectorAll(".legend-row")) {
          const m = row.querySelector(".src").getBoundingClientRect();
          const n = row.querySelector(".legend-name").getBoundingClientRect();
          const e = row.querySelector(".ends").getBoundingClientRect();
          const shares = (m.top < e.bottom - 2 && m.bottom > e.top + 2) || (m.top < n.bottom - 2 && m.bottom > n.top + 2);
          out.push({ height: Math.round(row.getBoundingClientRect().height), shares });
        }
        return out;
      });
      check(`at ${width} a legend row takes at most two lines and its mark shares a line with the range or the name`,
        rows.length === 3 && rows.every((row) => row.height <= 72 && row.shares), JSON.stringify(rows));
    }

    if (width <= 599) {  // defect 5: the running head on a phone
      await open(page, "index.html");
      const head = await page.evaluate(() => {
        const el = document.querySelector(".running");
        const r = el.getBoundingClientRect();
        const line = parseFloat(getComputedStyle(el).lineHeight) || 18;
        const lines = Math.round((r.height - 8) / line);
        const starters = [];
        for (const part of [el.querySelector(":scope > span"), ...el.querySelectorAll(".r > *")]) {
          const b = part.getBoundingClientRect();
          if (b.width && b.x <= r.left + 2) {
            const before = getComputedStyle(part, "::before").content;
            if (before && before !== "none" && before !== "normal") starters.push(`${part.tagName}:${before}`);
          }
        }
        return { lines, starters, order: (() => {
          const year = document.querySelector(".running .year").getBoundingClientRect();
          const repo = document.querySelector(".running #repo").getBoundingClientRect();
          return year.y < repo.y || (Math.abs(year.y - repo.y) < 8 && year.x < repo.x);
        })() };
      });
      check(`at ${width} the running head takes at most two lines, no line begins with a separator, the date before GitHub`,
        head.lines <= 2 && head.starters.length === 0 && head.order, JSON.stringify(head));
    }
  }

  // The same layout in Cyrillic (fix round A4): the tile fit — part by part since A3 — and the
  // margins, at a phone and at the desk, on the pages of the Latin sweep. The desk width of the
  // full table is in the list (F3): the ZARADA clip of the Cyrillic headings lived exactly there.
  for (const [width, height, path] of [
    [360, 740, "index.html?script=cyr"], [360, 740, "index.html#/2?script=cyr"],
    [360, 740, "index.html#/5?script=cyr"], [360, 740, "index.html#/13?script=cyr"],
    [360, 740, "index.html#/33?script=cyr"], [360, 740, "index.html#/96?script=cyr"],
    [1440, 900, "index.html?script=cyr"], [1440, 900, "index.html#/2?script=cyr"],
    [1440, 900, "index.html#/5?script=cyr"], [1440, 900, "index.html#/13?script=cyr"],
    [1440, 900, "index.html#/33?script=cyr"], [1440, 900, "index.html#/96?script=cyr"],
  ]) {
    await page.setViewportSize({ width, height });
    await open(page, path);
    const problems = [];
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
    if (scroll !== await page.evaluate(() => window.innerWidth)) problems.push(`scrollWidth ${scroll}`);
    const cyrTiles = await tileLabelsFit(page);
    if (cyrTiles.length) problems.push(`labels: ${cyrTiles.join(" | ")}`);
    const cyrPanel = await page.evaluate(() => {
      const p = document.getElementById("panel");
      return p ? p.scrollWidth - p.clientWidth : 0;
    });
    if (cyrPanel > 0) problems.push(`the sheet overflows its box by ${cyrPanel}px`);
    if (width <= 1179) {
      const bad = await marginProblems(page);
      if (bad.length) problems.push(bad.join(" | "));
    }
    check(`at ${width} × ${height} in Cyrillic on ${path}: nothing scrolls sideways, every tile label sits in its tile, the sheet fits its box${width <= 1179 ? ", one margin on both sides" : ""}`,
      problems.length === 0, problems.join(" | "));
  }

  // The first viewport (the composition contract, D12): the running head, the title, the finding,
  // the search, the legend and the chart above the fold; the sources may close it where they fit.
  const firstViewport = async (width, height, sels, label) => {
    await page.setViewportSize({ width, height });
    await open(page, "index.html");
    const bad = await page.evaluate((selectors) => {
      const out = [];
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        const r = el?.getBoundingClientRect();
        if (!r || r.width === 0) { out.push(`${sel} missing`); continue; }
        if (r.bottom > window.innerHeight + 0.5 || r.top < -0.5)
          out.push(`${sel} bottom ${Math.round(r.bottom)} of ${window.innerHeight}`);
      }
      return out;
    }, sels);
    check(`the first viewport at ${width} × ${height} holds ${label}`, bad.length === 0, bad.join(" | "));
  };
  const SIX = [".running", "#app h1", ".finding", ".find", ".legend", "#map"];
  await firstViewport(1280, 900, SIX, "the running head, the title, the finding, the search, the legend and the chart");
  await firstViewport(1440, 900, [...SIX, ".sources"], "the six and the sources");
  await firstViewport(1600, 900, SIX, "the running head, the title, the finding, the search, the legend and the chart");
  await firstViewport(2560, 1040, SIX, "the running head, the title, the finding, the search, the legend and the chart");
  await firstViewport(1280, 720, SIX, "the six of the first viewport on a small laptop");
  await firstViewport(1440, 790, SIX, "the six of the first viewport on a small laptop");
  await firstViewport(360, 740, ["#app h1", ".finding", ".find"], "the title, the finding and the search above the fold at 360");
  await firstViewport(390, 844, ["#app h1", ".finding", ".find"], "the title, the finding and the search above the fold at 390");

  // The desk pin of defect 4: at 1440 × 900 the labels are exactly what the fit prescribes, and
  // the tiles where the sketch's own sizes fit keep those sizes unchanged.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "index.html");
  const deskFit = await page.evaluate(async () => {
    const { fitLabel } = await import("./js/treemap.js");
    const bad = [];
    let keptBase = 0, seen = 0;
    for (const g of document.querySelectorAll("g.tile")) {
      const name = g.querySelector(".tile-name");
      const rect = g.querySelector("rect");
      const label = g.querySelector(".tile-label");
      if (!name || !rect || !label) continue;
      const box = label.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      seen++;
      const w = rect.width.baseVal.value, h = rect.height.baseVal.value;
      const figs = [...label.querySelectorAll(".tile-fig")].map((f) => ({
        text: f.querySelector(".fig")?.childNodes[0].textContent ?? "",
        mark: f.querySelector(".src")?.dataset.source ?? "rzs",
      }));
      const fit = fitLabel(w, h, name.textContent, figs);
      const shownName = parseFloat(name.style.fontSize);
      const shownFig = parseFloat(g.querySelector(".tile-fig")?.style.fontSize ?? "0");
      if (Math.abs(shownName - fit.nameSize) > 0.06 || Math.abs(shownFig - fit.figSize) > 0.06)
        bad.push(`${name.textContent.slice(0, 10)}: ${shownName}/${shownFig} ≠ ${fit.nameSize}/${fit.figSize}`);
      const base = Math.max(12, Math.min(26, 0.0526 * Math.sqrt(w * h)));
      if (Math.abs(shownName - base) < 0.06) keptBase++;
    }
    return { bad, keptBase, seen };
  });
  check("at 1440 × 900 every label is the fit's own sizes, and at least 8 tiles keep the sketch's sizes",
    deskFit.bad.length === 0 && deskFit.keptBase >= 8,
    `${deskFit.bad.join(" | ")} (${deskFit.keptBase} of ${deskFit.seen} at the sketch's size)`);

  // G3: the chart's first tile keeps both its figures at the measured gap, with nothing clipped.
  const firstTile = await page.evaluate(() => {
    const g = document.querySelector("g.tile");
    const figs = [...g.querySelectorAll(".tile-fig")].map((f) => f.textContent.trim());
    const label = g.querySelector(".tile-label");
    return {
      figs,
      clean: label.scrollHeight <= label.clientHeight + 1 && label.scrollWidth <= label.clientWidth + 1,
      rect: `${Math.round(+g.querySelector("rect").getAttribute("width") * 10) / 10}x${Math.round(+g.querySelector("rect").getAttribute("height") * 10) / 10}`,
    };
  });
  check("at 1440 × 900 the chart's first tile shows both its figures, nothing clipped (G3)",
    firstTile.figs.length === 2 && firstTile.figs[0].startsWith("36") && firstTile.figs[1].startsWith("114.500") &&
    firstTile.clean,
    `${firstTile.rect} figures ${JSON.stringify(firstTile.figs)}, label clean: ${firstTile.clean}`);

  // Reduced motion (D10.4): nothing on the page takes time, and the lead never tweens.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "index.html");
  const still = await page.evaluate(() => {
    const bad = [];
    for (const sel of [".tile rect", ".finding", ".fig-lead", ".source-note", ".legend-row"]) {
      const el = document.querySelector(sel);
      if (!el) { bad.push(`${sel} missing`); continue; }
      const c = getComputedStyle(el);
      for (const prop of ["transitionDuration", "transitionDelay", "animationDuration", "animationDelay"]) {
        if (c[prop].split(",").some((part) => parseFloat(part) > 0)) bad.push(`${sel} ${prop} ${c[prop]}`);
      }
    }
    return bad;
  });
  check("with prefers-reduced-motion: reduce no transition or animation on the page takes time",
    still.length === 0, still.join(" | "));
  const reducedLead = [];
  await page.evaluate(() => { location.hash = "#/2"; });
  await page.waitForFunction(() => location.hash === "#/2" && document.querySelectorAll("#panel tr[data-code]").length === 6);
  for (let k = 0; k < 8; k++) { reducedLead.push(await page.textContent(".fig-lead")); await page.waitForTimeout(50); }
  const reducedDim = await page.evaluate(() => {
    const box = document.querySelector(".finding .fig");
    return { rolling: document.querySelector(".finding .fig.is-rolling") !== null, opacity: box ? getComputedStyle(box).opacity : "" };
  });
  check("with reduced motion the lead figure shows its final value at once, without tweening, and nothing dims (M7)",
    new Set(reducedLead).size === 1 && reducedLead[0] !== "" && !reducedDim.rolling && reducedDim.opacity === "1",
    `${reducedLead.join(" → ")}; ${JSON.stringify(reducedDim)}`);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, "index.html");  // a fresh page: the finding of the navigation above was tweened, not faded
  const timed = await page.evaluate(() => {
    const read = (sel, prop) => getComputedStyle(document.querySelector(sel))[prop];
    const one = (value) => value.split(",").map((part) => part.trim());
    return {
      fill: one(read(".tile rect", "transitionDuration")), tileIn: one(read(".tile", "animationDuration")),
      finding: one(read(".finding", "animationDuration")), note: one(read(".source-note", "transitionDuration")),
      fillDelay: one(read(".tile rect", "transitionDelay")), findingDelay: one(read(".finding", "animationDelay")),
    };
  });
  check("without the preference the durations and delays are D10's (240/180/160/120 ms, no delay)",
    timed.fill.every((v) => v === "0.24s") && timed.tileIn.every((v) => v === "0.18s") &&
    timed.finding.every((v) => v === "0.16s") && timed.note.every((v) => v === "0.12s") &&
    timed.fillDelay.every((v) => v === "0s") && timed.findingDelay.every((v) => v === "0s"), JSON.stringify(timed));

  // The keyboard: Tab from the top reaches the script switch, the search, the three layer buttons
  // (each followed by its mark) and then the rectangles, in the order of the page.
  const tabStops = async (scope, count) => {
    const seq = [];
    await scope.evaluate(() => { if (document.activeElement?.blur) document.activeElement.blur(); });
    for (let k = 0; k < count; k++) {
      await scope.keyboard.press("Tab");
      const stop = await scope.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect();
        const name = (typeof el.className === "string" ? el.className : el.className?.baseVal ?? "");
        return {
          d: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${name ? `.${name.trim().split(/\s+/).join(".")}` : ""}` +
            `${el.dataset?.layer ? `[${el.dataset.layer}]` : ""}${el.dataset?.code ? `[${el.dataset.code}]` : ""}`,
          visible: r.width > 0 && r.height > 0,
        };
      });
      if (!stop) break;
      seq.push(stop);
    }
    return seq;
  };
  const at = (seq, needle) => seq.findIndex((stop) => stop.d.includes(needle));
  for (const [width, height, path] of [[1440, 900, "index.html"], [360, 740, "index.html"], [1440, 900, "index.html#/2512"], [360, 740, "index.html#/2512"]]) {
    await page.setViewportSize({ width, height });
    await open(page, path);
    await page.reload({ waitUntil: "networkidle" });  // a fresh document: Tab starts from the top
    await page.waitForSelector(".tile");
    const seq = await tabStops(page, 44);
    const scriptAt = at(seq, "#script-toggle");
    const searchAt = at(seq, "#search");
    const layerAt = ["ilo", "model", "wage"].map((l) => at(seq, `[${l}]`));
    const firstTile = seq.findIndex((stop) => stop.d.startsWith("g.tile"));
    const lastTile = seq.map((stop) => stop.d.startsWith("g.tile")).lastIndexOf(true);
    // Inside the chart the tiles and the source marks of their labels interleave: the marks are
    // part of the tile they sit in. No other control may cut into the run of the rectangles.
    const ok =
      scriptAt >= 0 && searchAt > scriptAt &&
      layerAt.every((i) => i > searchAt) && layerAt[0] < layerAt[1] && layerAt[1] < layerAt[2] &&
      layerAt.every((i) => seq[i + 1]?.d.includes(".src")) &&
      firstTile > layerAt[2] + 1 &&
      seq.slice(firstTile, lastTile + 1).every((stop) => stop.d.startsWith("g.tile") || stop.d === "button.src") &&
      seq.every((stop) => stop.visible);
    // Nothing but the recorded order may sit between the wage mark and the first rectangle; behind
    // an occupation exactly the three buttons of the way back sit there, in their order.
    const between = seq.slice(layerAt[2] + 2, firstTile).map((s) => s.d);
    const okBetween = path.includes("2512")
      ? between.length === 3 && between.join("|") === "button|button[2]|button[25]"
      : between.length === 0;
    check(`Tab at ${width} × ${height} on ${path} reaches script, search, layers with their marks, then the rectangles${path.includes("2512") ? ", the way back between the legend and the chart" : ""}`,
      ok && okBetween,
      `${seq.map((s) => s.d).join(" → ")}; between wage mark and first tile: ${between.join(", ") || "nothing"}`);
  }
  // Esc and the left arrow at a phone, and "/" for the search.
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "index.html#/2512");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector(".tile");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => location.hash === "#/25");
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() => location.hash === "#/2");  // the parent of a sub-major group
  await page.keyboard.press("/");
  check("at 360 Esc closes the card, the left arrow returns to the parent, / reaches the search",
    (await hash(page)) === "#/2" && await page.evaluate(() => document.activeElement.id === "search"));

  // The note about a source stays inside a phone's viewport, from a legend mark, the finding's and the sources'.
  const noteInside = async (sel, label) => {
    await page.click(sel);
    await page.waitForFunction(() => !document.getElementById("source-note").hidden);
    const r = await page.evaluate(() => {
      const b = document.getElementById("source-note").getBoundingClientRect();
      return { left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom) };
    });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.getElementById("source-note").hidden);
    return { label, r, ok: r.left >= 0 && r.right <= 360.5 && r.top >= 0 && r.bottom <= 740.5 };
  };
  await page.click("[data-layer='ilo']");
  const notes = [
    await noteInside(".legend-row .src", "a legend mark"),
    await noteInside(".finding .fig .src", "the finding's mark"),
    await noteInside(".sources .src", "a sources mark"),
  ];
  check("at 360 the note about a source opens inside the viewport from any mark",
    notes.every((n) => n.ok), notes.map((n) => `${n.label}: ${JSON.stringify(n.r)}`).join(" | "));

  // Hit targets (carried B): the three marks of the legend carry at least 24 × 24, and the enlarged
  // target of one control covers no other. The controls under 24 px are printed for the report.
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: width === 360 ? 740 : 900 });
    await open(page, "index.html");
    const hits = await page.evaluate(() => {
      const focusables = [...document.querySelectorAll("button, a[href], input, [tabindex]:not([tabindex='-1'])")]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
        .map((el) => ({ el, r: el.getBoundingClientRect() }));
      const problems = [];
      for (const mark of document.querySelectorAll(".legend-row .src")) {
        const m = mark.getBoundingClientRect();
        if (m.width < 24 || m.height < 24) problems.push(`legend mark ${m.width.toFixed(0)}x${m.height.toFixed(0)}`);
        const box = { x: m.x + m.width / 2 - 12, y: m.y + m.height / 2 - 12 };
        for (const { el, r } of focusables) {
          if (el === mark) continue;
          const other = (typeof el.className === "string" ? el.className : el.className?.baseVal ?? "");
          if (box.x < r.right - 0.01 && box.x + 24 > r.left + 0.01 && box.y < r.bottom - 0.01 && box.y + 24 > r.top + 0.01)
            problems.push(`a legend mark's target covers ${el.tagName.toLowerCase()}.${other}`);
        }
      }
      const small = [];
      for (const { el, r } of focusables) {
        if (r.width >= 24 && r.height >= 24) continue;
        const name = (typeof el.className === "string" ? el.className : el.className?.baseVal ?? "");
        small.push(`${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${name ? `.${name.split(" ").join(".")}` : ""}${el.dataset?.source ? `[${el.dataset.source}]` : ""} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return { problems, small: [...new Set(small)] };
    });
    const legendSizes = await page.evaluate(() =>
      [...document.querySelectorAll(".legend-row .src")].map((el) => {
        const r = el.getBoundingClientRect();
        return `${el.dataset.source} ${r.width.toFixed(2)}x${r.height.toFixed(2)}`;
      }).join(", "));
    console.log(`INFO legend marks at ${width}: ${legendSizes}`);
    console.log(`INFO controls under 24 px at ${width}: ${hits.small.join("; ") || "none"}`);
    check(`at ${width} the three legend marks carry targets of 24 × 24 and cover no other control`,
      hits.problems.length === 0, hits.problems.join(" | "));
  }

  // The sheet takes its form from its own box (fix round B6): ruled rows on a phone, a compact
  // table in between, the full table from 800 px of container. The ruled rows keep the honesty
  // rule (fix round B5): the word of the employed and of the wage carries RZS as text, ILO and
  // model name themselves, so every figure's line names exactly one source.
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "index.html");
  const ruled = await page.evaluate(() => {
    const sheet = document.querySelector(".sheet");
    const row = sheet.querySelector("tbody tr");
    const nameSize = parseFloat(getComputedStyle(sheet.querySelector(".name")).fontSize);
    const figCell = sheet.querySelector("td[data-label]");
    const labelSize = parseFloat(getComputedStyle(figCell, "::before").fontSize);
    const headDisplay = getComputedStyle(sheet.querySelector("thead th")).display;
    const words = [...sheet.querySelectorAll("tbody td:nth-child(n+3)")].map((td) => {
      const before = getComputedStyle(td, "::before").content.replace(/^"|"$/g, "");
      const found = ((before + td.innerText).match(/rzs|ilo|model/gi) || []).map((s) => s.toLowerCase());
      return [...new Set(found)].length;
    });
    const p = document.getElementById("panel");
    return { rowDisplay: getComputedStyle(row).display, figDisplay: getComputedStyle(figCell).display,
      headDisplay, nameSize, labelSize, words, oneSource: words.every((n) => n === 1),
      over: p.scrollWidth - p.clientWidth };
  });
  check("at 360 the sheet prints as ruled rows, every figure's word names exactly one source, the words at 12 px, the name at 16 px, the headings kept for a screen reader",
    ruled.rowDisplay === "block" && ruled.figDisplay === "inline-block" && ruled.headDisplay !== "none" &&
    ruled.nameSize >= 16 && ruled.labelSize >= 12 && ruled.oneSource && ruled.over <= 0, JSON.stringify(ruled));
  for (const width of [1180, 1280, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, "index.html");
    const table = await page.evaluate(() => {
      const sheet = document.querySelector(".sheet");
      const heads = [...sheet.querySelectorAll("th")].map((th) => getComputedStyle(th).display);
      const before = getComputedStyle(sheet.querySelector("td[data-label]"), "::before").content;
      const p = document.getElementById("panel");
      return { heads: [...new Set(heads)], before, over: p.scrollWidth - p.clientWidth, cw: p.clientWidth };
    });
    check(`at ${width} the whole-map sheet is a table of columns (a panel of ${table.cw} px) and does not overflow`,
      table.heads.every((d) => d === "table-cell") && table.before === "none" && table.over <= 0, JSON.stringify(table));
    if (width === 1280) {  // F6: the absence sentences read quieter than the figures beside them
      const absent = await page.evaluate(() => {
        const el = document.querySelector(".sheet td .absent");
        if (!el) return null;
        const c = getComputedStyle(el);
        return { text: el.textContent, style: c.fontStyle, weight: c.fontWeight, color: c.color, size: c.fontSize };
      });
      check("at 1280 the compact table's absence sentences are italic, soft ink, not bold, quieter than the figures",
        absent !== null && absent.style === "italic" && absent.weight === "400" && absent.color === "rgb(93, 87, 76)",
        JSON.stringify(absent));
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "index.html");
  const tableMode = await page.evaluate(() => ({
    row: getComputedStyle(document.querySelector(".sheet tbody tr")).display,
    nameH: document.querySelector(".sheet .name").getBoundingClientRect().height,
  }));
  check("at 1440 the sheet is a ruled table of columns whose name buttons carry targets 24 px tall",
    tableMode.row === "table-row" && tableMode.nameH >= 24, JSON.stringify(tableMode));

  // A phone has no hover: a tap opens a tile, a tap on a mark opens the note and not the tile.
  const touch = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  const tp = await touch.newPage();
  watch(tp);
  await open(tp, "index.html");
  await tp.tap(".tile >> nth=1");
  await tp.waitForFunction(() => location.hash.length === 3 && document.querySelector("#panel .sheet"));
  await tp.waitForTimeout(250);  // let the frame after the render settle
  const tipAfterTap = await tp.evaluate(() => document.querySelector("#map .tooltip")?.hidden ?? true);
  await open(tp, "index.html");
  await tp.tap(".tile .src >> nth=0");
  await tp.waitForFunction(() => !document.getElementById("source-note").hidden);
  const tappedMark = (await hash(tp)) === "" && (await tp.evaluate(() => document.getElementById("source-note").textContent.length)) > 0;
  await tp.keyboard.press("/");
  await tp.keyboard.type("konobar");
  await tp.waitForFunction(() => !document.getElementById("results").hidden);
  await tp.tap("#results li[data-code] >> nth=0");
  await tp.waitForFunction(() => location.hash.length > 2 && document.getElementById("results").hidden);
  const touchedResult = (await hash(tp)).length > 2;
  await touch.close();
  check("a tap opens a tile with the tooltip hidden; a tap on a tile's mark opens the note and not the tile; a tap on a result option opens it (I1)",
    tipAfterTap && tappedMark && touchedResult, `tooltip hidden: ${tipAfterTap}, note without opening: ${tappedMark}, option opened: ${touchedResult}`);

  // M2, the sweep's verdict: no page the smoke opened skipped a heading level from h1.
  check("no page of the smoke skips a heading level from h1 (M2)", headingProblems.length === 0,
    headingProblems.join(" | "));
  check("no error in the browser's console", problems.length === 0, problems.join(" | "));
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} of ${results.length} checks pass`);
process.exit(failed ? 1 : 0);
