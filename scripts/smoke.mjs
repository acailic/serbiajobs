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
  check("the header offers three layers, the method panel, the script and the link to the repository",
    (await page.locator("[data-layer]").count()) === 3 &&
    (await page.locator("#open-method").count()) === 1 && (await page.locator("#script-toggle").count()) === 1 &&
    (await text(page, "#repo")) === "GitHub" &&
    (await page.locator("#repo").getAttribute("aria-label")) === "Kod na GitHub-u" &&
    (await page.locator('#repo').getAttribute("href")) === "https://github.com/acailic/serbiajobs");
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

  // The wage of group 6 is printed in parentheses in the bulletin: it is less reliable and says so everywhere.
  await open(page, "index.html");
  await page.click("[data-layer='wage']");
  const marked = page.locator(".tile[aria-label*='manje pouzdano']");
  check("a wage the bulletin prints in parentheses is marked less reliable on the map and in the list",
    (await marked.count()) === 1 && (await marked.getAttribute("aria-label")).includes("Zarada:") &&
    (await page.locator("#panel .row", { hasText: "manje pouzdano" }).count()) === 1);
  await open(page, "index.html#/6111");
  const wageLine = "dinara godišnje · RZS · manje pouzdano";
  const card6 = await text(page, "#panel .card");  // the page opens in the ILO layer
  await page.click("[data-layer='wage']");
  const inWage = await text(page, "#panel .card");
  await page.click("[data-layer='model']");
  check("the card of an occupation of that group marks the wage in every layer",
    card6.includes(wageLine) && inWage.includes(wageLine) && (await text(page, "#panel .card")).includes(wageLine));

  await open(page, "index.html?script=cyr");
  check("script=cyr shows the page in Cyrillic", (await text(page, "h1")) === toCyrillic("AI i zanimanja u Srbiji") &&
    (await page.locator("#repo").getAttribute("aria-label")) === toCyrillic("Kod na GitHub-u") &&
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
  const unmarked = !(await text(page, ".scores")).includes("manje pouzdano");  // still the page of 2512
  await page.goto(`${ORIGIN}/z/6111.html`, { waitUntil: "networkidle" });
  check("the static page marks that wage, and the page of an occupation of another group does not",
    (await text(page, ".scores")).includes("manje pouzdano") && unmarked);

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
