import assert from "node:assert/strict";
import { test } from "node:test";
import { figure, figureNumber, mark, noteHtml } from "../../site/js/figures.js";
import { toCyrillic } from "../../site/js/script.js";
import { sample } from "./sample.js";

test("A figure carries its source as a raised mark; ILO keeps its name in both scripts", () => {
  const html = figure("539.500", "rzs");
  assert.equal(html, '<span class="fig">539.500<button type="button" class="src" data-source="rzs" aria-label="Izvor RZS" aria-expanded="false">RZS</button></span>');
  assert.ok(mark("ilo").endsWith(">ILO</button>"));
});

test("The number of a figure is the path from the whole map", () => {
  assert.equal(figureNumber("Grafikon", null), "Grafikon 1");
  assert.equal(figureNumber("Grafikon", "4"), "Grafikon 1.4");
  assert.equal(figureNumber("Tabela", "43"), "Tabela 1.43");
});

test("The note on a source is one sentence, with the years and the model's name from the data", () => {
  const html = noteHtml("rzs", sample());
  assert.ok(html.includes("Ankete o radnoj snazi za 2025"));
  assert.ok(html.includes("Istraživanja o strukturi zarada za 2022"));
  assert.ok(html.includes('href="https://data.stat.gov.rs'));
  assert.ok(noteHtml("model", sample()).includes("glm-test"));
});

test("In Cyrillic the placeholders are filled before the text changes script", () => {
  globalThis.location = { search: "?script=cyr" };
  try {
    const html = noteHtml("rzs", sample());
    assert.ok(!html.includes("{"), html);
    assert.ok(html.includes(toCyrillic("Ankete o radnoj snazi za 2025")));
    assert.ok(html.includes(toCyrillic("Istraživanja o strukturi zarada za 2022")));
  } finally {
    delete globalThis.location;
  }
});
