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

// The label a tile can hold (D12, defect 4; reworked in the fix rounds B2 and F1). Input: the
// tile's box, the name, and each figure with the mark it carries — every figure is measured by its
// own letters, not by the widest of them. Output: the type sizes, the number of name lines, whether
// the figures stand in a row, how many figures stay, and the name to set — cut at a word boundary
// with an ellipsis when a word does not fit a line of the box — or null when not even the name
// fits. The ladder: the type steps down (to the readability floor of 12 and 14 px), then a tile
// that is short and wide sets its figures in one row instead of a column, then the name gives up
// lines, then all but one figure, then the name alone, then nothing at all. Where the sketch's own
// sizes fit, they are returned unchanged. A name is never broken inside a word: the stylesheet
// wraps it between words only (`overflow-wrap: normal`), and the model here wraps the same way.
const NAME_FLOOR = 12;   // px, the floor of the name
const FIG_FLOOR = 14;    // px, the readability floor of a stepped-down figure
const DIGIT_EM = 0.60;   // the width of a digit in em (PT Serif 700 measures 0.583 on the canvas)
const SEP_EM = 0.34;     // the thousands dot or the decimal comma (measured 0.333)
const GAP_EM = 0.35;     // the column gap between figures of one row, as the stylesheet sets it
const MARK_MIN = 11;     // px, the marks are never set smaller than this (fix round B7)
// The whole box of a mark — glyphs, padding, border, margin — in units of the mark's font size,
// measured on the rendered page at the 11 px floor on both Chromium builds (the shell draws PT
// Sans Narrow wider than the full browser: rzs 2.16 vs 1.86, ilo 1.92 vs 1.76, model 3.38 vs
// 2.91 of 11 px); the wider build is the constant. The old table (1.36/1.13/2.20 for the glyphs
// alone) ran ~30 % under the real boxes and let figure rows wrap their digits.
const MARK_BOX = { rzs: 2.1, ilo: 1.95, model: 3.45 };
const LINE = 1.22;       // the rendered line height of the name (A2): the stylesheet sets 1.22,
                         // measured as the smallest value whose box covers PT Serif's content
                         // area on both Chromium builds; the model promises the same box
const FIG_GAP = 1.6;     // the gap between the name and its figures: the figures' real margin-top, measured
// The height of one line of figures, measured in the page's own classes on both Chromium builds
// (both agreed to a hundredth of a pixel): a 14 px figure line is 23.13 px, an 18 px one 25.75,
// a 21.2 px one 28.03, a 27.2 px one 35.89, a 56 px one 73.91. The raised mark of the figure
// (max(.52em, 11px) of the figure, padded, since fix round B7) rules the line, so the height is
// piecewise at the mark's 11 px floor — f = 11/.52 ≈ 21.15: below it the mark is constant and
// the line is 0.653·f + 13.98, above it the mark grows with the figure and the line is 1.32·f.
// The constants keep about 1.5–2 % of margin, on the safe side (the fit must never promise a
// shorter label than the page renders); the unit test pins them against the measured table.
const FIG_MARK_FLOOR = 11 / 0.52;   // the figure size at which the mark's .52em overtakes 11 px
const FIG_LINE_LOW_A = 0.66;        // × figure size, below the mark floor (measured 0.653)
const FIG_LINE_LOW_B = 14.3;        // px, below the mark floor (measured 13.98)
const FIG_LINE_HIGH = 1.34;         // × figure size, above it (measured 1.32)

// One line of figures at `fig` px, as the page renders it (A2).
export function figureLineHeight(fig) {
  return fig <= FIG_MARK_FLOOR ? FIG_LINE_LOW_A * fig + FIG_LINE_LOW_B : FIG_LINE_HIGH * fig;
}

// One line of the name at `size` px (A2), for the tests and for the height model below: the
// rendered box of the stylesheet's 1.22 line-height.
export const nameLineHeight = (size) => LINE * size;
const SAFETY = 1.02;     // the measured figure widths carry 2 % — the mark constants are already the wider build's
// The advance of one letter of a name, in twelfths of an em, PT Serif 700 as the page renders it
// (measured on the canvas at 12 px, where every name the fit steps down to is set; Latin,
// Serbian Cyrillic, digits and the marks a name carries). An unknown character counts as the
// commonest width. The letters differ, so a name is measured word by word — never by its length.
const ADVANCE = new Map(Object.entries({
  a: 7, b: 7, c: 6, d: 8, e: 7, f: 4, g: 8, h: 8, i: 4, j: 4, k: 7, l: 4, m: 12, n: 8, o: 8,
  p: 7, q: 8, r: 5, s: 6, t: 5, u: 8, v: 6, w: 9, x: 7, y: 6, z: 7,
  A: 9, B: 8, C: 8, D: 9, E: 7, F: 7, G: 9, H: 9, I: 4, J: 4, K: 8, L: 7, M: 11, N: 9, O: 10,
  P: 8, Q: 10, R: 8, S: 7, T: 8, U: 9, V: 9, W: 12, X: 9, Y: 8, Z: 9,
  0: 7, 1: 7, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 7, 8: 7, 9: 7,
  "š": 6, "č": 6, "ć": 7, "ž": 7, "đ": 8, "Š": 7, "Č": 8, "Ć": 8, "Ž": 9, "Đ": 9,
  " ": 3, ".": 4, ",": 4, ":": 4, ";": 4, "'": 3, "’": 4, '"': 5, "-": 5, "–": 8, "…": 12,
  "(": 5, ")": 4, "/": 4, "„": 6, "“": 6, "«": 6, "»": 6, "&": 10, "+": 7, "%": 11,
  "а": 7, "б": 8, "в": 7, "г": 6, "д": 8, "ђ": 8, "е": 7, "ж": 10, "з": 7, "и": 8, "ј": 4,
  "к": 7, "л": 7, "љ": 10, "м": 10, "н": 8, "њ": 11, "о": 8, "п": 8, "р": 7, "с": 6, "т": 6,
  "ћ": 8, "у": 6, "ф": 10, "х": 7, "ц": 8, "ч": 7, "џ": 8, "ш": 10,
  "А": 9, "Б": 8, "В": 8, "Г": 7, "Д": 11, "Ђ": 10, "Е": 7, "Ж": 12, "З": 7, "И": 9, "Ј": 4,
  "К": 8, "Л": 9, "Љ": 12, "М": 11, "Н": 9, "Њ": 12, "О": 10, "П": 9, "Р": 8, "С": 8, "Т": 8,
  "Ћ": 10, "У": 8, "Ф": 11, "Х": 9, "Ц": 10, "Ч": 8, "Џ": 9, "Ш": 12,
}));
const emOf = (ch) => (ADVANCE.get(ch) ?? 7) / 12;
// A word the model judges to fit carries a twentieth of headroom (the per-letter advances of the
// other sizes and the other Chromium build wobble by a few percent around the 12 px table), so the
// cut errs toward the ellipsis, never toward a clipped word.
const NAME_SAFETY = 1.05;
// One run of letters between the breaks a wrap may use — spaces and, as the browser breaks after a
// hyphen too, hyphens — at `size`, with the safety.
const runW = (text, size) => [...text].reduce((sum, ch) => sum + emOf(ch), 0) * size * NAME_SAFETY;
// The greedy wrap of a name over lines of `width` px, exactly as the stylesheet's word wrap lays
// it out, over at most `maxLines` lines. The name the page must set is returned: the whole name
// when it fits its lines, or — cut — its first words over exactly the lines it kept, ending with
// the ellipsis glued to the last word kept (A4: no space before it, so no line can ever hold a
// lone ellipsis, and the ellipsis must fit the line it joins; if no kept word can carry it, the
// name is given up entirely). `cut` says whether words were dropped; `fits` is false when not
// even one word can be kept. `cut` with an unbounded maxLines means a single word is wider than
// any line — the caller that promised the whole name refuses such a size.
function wrapName(name, size, width, maxLines = Infinity) {
  const parts = name.split(/([\s-]+)/);
  const lines = [[]];  // the indices of the words on each line
  let stop = parts.length;  // the index where the name ends: parts.length when nothing is dropped
  for (let k = 0; k < parts.length && k < stop; k += 2) {
    const line = lines[lines.length - 1];
    const widthOf = (indices) => indices.reduce((sum, i) => sum + runW(parts[i] + (parts[i + 1] ?? ""), size), 0);
    if (runW(parts[k], size) > width) { stop = k; break; }  // no line holds this word
    if (line.length && widthOf([...line, k]) > width) {
      if (lines.length >= maxLines) { stop = k; break; }  // the lines are full: the name ends here
      lines.push([k]);
    } else {
      line.push(k);
    }
  }
  const whole = stop >= parts.length;
  let kept = lines.flat(), fits = kept.length > 0, cut = !whole && fits;
  if (cut) {
    // the ellipsis joins the last line: give back words until word + "…" holds that line
    const ellipsis = runW("…", size);
    while (fits) {
      const last = lines[lines.length - 1];
      const candidate = last.reduce((sum, i) => sum + runW(parts[i] + (parts[i + 1] ?? ""), size), 0);
      if (candidate - runW(parts[last[last.length - 1] + 1] ?? "", size) + ellipsis <= width) break;
      last.pop();
      if (!last.length) { lines.pop(); if (!lines.length) { fits = false; break; } }
    }
    kept = lines.flat();
  }
  const shown = kept.map((i) => parts[i] + (i + 1 < parts.length ? parts[i + 1] : "")).join("").replace(/[\s-]+$/, "");
  return { lines: lines.length, name: cut ? shown + "…" : shown, fits, cut };
}

export function fitLabel(width, height, name, figures = []) {
  const round1 = (value) => Math.round(value * 10) / 10;
  const innerW = width - 12, innerH = height - 12;
  if (innerW <= 0 || innerH <= 0) return null;
  const s = Math.sqrt(width * height);
  const baseName = round1(Math.max(NAME_FLOOR, Math.min(26, 0.0526 * s)));
  const baseFig = round1(Math.max(18, Math.min(56, 0.1057 * s)));
  // The mark rides at max(.52em of the figure, 11 px), with its padding, its border and its margin.
  const markW = (fig, mark) => Math.max(0.52 * fig, MARK_MIN) * (MARK_BOX[mark] ?? 2.1);
  const textW = (text, fig) => [...text].reduce((sum, ch) => sum + (/[.,]/.test(ch) ? SEP_EM : DIGIT_EM) * fig, 0);
  const figuresW = (texts, fig, row) => {
    const one = (f) => textW(f.text, fig) + markW(fig, f.mark);
    const wide = row
      ? texts.reduce((sum, f) => sum + one(f), 0) + Math.max(0, texts.length - 1) * GAP_EM * fig
      : texts.reduce((wide, f) => Math.max(wide, one(f)), 0);
    return wide * SAFETY;
  };
  const heightOf = (count, size, fig, row, lines) => lines * nameLineHeight(size) + (count ? FIG_GAP : 0) +
    (row ? figureLineHeight(fig) : count * figureLineHeight(fig));
  // The largest type, stepped down from the sketch's sizes, whose label still holds the name —
  // at most `maxLines` lines of exactly the words the model keeps — and the figures beside it.
  // When the lines are unbounded, the whole name must fit: a cut there means a word is wider than
  // any line, and the type steps down instead. When the lines are capped, the rung's own cut is
  // what the page sets (the model cuts at a word boundary, with the ellipsis), so the rendered
  // name is exactly `lines` tall — nothing is left for the stylesheet's clamp to hide.
  const tryFit = (texts, row, maxLines) => {
    const steps = Math.max(0, Math.round((baseFig - FIG_FLOOR) / 0.5));
    for (let step = 0; step <= steps; step++) {
      const fig = Math.max(FIG_FLOOR, baseFig - step * 0.5);
      const size = round1(Math.max(NAME_FLOOR, Math.min(baseName, (fig / baseFig) * baseName)));
      const wrapped = wrapName(name, size, innerW, maxLines);
      if (!wrapped.fits || (maxLines === Infinity && wrapped.cut)) continue;
      if (heightOf(texts.length, size, fig, row, wrapped.lines) <= innerH &&
          (texts.length === 0 || figuresW(texts, fig, row) <= innerW))
        return { nameSize: size, figSize: texts.length ? round1(fig) : null, nameLines: wrapped.lines, figureRow: row, figures: texts.length, name: wrapped.name };
    }
    return null;
  };
  const ladder = (texts) => {
    const orientations = innerW > innerH ? [false, true] : [false];
    let found;
    for (const row of orientations) { found = tryFit(texts, row, Infinity); if (found) break; }  // the type steps down
    if (!found) {
      for (const row of orientations) {                                                    // the name gives up lines — cut, not clamped
        for (let maxLines = Math.max(1, wrapName(name, NAME_FLOOR, innerW).lines - 1); maxLines >= 1; maxLines--) {
          found = tryFit(texts, row, maxLines);
          if (found) break;
        }
        if (found) break;
      }
    }
    return found;
  };
  const fit = ladder(figures) ?? ladder(figures.slice(0, 1)) ?? ladder([]);
  if (fit) return fit;
  // The last resort before nothing (fix round B2, words since F1): the name alone at the floor,
  // wrapped between its words over exactly the lines the box's height gives, cut with the glued
  // ellipsis at the word boundary where the lines end — but only while some word can carry the
  // ellipsis on its line; a tile whose first word does not fit shows no name. The narrow tiles of
  // a 360 px map are named this way; anything narrower stays unlabeled.
  const innerLines = Math.floor((innerH - FIG_GAP) / nameLineHeight(NAME_FLOOR));
  if (name.length && innerLines >= 1) {
    const wrapped = wrapName(name, NAME_FLOOR, innerW, innerLines);
    if (wrapped.fits) {
      return { nameSize: NAME_FLOOR, figSize: null, nameLines: wrapped.lines, figureRow: false, figures: 0, name: wrapped.name };
    }
  }
  return null;
}
