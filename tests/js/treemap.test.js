import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { colorFor, figureLineHeight, fitLabel, layout, mean, nameLineHeight, occupationValue, scaleMax, STEPS, textColor, tileValue, valueCaption, valueText, wageMax } from "../../site/js/treemap.js";

// d3 is vendored as a script for the browser. In Node it runs the way a browser runs a classic script: a require()
// would read it as an ES module, because this package declares that type.
const d3 = (() => {
  const module = { exports: {} };
  const source = readFileSync(new URL("../../site/vendor/d3.v7.min.js", import.meta.url), "utf8");
  new Function("module", "exports", source)(module, module.exports);
  return module.exports;
})();

const occupation = (score, model) => ({ ilo: { score }, llm: model === null ? null : { score: model } });

test("The mean leaves out what has no value, and is null when nothing has one", () => {
  assert.equal(mean([2, 4]), 3);
  assert.equal(mean([2, null, 4, undefined]), 3);
  assert.equal(mean([null]), null);
  assert.equal(mean([]), null);
});

test("A tile's value is the unweighted mean of the scores of its occupations", () => {
  // 90, 40 and 60 in one sub-major group, 30 in a smaller one: 55, whatever the sizes of the groups.
  const inside = [occupation(0.9, 9), occupation(0.4, null), occupation(0.6, 5), occupation(0.3, 2)];
  assert.equal(tileValue(inside, "ilo"), 55);
  assert.equal(tileValue(inside, "model"), mean([9, 5, 2]));
  assert.equal(tileValue([occupation(0.5, null)], "model"), null);
  assert.equal(tileValue(inside, "wage"), null);  // wages belong to a major group
  assert.equal(occupationValue(occupation(0.4266, 7), "ilo"), 43);
});

test("Colour: light is low, dark is high, the top of the scale is the last step", () => {
  assert.equal(colorFor("ilo", 0, 100), "#eef1f6");
  assert.equal(colorFor("ilo", 39, 100), "#cdd7e5");
  assert.equal(colorFor("ilo", 54, 100), "#9fb4cf");
  assert.equal(colorFor("ilo", 100, 100), "#14355e");
  assert.equal(colorFor("model", 10, 10), "#6b1a26");
  assert.equal(colorFor("wage", 0, 2000000), "#eef3ea");
  assert.equal(colorFor("wage", 2000000, 2000000), "#22471f");
  assert.equal(colorFor("ilo", null, 100), "#dcd6c8");
  assert.equal(colorFor("model", undefined, 10), "#dcd6c8");
});

test("Every step of every ramp carries its text at 4.5:1 or better", () => {
  const luminance = (hex) => {
    const channel = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * channel[0] + 0.7152 * channel[1] + 0.0722 * channel[2];
  };
  for (const steps of Object.values(STEPS)) {
    steps.forEach((fill, k) => {
      const text = textColor(fill);
      const [a, b] = [luminance(text), luminance(fill)].sort((x, y) => y - x);
      assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${fill} with ${text}`);
      assert.equal(k >= 3, text !== "#1c1a17");
    });
  }
  assert.equal(textColor("#dcd6c8"), "#1c1a17");  // the tile without a score
  assert.equal(textColor("#e7e1d3"), "#1c1a17");  // the tile with no value in this layer
});

test("The top of the wage scale is the highest mean wage, rounded up to a hundred thousand", () => {
  const groups = [{ wage_annual_mean: 2009371 }, { wage_annual_mean: 879025 }, { wage_annual_mean: null }];
  assert.equal(wageMax(groups), 2100000);
  assert.equal(wageMax([{ wage_annual_mean: null }]), 100000);  // no wage at all is still a scale
  assert.equal(scaleMax("wage", groups), 2100000);
  assert.equal(scaleMax("ilo", groups), 100);
  assert.equal(scaleMax("model", groups), 10);
});

test("The number of a tile, and the words under it", () => {
  assert.deepEqual([valueText("ilo", 54.4), valueCaption("ilo", 54.4)], ["54", "od 100"]);
  assert.deepEqual([valueText("model", 6.5), valueCaption("model", 6.5)], ["7", "od 10"]);
  assert.deepEqual([valueText("wage", 2009371), valueCaption("wage", 2009371)], ["2.009.371", "dinara godišnje"]);
  assert.deepEqual([valueText("wage", null), valueCaption("wage", null)], ["nije objavljeno", ""]);
  assert.deepEqual([valueText("ilo", null), valueCaption("ilo", null)], ["bez ocene ILO-a", ""]);
  assert.deepEqual([valueText("model", null), valueCaption("model", null)], ["model nije dao ocenu", ""]);
});

test("Layout: tiles fill the width by their value and a tile without a value is a strip on the right", () => {
  const members = [{ code: "11", value: 60 }, { code: "12", value: 30 }, { code: "13", value: 10 }, { code: "63", value: null }];
  const tiles = layout(d3, members, 400, 200);
  assert.deepEqual(tiles.map((tile) => tile.code), ["11", "12", "13", "63"]);
  const strip = tiles.find((tile) => tile.code === "63");
  assert.ok(strip.strip);
  assert.equal(strip.width, 14);
  assert.equal(strip.x, 400 - 14);
  assert.equal(strip.height, 200);
  const plain = tiles.filter((tile) => !tile.strip);
  for (const tile of plain) {
    assert.ok(tile.x >= 0 && tile.y >= 0 && tile.x + tile.width <= 400 - 16 + 1e-6 && tile.y + tile.height <= 200 + 1e-6);
    assert.ok(!tile.strip);
  }
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {  // no two tiles overlap
    const [first, second] = [plain[a], plain[b]];
    const apart = first.x + first.width <= second.x + 1e-6 || second.x + second.width <= first.x + 1e-6 ||
      first.y + first.height <= second.y + 1e-6 || second.y + second.height <= first.y + 1e-6;
    assert.ok(apart, `${first.code} overlaps ${second.code}`);
  }
  const total = plain.reduce((sum, tile) => sum + tile.width * tile.height, 0);
  assert.ok(total > (400 - 16) * 200 * 0.9 && total <= (400 - 16) * 200, String(total));
  // The biggest tile has the biggest area.
  const area = (code) => { const tile = tiles.find((t) => t.code === code); return tile.width * tile.height; };
  assert.ok(area("11") > area("12") && area("12") > area("13"));
});

test("Layout: nothing without a value means no strip; nothing with a value means strips only", () => {
  const tiles = layout(d3, [{ code: "95", value: null }, { code: "25", value: 100 }], 300, 150);
  assert.equal(tiles.filter((tile) => tile.strip).length, 1);
  assert.equal(tiles.find((tile) => tile.code === "25").width, 300 - 16);
  const only = layout(d3, [{ code: "95", value: null }], 300, 150);
  assert.deepEqual(only.map((tile) => tile.code), ["95"]);
});

// A2: the height model's constants are measured in the browser, on the page's own classes
// (.tile-label, .tile-name, .tile-figures with a real figure and mark), on both Chromium builds,
// which agreed to a hundredth of a pixel. A name line needs 1.19–1.25 em of content (measured as
// the scrollHeight of a one-line name at the old 1.15 line-height: 14 px at 12, 17 at 14, 20 at
// 16, 25 at 20, 31 at 26); the measured smallest line-height whose box covers that content
// everywhere (12–26 px, 1–4 lines, both builds) is 1.22 — 1.20 and 1.21 still leave 2 px at
// about 23 px — so the stylesheet sets 1.22 and the model promises the same box. A figure line
// is ruled by the raised mark (max(.52em, 11px) with its padding, since fix round B7), piecewise
// at the mark's 11 px floor (f = 11/.52 ≈ 21.15): below it 0.653·f + 13.98, above it 1.32·f.
// The constants keep about 1.5–2 % of margin, on the safe side.
const MEASURED = {
  name: [[12, 14], [13, 16], [14, 17], [15, 18], [16, 20], [18, 22], [20, 25], [24, 29], [26, 31]],
  figure: [[14, 23.13], [16, 24.42], [18, 25.75], [20, 27.05], [21.2, 28.03], [22, 29.34], [27.2, 35.89], [36, 47.5], [56, 73.91]],
};

test("The height model keeps the measured line heights, its margin on the safe side", () => {
  for (const [size] of MEASURED.name) {
    // the name model is the stylesheet's measured box, exactly
    assert.equal(nameLineHeight(size), 1.22 * size, `a name line at ${size}`);
  }
  for (const [size, height] of MEASURED.figure) {
    assert.ok(figureLineHeight(size) >= height, `a figure line at ${size}: model ${figureLineHeight(size)} < measured ${height}`);
    assert.ok(figureLineHeight(size) <= height * 1.03, `a figure line at ${size}: model ${figureLineHeight(size)} far over measured ${height}`);
  }
  // the regime of the mark changes at its 11 px floor
  assert.ok(figureLineHeight(21) < figureLineHeight(22) && figureLineHeight(21) < figureLineHeight(14) * 2);
  assert.ok(Math.abs(figureLineHeight(21.2) - figureLineHeight(21)) < 1.5, "the two regimes meet at the floor");
  // G3: the gap between the name and its figures is the measured 1.6 px — at the desk's first
  // tile (281.5 × 51.8) the row of two figures misses a 2 px gap by 0.4 px and fits a 1.6 one,
  // so the tile keeps both its figures.
  const fit = fitLabel(281.5, 51.8, "Rukovodioci (direktori), funkcioneri i zakonodavci",
    [ILO_FIG("36"), RZS_FIG("114.500")]);
  assert.ok(fit, "the desk's first tile holds a label");
  assert.equal(fit.figures, 2, JSON.stringify(fit));
  assert.equal(fit.figSize, 14, JSON.stringify(fit));
});

// The fit of a tile's label (D12, defect 4; fix round B2): the label a tile can hold, or nothing.
// Input: the tile's box, the name, and each figure with the mark it carries, because every figure
// is measured by its own letters. The ladder: the type steps down (to the readability floor of 12
// and 14 px), then a tile that is short and wide sets its figures in one row, then the name gives
// up lines, then all but one figure, then the name alone, then nothing at all.
const ILO_FIG = (text) => ({ text, mark: "ilo" });
const RZS_FIG = (text) => ({ text, mark: "rzs" });

test("A label keeps the sketch's sizes on a tile where they fit, at both floors and both ceilings", () => {
  // sqrt(300*220) = 256.9: name .0526*s = 13.5, figure .1057*s = 27.2, everything fits by far.
  assert.deepEqual(fitLabel(300, 220, "Stručnjaci i umetnici", [ILO_FIG("39"), RZS_FIG("539.500")]),
    { nameSize: 13.5, figSize: 27.2, nameLines: 1, figureRow: false, figures: 2, name: "Stručnjaci i umetnici" });
  assert.deepEqual(fitLabel(1000, 800, "Zanatlije i srodni", [ILO_FIG("17"), RZS_FIG("328.700")]),
    { nameSize: 26, figSize: 56, nameLines: 1, figureRow: false, figures: 2, name: "Zanatlije i srodni" });
  // The floors of the sketch hold in a tile that is small but still roomy enough.
  assert.deepEqual(fitLabel(140, 110, "Vojna zanimanja", [ILO_FIG("17"), RZS_FIG("20.300")]),
    { nameSize: 12, figSize: 18, nameLines: 1, figureRow: false, figures: 2, name: "Vojna zanimanja" });
});

test("A label steps its type down, or turns its figures into a row, when the sketch's sizes do not fit", () => {
  // The 92x154 tile whose figures went unnamed before the fix round: "434.100" and its mark step
  // below the figure floor to 14 px and both figures stay, in a column.
  assert.deepEqual(fitLabel(92, 154, "Uslužna i trgovačka zanimanja", [ILO_FIG("26"), RZS_FIG("434.100")]),
    { nameSize: 12, figSize: 14, nameLines: 3, figureRow: false, figures: 2, name: "Uslužna i trgovačka zanimanja" });
  // 162x61, the tile that was cut at 1280x720 (defect 4): the column no longer holds, so the two
  // figures stand in one row.
  assert.deepEqual(fitLabel(162, 61, "Rukovođenje", [ILO_FIG("63"), RZS_FIG("551.100")]),
    { nameSize: 12, figSize: 18, nameLines: 1, figureRow: true, figures: 2, name: "Rukovođenje" });
  // A tall narrow tile keeps the column of figures.
  const tall = fitLabel(110, 320, "Zanatlije i srodni", [ILO_FIG("17"), RZS_FIG("328.700")]);
  assert.equal(tall.figureRow, false);
  assert.equal(tall.figSize >= 14 && tall.figSize < 20, true, String(tall.figSize));
});

test("A label gives up name lines, then keeps one figure, then the name alone, then nothing", () => {
  // A long name on a small tile: the name is clamped before anything is cut by the box.
  const long = "Rukovođenje (direktori, funkcioneri i zakonodavci)";
  const clamped = fitLabel(120, 90, long, [ILO_FIG("17"), RZS_FIG("328.700")]);
  assert.ok(clamped, "a 120x90 tile still holds a name and two figures");
  assert.equal(clamped.nameLines < Math.ceil(long.length / Math.floor(108 / (0.56 * 12))), true, JSON.stringify(clamped));
  // One figure beside the name comes before the name alone.
  assert.deepEqual(fitLabel(130, 55, "Zanatlije i srodni", [ILO_FIG("17"), RZS_FIG("2.009.371")]),
    { nameSize: 12, figSize: 18, nameLines: 1, figureRow: false, figures: 1, name: "Zanatlije i srodni" });
  // The name alone: the figures and their marks are wider than the tile; the whole name still
  // wraps into four lines of whole words, so it stands uncut.
  assert.deepEqual(fitLabel(96, 160, long, [RZS_FIG("2.269.852"), RZS_FIG("114.500")]),
    { nameSize: 12, figSize: null, nameLines: 4, figureRow: false, figures: 0, name: long });
  // A name cut at a word boundary, the ellipsis glued to the word it keeps (A4): on the 80 px tile
  // "postrojenjima," is wider than any line, so the name ends at the boundary before it, and "i"
  // can carry the ellipsis on its line.
  const cut = fitLabel(80, 202, "Rukovaoci mašinama i postrojenjima, montieri i vozači", [ILO_FIG("20"), RZS_FIG("347.600")]);
  assert.deepEqual(cut,
    { nameSize: 12, figSize: null, nameLines: 3, figureRow: false, figures: 0, name: "Rukovaoci mašinama i…" });
  assert.ok(!cut.name.includes("postrojenjima") && !cut.name.includes("montieri") && !cut.name.includes("vozači"),
    JSON.stringify(cut));
  assert.ok(!cut.name.includes(" …") && !cut.name.endsWith(" …"), "no space before the ellipsis");
  // The 78 px tile cannot be named at all: "Rukovaoci" alone fits its 66 px line, but
  // "Rukovaoci…" (62 + 12 real px) does not, and a lone ellipsis on the next line is forbidden
  // (A4) — measured reason, see the report.
  assert.equal(fitLabel(78, 202, "Rukovaoci mašinama i postrojenjima, montieri i vozači", [ILO_FIG("20"), RZS_FIG("347.600")]), null);
  // Nothing at all: not even the longest word of the name fits the width, or one line of the name
  // the height — on such a tile the label is hidden, as today.
  assert.equal(fitLabel(46, 200, "Zanatlije i srodni", []), null);
  assert.equal(fitLabel(45, 200, "Zanatlije i srodni", []), null);
  assert.equal(fitLabel(100, 25, "Rukovođenje (direktori, funkcioneri i zakonodavci)", []), null);
  // A tile whose first word does not fit its lines shows no name at all — no mid-word break.
  assert.equal(fitLabel(68, 200, "Zanatlije i srodni", []), null);
  // A tile with no figures keeps a bare name (whole words), or nothing.
  assert.deepEqual(fitLabel(120, 90, "Zanatlije i srodni", []),
    { nameSize: 12, figSize: null, nameLines: 2, figureRow: false, figures: 0, name: "Zanatlije i srodni" });
});
