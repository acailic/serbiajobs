import assert from "node:assert/strict";
import { test } from "node:test";
import { footerHtml, methodHtml, rzsSource } from "../../site/js/about.js";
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

test("The footer carries the sources, the Eurostat dataset with its date, and the attribution of RZS", () => {
  const html = footerHtml(data);
  assert.ok(html.includes("© Eurostat"));
  assert.ok(html.includes("<code>lfsa_egai2d</code>, preuzeto 2026-12-18"));
  assert.ok(html.includes("https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf"));
  assert.ok(html.includes("karpathy/jobs") && html.includes("CC BY 4.0"));
  assert.equal((html.match(/Izvor: /g) || []).length, 1);  // once, on its own line; "Izvori:" lists them
  assert.ok(rzsSource().includes('Izvor: <a href="https://data.stat.gov.rs'));
});
