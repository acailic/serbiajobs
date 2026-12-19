import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { colorFor, fitLabel, layout, mean, occupationValue, scaleMax, STEPS, textColor, tileValue, valueCaption, valueText, wageMax } from "../../site/js/treemap.js";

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

// The fit of a tile's label (D12, defect 4): the label a tile can hold, or nothing. The ladder of
// the brief: the type steps down, then a short wide tile puts its figures in one row, then the
// name gives up lines, then all but one figure, then the tile shows no label at all.
test("A label keeps the sketch's sizes on a tile where they fit, at both floors and both ceilings", () => {
  // sqrt(300*220) = 256.9: name .0526*s = 13.5, figure .1057*s = 27.2, everything fits by far.
  const roomy = fitLabel(300, 220, 21, 2);
  assert.deepEqual(roomy, { nameSize: 13.5, figSize: 27.2, nameLines: 1, figureRow: false, figures: 2 });
  assert.deepEqual(fitLabel(1000, 800, 8, 2), { nameSize: 26, figSize: 56, nameLines: 1, figureRow: false, figures: 2 });
  // The floors of the sketch hold in a tile that is small but still roomy enough.
  assert.deepEqual(fitLabel(140, 110, 15, 2), { nameSize: 12, figSize: 18, nameLines: 1, figureRow: false, figures: 2 });
});

test("A label steps its type down when the sketch's sizes would not fit", () => {
  // 162x61 is the tile whose figures were cut at 1280x720 (defect 4): two figures at the floor no
  // longer hold, so the tile keeps its name and the layer's figure — one figure, never a cut.
  assert.deepEqual(fitLabel(162, 61, 12, 2), { nameSize: 12, figSize: 18, nameLines: 1, figureRow: false, figures: 1 });
  // A tile too short for even the stepped-down column turns its figures into one row.
  const flattened = fitLabel(200, 52, 12, 2);
  assert.equal(flattened.figureRow, true);
  assert.equal(flattened.figSize < 18 && flattened.figSize >= 14, true, String(flattened.figSize));
  assert.equal(flattened.nameSize, 12);
  // A tall narrow tile keeps the column of figures.
  const tall = fitLabel(110, 320, 20, 2);
  assert.equal(tall.figureRow, false);
  assert.equal(tall.figSize <= 18 && tall.figSize >= 14, true, String(tall.figSize));
});

test("A label gives up name lines, then keeps one figure, then gives up entirely", () => {
  // A long name on a small tile: the name is clamped before anything is cut by the box.
  const clamped = fitLabel(120, 90, 60, 2);
  assert.equal(clamped.nameLines < Math.ceil(60 / Math.floor(108 / (0.56 * 12))), true, JSON.stringify(clamped));
  assert.ok(clamped, "a 120x90 tile still holds a name and two figures");
  // One figure beside the name is the last rung before no label.
  const one = fitLabel(130, 55, 40, 2);
  assert.deepEqual(one, { nameSize: 12, figSize: 18, nameLines: 1, figureRow: false, figures: 1 });
  // Nothing at all: below the 72x48 box the label is hidden, as today.
  assert.equal(fitLabel(60, 200, 20, 2), null);
  assert.equal(fitLabel(100, 40, 20, 2), null);
  // A tile with no figures keeps a bare name, or nothing.
  assert.deepEqual(fitLabel(120, 90, 12, 0), { nameSize: 12, figSize: 18, nameLines: 1, figureRow: false, figures: 0 });
});
