import assert from "node:assert/strict";
import { test } from "node:test";
import { finding } from "../../site/js/finding.js";
import { prepare } from "../../site/js/panel.js";
import { toCyrillic } from "../../site/js/script.js";
import { sample } from "./sample.js";

const data = sample();
const text = (html) => html.replace(/<[^>]+>/g, "");

test("On the whole map the finding counts the employed and names the most exposed group", () => {
  const lines = finding(prepare(data, "ilo"), null);
  assert.equal(text(lines[0]), "U Srbiji je 2025. radilo 1.600 ljudi.");
  assert.equal(text(lines[1]), "Najveću prosečnu ocenu izloženosti ima glavna grupa Stručnjaci i umetnici: 55 od 100.");
  assert.ok(lines[1].includes('data-code="2"'));
  // G1: the colon rides inside the button's own text, glued to the name's last word, so no line
  // of the finding can open with it.
  assert.ok(lines[1].includes("umetnici:</button>"), lines[1]);
  assert.ok(!lines[1].includes("</button>:"), lines[1]);
});

test("In the wage layer the finding leads with the wage and its year", () => {
  const lines = finding(prepare(data, "wage"), null);
  assert.equal(text(lines[0]), "Najvišu prosečnu godišnju zaradu u 2022. imala je glavna grupa Stručnjaci i umetnici: 2.000.000 dinara.");
  assert.equal((lines[0].match(/class="src"/g) || []).length, 1);  // the lead figure carries its one mark
  assert.ok(lines[0].includes("fig-lead"));  // it is still the lead figure of the page
});

test("Inside a group the finding counts its people and says the average; what is missing says so", () => {
  const lines = finding(prepare(data, "ilo"), "9");
  assert.equal(text(lines[0]), "U glavnoj grupi Jednostavna zanimanja radi 600 ljudi · manje pouzdano.");
  assert.equal(text(lines[1]), "Za ovu grupu nema ocene ILO-a.");
  const bare = finding(prepare(data, "ilo"), "95");
  assert.equal(text(bare[0]), "Za podgrupu Ulični prodavci broj zaposlenih nije objavljen.");
});

test("Every figure of a finding has exactly one source, and no other number is loose", () => {
  for (const layer of ["ilo", "model", "wage"]) {
    for (const code of [null, "2", "9", "25", "95"]) {
      for (const line of finding(prepare(data, layer), code)) {
        for (const fig of line.match(/<span class="fig">.*?<\/button><\/span>/g) ?? []) {
          assert.equal((fig.match(/class="src"/g) ?? []).length, 1, fig);
        }
        const rest = line.replace(/<span class="fig">.*?<\/button><\/span>/g, "").replace(/\d{4}\./g, "")
          .replace(/ od 100/g, "").replace(/ od 10/g, "");
        assert.ok(!/\d/.test(rest), rest);
      }
    }
  }
});

test("An occupation has no finding", () => {
  assert.equal(finding(prepare(data, "ilo"), "2512"), null);
});

test("When no group holds a value, the finding is only the sentence with the employed", () => {
  const bare = sample();
  bare.occupations = [];  // no scored occupation: no group has an ilo or a model value
  for (const layer of ["ilo", "model"]) {
    const lines = finding(prepare(bare, layer), null);
    assert.equal(lines.length, 1, lines.join(" | "));
    assert.equal(text(lines[0]), "U Srbiji je 2025. radilo 1.600 ljudi.");
  }
  const noWage = sample();
  noWage.groups.forEach((group) => { group.wage_annual_mean = null; group.wage_annual_median = null; });
  const lines = finding(prepare(noWage, "wage"), null);
  assert.equal(lines.length, 1, lines.join(" | "));
  assert.equal(text(lines[0]), "U Srbiji je 2025. radilo 1.600 ljudi.");
});

test("In Cyrillic the finding fills its placeholders before the text changes script", () => {
  globalThis.location = { search: "?script=cyr" };
  try {
    for (const layer of ["ilo", "model", "wage"]) {
      const lines = finding(prepare(data, layer), null).concat(finding(prepare(data, layer), "25"));
      assert.ok(!lines.some((line) => line.includes("{")), lines.join(" | "));
    }
    assert.ok(finding(prepare(data, "ilo"), null)[0].includes(toCyrillic("U Srbiji je 2025. radilo")));
  } finally {
    delete globalThis.location;
  }
});
