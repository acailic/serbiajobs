// Values, colours and the layout of the map. Every number comes from site/data.json; nothing is estimated here.
import { iloScore, missing, wage } from "./format.js";
import { ui } from "./strings.js";

export const LAYERS = ["ilo", "model", "wage"];
export const GREY = "#dcd6c8";    // a tile without a scored occupation
export const NEUTRAL = "#e7e1d3";  // a tile with no value in this layer
// Five steps from low to high, one ramp per layer; the text on steps 0–2 is ink, on 3–4 paper.
export const STEPS = {
  ilo: ["#eef1f6", "#cdd7e5", "#9fb4cf", "#4a6a92", "#14355e"],
  model: ["#f6e9e6", "#e3c3bc", "#cc8f85", "#8f2f3a", "#6b1a26"],
  wage: ["#eef3ea", "#cfdfc4", "#a3c294", "#3f6b36", "#22471f"],
};
const STEP_OF = new Map(Object.entries(STEPS).flatMap(([layer, steps]) => steps.map((fill, k) => [fill, k])));

export function mean(values) {
  const present = values.filter((value) => !missing(value));
  return present.length ? present.reduce((a, b) => a + b, 0) / present.length : null;
}

export function occupationValue(occupation, layer) {
  if (layer === "ilo") return iloScore(occupation.ilo.score);
  if (layer === "model") return occupation.llm ? occupation.llm.score : null;
  return null;  // wages are published for a major group only
}

// The colour of a tile is the unweighted mean of the scores of the occupations inside it.
export const tileValue = (occupations, layer) =>
  mean(occupations.map((occupation) => occupationValue(occupation, layer)));

export function wageMax(groups) {
  const top = Math.max(0, ...groups.map((group) => group.wage_annual_mean ?? 0));
  return Math.max(100000, Math.ceil(top / 100000) * 100000);  // never zero: the legend divides by it
}

export function scaleMax(layer, groups) {
  if (layer === "ilo") return 100;
  if (layer === "model") return 10;
  return wageMax(groups);
}

export function colorFor(layer, value, max) {
  if (missing(value)) return GREY;
  const steps = STEPS[layer];
  return steps[Math.min(steps.length - 1, Math.floor((value / max) * steps.length))];
}

// Ink on the light steps and on everything without a value, paper on the dark ones.
export const textColor = (fill) => ((STEP_OF.get(fill) ?? 0) >= 3 ? "#f6f1e6" : "#1c1a17");

// The number a tile prints, or the sentence that says why there is none.
export function valueText(layer, value) {
  if (!missing(value)) return layer === "wage" ? wage(value) : String(Math.round(value));
  if (layer === "wage") return ui("notPublished");
  return layer === "model" ? ui("noModelScore") : ui("noScore");
}

// The words under the number; empty when there is no number.
export function valueCaption(layer, value) {
  if (missing(value)) return "";
  if (layer === "wage") return ui("perYear");
  return layer === "model" ? ui("of10") : ui("of100");
}

export function numberLabel(layer) {
  if (layer === "wage") return ui("layerWage");
  return layer === "model" ? ui("layerModel") : ui("layerIlo");
}

// A sub-major group without a published value has no area of its own: it is drawn as a narrow strip on the right.
export const STRIP_WIDTH = 14;
export const GAP = 2;

// members: [{code, value}] → tiles [{code, value, strip, x, y, width, height}] inside width × height.
export function layout(d3, members, width, height) {
  const strips = members.filter((member) => missing(member.value));
  const published = members.filter((member) => !missing(member.value));
  const inner = Math.max(0, width - strips.length * (STRIP_WIDTH + GAP));
  const tiles = [];
  if (published.length) {
    const root = d3.hierarchy({ children: published }).sum((member) => member.value);
    d3.treemap().size([inner, height]).paddingInner(GAP).paddingOuter(0).tile(d3.treemapSquarify)(root);
    for (const leaf of root.leaves()) {
      tiles.push({
        code: leaf.data.code, value: leaf.data.value, strip: false,
        x: leaf.x0, y: leaf.y0, width: leaf.x1 - leaf.x0, height: leaf.y1 - leaf.y0,
      });
    }
  }
  strips.forEach((member, k) => {
    tiles.push({
      code: member.code, value: null, strip: true,
      x: inner + GAP + k * (STRIP_WIDTH + GAP), y: 0, width: STRIP_WIDTH, height,
    });
  });
  return tiles;
}

// The label a tile can hold (D12, defect 4). Input: the tile's box, the length of its name and the
// number of its figures. Output: the type sizes, the number of name lines, whether the figures
// stand in a row, and how many figures stay — or null when not even one figure fits beside the
// name. The ladder of the brief: the type steps down (to the readability floor of 12 and 14 px),
// then a tile that is short and wide sets its figures in one row instead of a column, then the
// name gives up lines, then all but one figure, then the tile shows no label at all. Where the
// sketch's own sizes fit, they are returned unchanged.
const NAME_FLOOR = 12;   // px, the floor of the name
const FIG_FLOOR = 14;    // px, the readability floor of a stepped-down figure
const CHAR_EM = 0.56;    // the width of a name letter in em (PT Serif 700, measured)
const FIG_EM = 6.2;      // the width of the widest figure with its mark in em ("2.009.371" RZS)
const LINE = 1.15;       // the line height of the name
const FIG_LINE = 1.32;   // one figure row: its 1.2 line and the room its raised mark keeps below it
const FIG_GAP = 2;       // the gap between the name and its figures, in px

export function fitLabel(width, height, nameLength, figureCount) {
  if (width < 72 || height < 48) return null;
  const round1 = (value) => Math.round(value * 10) / 10;
  const innerW = width - 12, innerH = height - 12;
  const s = Math.sqrt(width * height);
  const baseName = round1(Math.max(NAME_FLOOR, Math.min(26, 0.0526 * s)));
  const baseFig = round1(Math.max(18, Math.min(56, 0.1057 * s)));
  const linesFor = (size) => Math.max(1, Math.ceil(nameLength / Math.max(1, Math.floor(innerW / (CHAR_EM * size)))));
  const heightOf = (size, fig, row, lines) => lines * LINE * size + (figureCount ? FIG_GAP : 0) +
    (row ? FIG_LINE * fig : figureCount * FIG_LINE * fig);
  const widthOf = (fig, row) => figureCount === 0 ? 0
    : row ? figureCount * FIG_EM * fig + (figureCount - 1) * 3 : FIG_EM * fig;
  // The largest type, stepped down from the sketch's sizes, whose label still holds the name on
  // at most `maxLines` lines and the figures beside it.
  const tryFit = (row, maxLines) => {
    const steps = Math.max(0, Math.round((baseFig - FIG_FLOOR) / 0.5));
    for (let step = 0; step <= steps; step++) {
      const fig = Math.max(FIG_FLOOR, baseFig - step * 0.5);
      const size = round1(Math.max(NAME_FLOOR, Math.min(baseName, (fig / baseFig) * baseName)));
      const lines = Math.min(linesFor(size), maxLines);
      if (heightOf(size, fig, row, lines) <= innerH && widthOf(fig, row) <= innerW)
        return { nameSize: size, figSize: round1(fig), nameLines: lines, figureRow: row };
    }
    return null;
  };
  const orientations = innerW > innerH ? [false, true] : [false];
  let found;
  for (const row of orientations) { found = tryFit(row, Infinity); if (found) break; }  // the type steps down
  if (!found) {
    for (const row of orientations) {                                                    // the name gives up lines
      for (let maxLines = linesFor(NAME_FLOOR) - 1; maxLines >= 1; maxLines--) {
        found = tryFit(row, maxLines);
        if (found) break;
      }
      if (found) break;
    }
  }
  if (!found && figureCount > 1) {                                                       // one figure beside the name
    const one = fitLabel(width, height, nameLength, 1);
    return one ? { ...one, figures: 1 } : null;
  }
  return found ? { ...found, figures: figureCount } : null;
}
