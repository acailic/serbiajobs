import assert from "node:assert/strict";
import { test } from "node:test";
import { card, chartNote, countsHtml, escapeHtml, legendHtml, panel, prepare, textOf, tooltipText } from "../../site/js/panel.js";
import { toCyrillic } from "../../site/js/script.js";
import { both, sample } from "./sample.js";

const data = sample();
const rows = (html) => (html.match(/class="row"/g) || []).length;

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

test("The whole map gives the sheet: every major group, its numbers bare, the sources in the headings", () => {
  const html = panel(prepare(data, "ilo"), null);
  assert.ok(html.includes("Glavne grupe zanimanja: broj zaposlenih, ocene i zarada"));
  assert.ok(html.includes('data-code="2"') && html.includes("Stručnjaci i umetnici"));
  assert.ok(html.includes("1.000</td>"));  // the employed, a bare value in the cell
  assert.ok(html.includes(">55</td>"));    // the ILO average, a bare value
  assert.ok(html.includes("5,3</td>"));    // the model average, one decimal with a comma
  assert.ok(html.includes("2.000.000</td>"));
  assert.ok(html.includes("<td class=\"n\">600<i class=\"flag\">manje pouzdano</i></td>"));  // group 9, flagged
  assert.ok(html.includes("bez ocene ILO-a</td>"));  // group 9 holds no occupation with a score
  assert.ok(html.includes("nije objavljeno</td>"));  // group 9 has no wage
  assert.equal((html.match(/class="src"/g) || []).length, 4);  // two RZS, one ILO, one model, in the headings
  assert.equal((html.match(/<tr>/g) || []).length, 3);  // the head and two rows
});

test("A major group lists its sub-major groups only", () => {
  const html = panel(prepare(data, "ilo"), "2");
  assert.ok(html.includes("Softverski stručnjaci") && html.includes("Pravni stručnjaci"));
  assert.ok(!html.includes("Ulični prodavci"));
  assert.equal(rows(html), 2);
});

test("A sub-major group lists its occupations sorted by ILO score, highest first, each with both scores", () => {
  const html = panel(prepare(data, "ilo"), "25");
  const order = ["2512", "2519", "2511"].map((code) => html.indexOf(`data-code="${code}"`));
  assert.ok(order[0] < order[1] && order[1] < order[2], String(order));
  assert.ok(html.includes("ILO 90") && html.includes("model 9"));
  assert.ok(html.includes("ILO 40") && html.includes("model –"));  // no score from the model
  assert.ok(html.includes("Poredana po izloženosti po ILO-u, od najviše."));
});

test("The counts of the classification sit in a ruled table", () => {
  const html = countsHtml(data);
  assert.ok(html.includes("Glavne grupe") && html.includes("Podgrupe") && html.includes("Zanimanja"));
  assert.deepEqual([...html.matchAll(/class="n">(\d+)</g)].map((m) => m[1]), ["2", "3", "4"]);
});

test("A sub-major group with no occupation says that the classification divides it no further", () => {
  const html = panel(prepare(data, "ilo"), "95");
  assert.ok(html.includes("Klasifikacija ISCO-08 ovu podgrupu ne deli na zanimanja."));
  assert.ok(html.includes("nije objavljeno · manje pouzdano · RZS"));
});

test("The card: both scores, the wage of the major group with the RZS label, the share button and the page", () => {
  const html = card(prepare(data, "ilo"), data.occupations[1]);
  assert.ok(html.includes("Programeri softvera"));
  assert.ok(html.includes("<b>90</b> od 100 · ILO"));
  assert.ok(html.includes("<b>9</b> od 10 · model"));
  assert.ok(html.includes("<b>2.000.000</b> dinara godišnje · RZS"));
  assert.ok(html.includes("Istraživanje o strukturi zarada pokriva firme sa 10 i više zaposlenih"));
  assert.ok(html.includes('id="share"') && html.includes("Podeli"));
  assert.ok(html.includes('href="z/2512.html"'));
  // The explanation comes from a model: it is text, never markup.
  assert.ok(html.includes("&lt;zadaci&gt; su na računaru &amp; više."));
  assert.ok(!html.includes("<zadaci>"));
});

test("The card says when there is no model score, no wage or no Serbian name", () => {
  assert.ok(card(prepare(data, "ilo"), data.occupations[0]).includes("Model nije dao ocenu za ovo zanimanje."));
  const english = card(prepare(data, "ilo"), data.occupations[3]);
  assert.ok(english.includes("RZS nema srpski naziv za ovo zanimanje"));
  assert.ok(english.includes("Legal and Social Professionals"));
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
  const line = "<b>2.000.000</b> dinara godišnje · manje pouzdano · RZS";
  assert.ok(panel(wages, null).includes("<td class=\"n\">2.000.000<i class=\"flag\">manje pouzdano</i></td>"));  // the sheet
  assert.ok(panel(wages, "2").includes(line));  // the heading of the group
  assert.equal(tooltipText(wages, wages.group("2")),
    "Stručnjaci i umetnici · 1.000 zaposlenih (RZS) · Zarada: 2.000.000 dinara godišnje (RZS, manje pouzdano)");
  for (const layer of ["ilo", "model", "wage"]) {  // the card shows the wage in every layer
    assert.ok(card(prepare(poor, layer), poor.occupations[1]).includes(
      "<b>2.000.000</b> dinara godišnje · RZS · manje pouzdano<p>"));
  }
  const scores = prepare(poor, "ilo");  // the marker belongs to the wage, never to a score or to the employed
  assert.ok(panel(scores, "2").includes("<b>55</b> od 100 · ILO"));
  assert.ok(!panel(scores, "2").includes("manje pouzdano"));
});

test("In Cyrillic the page reads the Cyrillic the pipeline stored", () => {
  globalThis.location = { search: "?script=cyr" };
  try {
    const html = panel(prepare(data, "ilo"), "25");
    assert.ok(html.includes(toCyrillic("Softverski stručnjaci")));
    assert.ok(html.includes(toCyrillic("Zanimanja")));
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
  // A row is a div with two siblings: the button that switches the layer and the button for the source.
  assert.equal((wageRow.match(/<button/g) || []).length, 2);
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
