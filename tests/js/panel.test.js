import assert from "node:assert/strict";
import { test } from "node:test";
import { card, chartCaption, chartNote, countsHtml, escapeHtml, legendHtml, panel, prepare, textOf, tooltipText } from "../../site/js/panel.js";
import { toCyrillic } from "../../site/js/script.js";
import { both, sample } from "./sample.js";

const data = sample();
const rows = (html) => (html.match(/<tr[^>]*data-code/g) || []).length;

test("Text from the data is escaped before it is put into the page", () => {
  assert.equal(escapeHtml(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
});

test("The value of a tile is the mean of the occupations inside it; a wage belongs to a major group only", () => {
  const ilo = prepare(data, "ilo");
  assert.equal(ilo.value(ilo.group("2")), 55);  // 90, 40, 60 and 30, whatever the sizes of the sub-major groups
  assert.equal(ilo.value(ilo.submajor("25")), (90 + 40 + 60) / 3);
  assert.equal(ilo.value(ilo.submajor("95")), null);
  assert.equal(ilo.fill(ilo.submajor("95")), "#dcd6c8");
  assert.deepEqual(ilo.number(ilo.submajor("95")), ["bez ocene ILO-a", "", "ILO"]);
  const model = prepare(data, "model");
  assert.equal(model.value(model.submajor("25")), 7);  // 9 and 5: one occupation has no score
  const wages = prepare(data, "wage");
  assert.equal(wages.value(wages.group("2")), 2000000);
  assert.equal(wages.value(wages.submajor("25")), null);
  assert.equal(wages.fill(wages.submajor("25")), "#e7e1d3");
  assert.deepEqual(wages.number(wages.submajor("25")), ["600", "zaposlenih", "RZS"]);
  assert.deepEqual(wages.number(wages.group("2")), ["2.000.000", "dinara godišnje", "RZS"]);
});

test("The whole map lists the major groups in a sheet: one row per group, the sources in the headings", () => {
  const html = panel(prepare(data, "ilo"), null);
  assert.ok(html.includes("<table class=\"sheet\" role=\"table\">"));
  assert.ok(html.includes("Glavne grupe zanimanja: broj zaposlenih, ocene i zarada"));
  assert.ok(html.includes('data-code="2"') && html.includes("Stručnjaci i umetnici"));
  assert.equal(rows(html), 2);  // one row per major group
  assert.ok(html.includes("1.000</td>"));  // the employed, a bare value in the cell
  assert.ok(html.includes(">55</td>"));    // the ILO average, a bare value
  assert.ok(html.includes("5,3</td>"));    // the model average, one decimal with a comma
  assert.ok(html.includes("2.000.000</td>"));
  assert.ok(html.includes("<td role=\"cell\" class=\"n\" data-label=\"Zaposleni RZS\">600<i class=\"flag\">manje pouzdano</i></td>"));  // group 9, flagged
  assert.ok(html.includes("bez ocene ILO-a</td>"));  // group 9 holds no occupation with a score
  assert.ok(html.includes("nije objavljeno</td>"));  // group 9 has no wage
  assert.equal((html.match(/class="src"/g) || []).length, 4);  // two RZS, one ILO, one model, in the headings
  assert.ok(html.includes("<th scope=\"col\" role=\"columnheader\" class=\"n\">Zaposleni <button"));
  assert.ok(!html.includes("is-selected"));  // nothing is open yet
});

test("A major group lists its sub-major groups in a table only", () => {
  const html = panel(prepare(data, "ilo"), "2");
  assert.ok(html.includes("Tabela 1.2") && html.includes("Podgrupe glavne grupe 2: broj zaposlenih i ocene"));
  assert.ok(html.includes("Softverski stručnjaci") && html.includes("Pravni stručnjaci"));
  assert.ok(!html.includes("Ulični prodavci"));
  assert.equal(rows(html), 2);
  assert.ok(html.includes(">63</td>"));  // the mean of 90, 40 and 60, rounded
  assert.ok(html.includes("7,0</td>"));  // the mean of 9 and 5, one decimal with a comma
  assert.ok(!html.includes("Zarada"));   // the table of a group has no wage column
  assert.equal((html.match(/class="src"/g) || []).length, 3);  // RZS, ILO and model in the headings
});

test("A sub-major group lists its occupations sorted by ILO score, highest first, each with both scores", () => {
  const html = panel(prepare(data, "ilo"), "25");
  assert.ok(html.includes("Tabela 1.25"));
  assert.ok(html.includes("Zanimanja podgrupe 25, poredana po izloženosti po ILO-u, od najviše"));
  const order = ["2512", "2519", "2511"].map((code) => html.indexOf(`data-code="${code}"`));
  assert.ok(order[0] < order[1] && order[1] < order[2], String(order));
  assert.ok(html.includes(">90</td>") && html.includes(">9</td>"));   // 2512: 90 by ILO, 9 by the model
  assert.ok(html.includes(">60</td>") && html.includes(">5</td>"));   // 2519
  assert.ok(html.includes(">40</td>") && html.includes("model nije dao ocenu</td>"));  // 2511 has no model score
});

test("A caption numbers the chart and the table by the path, in the layer's words", () => {
  assert.equal(chartCaption(prepare(data, "ilo"), null), "Grafikon 1. Glavne grupe zanimanja po izloženosti veštačkoj inteligenciji, 2025.");
  assert.equal(chartCaption(prepare(data, "wage"), "2"), "Grafikon 1.2. Podgrupe glavne grupe 2 po prosečnoj godišnjoj zaradi, 2022.");
});

test("The counts of the classification sit in a ruled table", () => {
  const html = countsHtml(data);
  assert.ok(html.includes("Glavne grupe") && html.includes("Podgrupe") && html.includes("Zanimanja"));
  assert.deepEqual([...html.matchAll(/class="n">(\d+)</g)].map((m) => m[1]), ["2", "3", "4"]);
});

test("A sub-major group with no occupation says that the classification divides it no further", () => {
  const html = panel(prepare(data, "ilo"), "95");
  assert.ok(html.includes("Klasifikacija ISCO-08 ovu podgrupu ne deli na zanimanja."));
  assert.ok(!html.includes("<table"));  // the sentence stands instead of the table
});

test("The card: both scores with their marks, the wage of the major group with the RZS mark, the share button and the page", () => {
  const html = card(prepare(data, "ilo"), data.occupations[1]);
  assert.ok(html.includes("Programeri softvera"));
  assert.ok(html.includes(">90<button type=\"button\" class=\"src\" data-source=\"ilo\" aria-label=\"Izvor ILO\" aria-expanded=\"false\">ILO</button></span> od 100"));
  assert.ok(html.includes(">9<button type=\"button\" class=\"src\" data-source=\"model\" aria-label=\"Izvor model\" aria-expanded=\"false\">model</button></span> od 10"));
  assert.ok(html.includes(">2.000.000<button type=\"button\" class=\"src\" data-source=\"rzs\" aria-label=\"Izvor RZS\" aria-expanded=\"false\">RZS</button></span> dinara godišnje"));
  assert.ok(html.includes('id="share"') && html.includes("Podeli"));
  assert.ok(html.includes('href="z/2512.html"'));
  assert.ok(html.includes("Nazad na podgrupu"));
  // The explanation comes from a model: it is text, never markup.
  assert.ok(html.includes("&lt;zadaci&gt; su na računaru &amp; više."));
  assert.ok(!html.includes("<zadaci>"));
});

test("The entry says when there is no model score, no wage or no Serbian name", () => {
  assert.ok(card(prepare(data, "ilo"), data.occupations[0]).includes("Model nije dao ocenu za ovo zanimanje."));
  const english = card(prepare(data, "ilo"), data.occupations[3]);
  assert.ok(english.includes("RZS nema srpski naziv za ovo zanimanje"));
  assert.ok(english.includes("Legal and Social Professionals"));
});

test("The entry of an occupation says its wage is not published, and marks a flagged one", () => {
  // Every occupation of the sample belongs to group 2, whose wage is published; the sentence is due
  // when the wage of the occupation's major group is missing, so it is due here for the same reason.
  const bare = sample();
  bare.groups[0].wage_annual_mean = null;
  bare.groups[0].wage_annual_median = null;
  assert.ok(card(prepare(bare, "wage"), bare.occupations[0]).includes("nije objavljeno"));
  const poor = sample();
  poor.groups[0].wage_reliability = "low";
  assert.ok(card(prepare(poor, "wage"), poor.occupations[0]).includes("dinara godišnje<i class=\"flag\"> · manje pouzdano</i>"));
});

test("On hover, and to a screen reader, a tile names itself, its employed and its value with its source", () => {
  const view = prepare(data, "ilo");
  assert.equal(tooltipText(view, view.submajor("25")),
    "Softverski stručnjaci · 600 zaposlenih (RZS) · Izloženost po ILO-u: 63 od 100 (ILO)");
  assert.equal(tooltipText(view, view.submajor("95")),
    "Ulični prodavci · nije objavljeno, manje pouzdano (RZS) · Izloženost po ILO-u: bez ocene ILO-a (ILO)");
  const wages = prepare(data, "wage");
  assert.equal(tooltipText(wages, wages.group("2")),
    "Stručnjaci i umetnici · 1.000 zaposlenih (RZS) · Zarada: 2.000.000 dinara godišnje (RZS)");
  assert.equal(tooltipText(wages, wages.submajor("25")), "Softverski stručnjaci · 600 zaposlenih (RZS)");
});

test("A wage the bulletin printed in parentheses is marked less reliable wherever it is shown", () => {
  const poor = sample();
  poor.groups[0].wage_reliability = "low";
  const wages = prepare(poor, "wage");
  assert.ok(panel(wages, null).includes("<td role=\"cell\" class=\"n\" data-label=\"Zarada RZS\">2.000.000<i class=\"flag\">manje pouzdano</i></td>"));  // the sheet
  assert.ok(!panel(wages, "2").includes("2.000.000"));  // the table of a group has no wage column
  assert.equal(tooltipText(wages, wages.group("2")),
    "Stručnjaci i umetnici · 1.000 zaposlenih (RZS) · Zarada: 2.000.000 dinara godišnje (RZS, manje pouzdano)");
  for (const layer of ["ilo", "model", "wage"]) {  // the entry shows the wage in every layer
    assert.ok(card(prepare(poor, layer), poor.occupations[1]).includes(
      "dinara godišnje<i class=\"flag\"> · manje pouzdano</i>"));
  }
  const scores = prepare(poor, "ilo");  // the marker belongs to the wage, never to a score or to the employed
  assert.ok(panel(scores, "2").includes(">63</td>"));  // the sub-major rows still show their score
  assert.ok(!panel(scores, "2").includes("manje pouzdano"));
});

test("In Cyrillic the page reads the Cyrillic the pipeline stored", () => {
  globalThis.location = { search: "?script=cyr" };
  try {
    const html = panel(prepare(data, "ilo"), "25");
    assert.ok(html.includes(toCyrillic("Programeri softvera")));
    assert.ok(html.includes(toCyrillic("Zanimanja podgrupe 25")));
    assert.equal(textOf(both("Zanimanja")), toCyrillic("Zanimanja"));
  } finally {
    delete globalThis.location;
  }
});

test("The legend is three rows that switch the layer, each with its five steps, its mark and the ends", () => {
  const html = legendHtml(prepare(data, "wage"));
  assert.equal((html.match(/class="legend-row/g) || []).length, 3);
  assert.ok(html.includes('data-layer="wage" aria-pressed="true"'));
  assert.ok(html.includes('data-layer="ilo" aria-pressed="false"'));
  const rows = html.match(/<div class="legend-row.*?<\/div>/g);
  const wageRow = rows.find((row) => row.includes('data-layer="wage"'));
  assert.deepEqual([...wageRow.matchAll(/#([0-9a-f]{6})/g)].map((m) => m[1]),
    ["eef3ea", "cfdfc4", "a3c294", "3f6b36", "22471f"]);
  assert.ok(wageRow.includes("0 – 2.000.000"));
  // A row is a div with two sibling buttons: the one that switches the layer and the source's.
  // The ends of the scale are a plain span of the row, so a phone can put them on the mark's line.
  assert.equal((wageRow.match(/<button/g) || []).length, 2);
  assert.ok(wageRow.includes("</button>" +
    `<span class="ends">0 – 2.000.000</span><button type="button" class="src" data-source="rzs"`));
  assert.ok(wageRow.includes('class="legend-layer"') && wageRow.includes('class="src" data-source="rzs"'));
  const iloRow = rows.find((row) => row.includes('data-layer="ilo"'));
  assert.ok(iloRow.includes("0 – 100") && iloRow.includes('data-source="ilo"'));
  assert.ok(html.includes("zarada podgrupe nije objavljena"));  // the sentence under the rows
  assert.ok(legendHtml(prepare(data, "model")).includes("model nije dao ocenu"));
  assert.ok(legendHtml(prepare(data, "ilo")).includes("bez ocene ILO-a"));
  const poor = sample();  // no group has a wage: the legend still has five steps and no "undefined"
  poor.groups.forEach((group) => { group.wage_annual_mean = null; group.wage_annual_median = null; });
  const bare = legendHtml(prepare(poor, "wage"));
  assert.ok(!bare.includes("undefined") && bare.includes("0 – 100.000"), bare);
});

test("The note under the chart says what the surface and the colour are, with their marks", () => {
  const ilo = chartNote(prepare(data, "ilo"), null);
  assert.ok(ilo.startsWith("<b>Napomena.</b>"));
  assert.ok(ilo.includes("Površina pravougaonika odgovara broju zaposlenih"));
  assert.ok(ilo.includes("prosečna ocena izloženosti veštačkoj inteligenciji"));
  assert.equal((ilo.match(/class="src"/g) || []).length, 2);
  assert.equal((chartNote(prepare(data, "model"), "2").match(/class="src"/g) || []).length, 2);
  assert.ok(chartNote(prepare(data, "wage"), null).includes("podgrupe nemaju objavljenu zaradu"));
});

// The stacked rows of a phone (carried item C): every figure carries the word that names it, the
// same word as the column heading — except where the cell's own sentence already names its source.
test("Each figure of a sheet carries the word of its column for the stacked rows of a phone, with its source", () => {
  const html = panel(prepare(data, "ilo"), null);
  assert.ok(html.includes('<td role="cell" class="n" data-label="Zaposleni RZS">1.000</td>'));
  assert.ok(html.includes('<td role="cell" class="n" data-label="ILO">55</td>'));
  assert.ok(html.includes('<td role="cell" class="n" data-label="model">5,3</td>'));
  assert.ok(html.includes('<td role="cell" class="n" data-label="Zarada RZS">2.000.000</td>'));
  // A flagged figure keeps its flag beside it, and its word with it.
  assert.ok(html.includes('<td role="cell" class="n" data-label="Zaposleni RZS">600<i class="flag">manje pouzdano</i></td>'));
  // The absence sentences already name their source: no second word before them. The word of the
  // employed and of the wage carries RZS as text, because the ruled rows have no heading marks.
  assert.ok(html.includes("<td role=\"cell\" class=\"n\">bez ocene ILO-a</td>"));
  assert.ok(html.includes('<td role="cell" class="n" data-label="Zarada RZS">nije objavljeno</td>'));
  const jobs = panel(prepare(data, "ilo"), "25");
  assert.ok(jobs.includes('<td role="cell" class="n" data-label="ILO">90</td>'));
  assert.ok(jobs.includes('<td role="cell" class="n" data-label="model">9</td>'));
  assert.ok(jobs.includes("<td role=\"cell\" class=\"n\">model nije dao ocenu</td>"));  // 2511 has no model score
});
