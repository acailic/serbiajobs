// Screenshots of the site: the six pictures of docs/images/ for the README by default, the review
// set of the design into .impeccable/review/ with `node scripts/shots.mjs review`.
// Either way: a local server and headless Chromium.
// Run: NODE_PATH=$(npm root -g) node scripts/shots.mjs [review]
import { spawn } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const review = process.argv[2] === "review";
const PORT = 8791;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const OUT = review ? ".impeccable/review" : "docs/images";

// The six pictures of the README, under the names it knows.
const DOCS = [
  ["index.html", "map", 1440],
  ["index.html#/2", "group", 1440],
  ["index.html#/25", "submajor", 1440],
  ["index.html#/2512", "occupation", 1440],
  ["index.html#/2512", "phone", 360],
  ["index.html?script=cyr", "cyrillic", 1440],
];
// The review set: the page at every width of the list, and one picture per state at 1440.
const REVIEW = [
  ["index.html", "desktop", 1440],
  ["index.html", "mobile", 390],
  ["index.html", "w360", 360],
  ["index.html", "w414", 414],
  ["index.html", "w430", 430],
  ["index.html#/43", "w360-submajor", 360],
  ["index.html#/2", "w360-group", 360],
  ["index.html#/2", "w360-sheet", 360],
  ["index.html", "w768", 768],
  ["index.html", "w1280", 1280],
  ["index.html", "w1280x720", 1280, 720],
  ["index.html", "w1600", 1600],
  ["index.html#/2", "group", 1440],
  ["index.html#/43", "submajor", 1440],
  ["index.html#/2512", "entry", 1440],
  ["index.html?script=cyr", "cyrillic", 1440],
  ["index.html", "wage", 1440, null, "wage"],
  ["index.html", "model", 1440, null, "model"],
  ["index.html", "search", 1440, null, null, "programer"],
  ["index.html", "method", 1440, null, null, null, true],
  ["index.html", "user-2560", 2560, 1040, null, null, false, true],  // the first viewport only
];

const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", "site"], { stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 800));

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

const browser = await chromium.launch({ executablePath: await chromiumPath() });
const problems = [];
try {
  await mkdir(OUT, { recursive: true });
  for (const [path, name, width, height, layer, query, method, viewportOnly] of review ? REVIEW : DOCS) {
    const page = await browser.newPage({ viewport: { width, height: height ?? (width < 600 ? 740 : 900) } });
    page.on("pageerror", (error) => problems.push(`${name}: ${error}`));
    page.on("console", (message) => { if (message.type() === "error") problems.push(`${name}: ${message.text()}`); });
    await page.goto(`${ORIGIN}/${path}`, { waitUntil: "networkidle" });
    await page.waitForSelector(".tile", { timeout: 10000 });
    if (layer) {
      await page.click(`[data-layer='${layer}']`);
      await page.waitForFunction((l) => document.querySelector(`.legend-row.is-active .legend-layer[data-layer='${l}']`) !== null, layer);
      await page.waitForTimeout(300);  // the finding and the tiles finish their entrance (D10)
    }
    if (query) {
      await page.fill("#search", query);
      await page.waitForFunction(() => !document.getElementById("results").hidden);
    }
    if (method) {
      await page.click("#open-method");
      await page.waitForFunction(() => !document.getElementById("method").hidden);
      await page.waitForTimeout(300);
    }
    if (name === "w360-sheet") {
      // the region of the stacked sheet at 360 px on #/2 (fullPage: the sheet sits below the fold)
      const box = await page.locator("#panel").boundingBox();
      await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, clip: { x: Math.max(0, box.x - 4), y: Math.max(0, box.y - 24), width: Math.min(width, box.width + 8), height: Math.min(620, box.height + 30) } });
    } else {
      await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: !viewportOnly });
    }
    console.log(`${OUT}/${name}.png`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
