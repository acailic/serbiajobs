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
