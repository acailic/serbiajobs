import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE, footerHtml, methodHtml } from "../../site/js/about.js";
import { toCyrillic } from "../../site/js/script.js";
import { sample } from "./sample.js";

const data = sample();

test("The method panel names the model as written and keeps the citation and the disclaimers in English", () => {
  const html = methodHtml(data);
  assert.ok(html.includes("<code>glm-test</code>"));
  assert.ok(html.includes("Gmyrek, P., Berg, J."));
  assert.ok(html.includes("This is a translation of a copyrighted work"));
  assert.ok(html.includes("This is an adaptation of a copyrighted work"));
  assert.ok(html.includes("Anketa o radnoj snazi ne pokriva Kosovo i Metohiju."));
  assert.ok(html.includes("<code>lfsa_egai2d</code>"));
  // The numbers of the employed come from Eurostat's table at both levels; RZS is the cross-check. Nine wages.
  assert.ok(html.includes("preuzeti iz tabele <code>lfsa_egai2d</code> Eurostata, u kojoj Eurostat objavljuje tu anketu"));
  assert.ok(html.includes("objavljena za devet glavnih grupa"));
  assert.ok(!html.includes("10 glavnih grupa"));
  assert.ok(html.includes("<code>uv run python -m pipeline score</code>"));
  assert.ok(html.includes("Nije predviđanje da će posao nestati"));
});

test("In Cyrillic the Serbian text changes script; the citation, the model and the command stay as they are", () => {
  globalThis.location = { search: "?script=cyr" };
  try {
    const html = methodHtml(data);
    assert.ok(html.includes(toCyrillic("Odakle brojevi")));
    assert.ok(html.includes(toCyrillic("Anketa o radnoj snazi ne pokriva Kosovo i Metohiju.")));
    assert.ok(html.includes("This is a translation of a copyrighted work"));
    assert.ok(html.includes("<code>glm-test</code>"));
    assert.ok(html.includes("<code>uv run python -m pipeline score</code>"));
    assert.ok(!html.includes(toCyrillic("uv run")));
  } finally {
    delete globalThis.location;
  }
});

test("The model's name and the retrieval date come from the data: they are escaped", () => {
  const odd = sample();
  odd.meta.llm.model = "<b>glm</b>";
  odd.meta.lfs.retrieved = "2026-12-18T10:20:57+00:00";
  assert.ok(methodHtml(odd).includes("<code>&lt;b&gt;glm&lt;/b&gt;</code>"));
  assert.ok(!methodHtml(odd).includes("<b>glm</b>"));
  assert.ok(footerHtml(odd).includes("preuzeto 2026-12-18,"));
});

test("The method section opens inline under the notes, its title a level under the page's, its parts a level under it (M2)", () => {
  const html = methodHtml(data);
  assert.ok(html.startsWith("<h2>"));
  assert.ok(html.includes("<h3>"));
  assert.ok(!html.includes("<h3>Odakle brojevi</h3>"));
  assert.ok(!html.includes("<h4>"));
});

test("The footer carries the sources, the Eurostat dataset with its date, and the attributions", () => {
  const html = footerHtml(data);
  assert.ok(html.includes("© Eurostat"));
  assert.ok(html.includes("<code>lfsa_egai2d</code>, preuzeto 2026-12-18"));
  assert.ok(html.includes("https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf"));
  assert.ok(html.includes("karpathy/jobs") && html.includes("CC BY 4.0"));
  assert.ok(html.includes(`<a href="${CODE}">acailic/serbiajobs</a>`));  // the same address the header links to
  // G2: the office is named and linked once, in the "Izvori:" line; the repeated last paragraph
  // that said the same thing again is gone.
  assert.ok(html.includes("Izvori: "));
  assert.ok(!html.includes("Izvor: <a"), "the repeated Izvor paragraph is gone");
});
