// Screenshots of the site into docs/images/ for the README: a local server and headless Chromium.
// Run: NODE_PATH=$(npm root -g) node scripts/shots.mjs        (needs the playwright package and its Chromium)
import { spawn } from "node:child_process";
import { mkdir, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PORT = 8791;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const OUT = "docs/images";
const PAGES = [
  ["index.html", "map", 1440],
  ["index.html#/2", "group", 1440],
  ["index.html#/25", "submajor", 1440],
  ["index.html#/2512", "occupation", 1440],
  ["index.html#/2512", "phone", 360],
  ["index.html?script=cyr", "cyrillic", 1440],
];

const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", "site"], { stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 800));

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

const browser = await chromium.launch({ executablePath: await chromiumPath() });
const problems = [];
try {
  await mkdir(OUT, { recursive: true });
  for (const [path, name, width] of PAGES) {
    const page = await browser.newPage({ viewport: { width, height: width < 600 ? 740 : 900 } });
    page.on("pageerror", (error) => problems.push(`${name}: ${error}`));
    page.on("console", (message) => { if (message.type() === "error") problems.push(`${name}: ${message.text()}`); });
    await page.goto(`${ORIGIN}/${path}`, { waitUntil: "networkidle" });
    await page.waitForSelector(".tile", { timeout: 10000 });
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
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
