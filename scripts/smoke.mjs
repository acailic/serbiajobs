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
// A goto whose target differs from the current address only by the fragment can be same-document in
// Chromium and keep the old level, so the fragment the path asks for is pinned in the page itself.
const open = async (page, path) => {
  await page.goto(`${ORIGIN}/${path}`, { waitUntil: "networkidle" });
  const wanted = path.includes("#") ? `#${path.split("#")[1]}` : "";
  await page.evaluate((fragment) => {
    if (location.hash !== fragment) location.hash = fragment;
  }, wanted);
  await page.waitForSelector(".tile", { timeout: 10000 });
};
const hash = (page) => page.evaluate(() => location.hash);
const text = (page, selector) => page.locator(selector).innerText();
// The text as written: innerText applies the CSS uppercase of the running head and the legend rows.
const rawText = (page, selector) => page.locator(selector).first().evaluate((el) => el.textContent);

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
  await page.click(".tile >> nth=1");
  const mid = await page.evaluate(async (start) => {
    for (let waited = 0; waited <= 360; waited += 40) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      const now = document.querySelector(".fig-lead")?.textContent ?? "";
      if (now !== start) return now;
    }
    return document.querySelector(".fig-lead")?.textContent ?? "";
  }, before);
  await page.waitForFunction(() => location.hash === "#/2" && document.querySelectorAll("#panel tr[data-code]").length === 6);
  await page.waitForTimeout(450);  // the tween of the lead runs 400 ms
  const after = await page.textContent(".fig-lead");
  check("the lead figure tweens its digits when the sentence keeps its shape",
    mid !== "" && mid !== before && mid !== after, `${before} → ${mid} → ${after}`);
  check("on a level change the chart's rectangles fade in from below full opacity and settle at 1",
    await page.evaluate(() => window.__fade));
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
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.hash.length > 2 && document.getElementById("results").hidden);
  check("Enter opens the first result and closes the list", (await hash(page)) !== "" && !(await page.locator("#results").isVisible()), await hash(page));

  // Every hit is a ruled row with the name, the code and the ILO score; "konobar" is found in both scripts.
  await open(page, "index.html");
  await page.keyboard.press("/");
  await page.keyboard.type("konobar");
  await page.waitForFunction(() => !document.getElementById("results").hidden);
  const konobar = await text(page, "#results");
  check("the search finds konobar and shows its code and ILO score",
    konobar.includes("5131") && konobar.includes("ILO"), konobar);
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
  await page.waitForTimeout(300);  // let the frame after the render settle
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
  await page.click(".sheet .src[data-source='rzs']");
  await page.waitForFunction(() => !document.getElementById("source-note").hidden);
  const noteText = await text(page, "#source-note");
  check("the note on a source opens beside the mark and tells the years of the data",
    noteText.includes("Ankete o radnoj snazi za 2025") && noteText.includes("Istraživanja o strukturi zarada za 2022") &&
    (await page.locator(".sheet .src[data-source='rzs']").first().getAttribute("aria-expanded")) === "true", noteText);
  await page.click(".sheet .src[data-source='rzs']");
  await page.waitForFunction(() => document.getElementById("source-note").hidden);
  check("tapping the same mark again closes the note", true);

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

  check("no error in the browser's console", problems.length === 0, problems.join(" | "));
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} of ${results.length} checks pass`);
process.exit(failed ? 1 : 0);
