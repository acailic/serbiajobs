// Numbers on the page. Every function here prints a value that a source published, rounded only for display.
import { ui } from "./strings.js";

const NUMBER = new Intl.NumberFormat("de-DE");  // thousands separated by a dot, as numbers are written in Serbian

export const missing = (value) => value === null || value === undefined;
export const round100 = (value) => Math.round(value / 100) * 100;
export const iloScore = (score) => Math.round(score * 100);

export function employed(value) {
  return missing(value) ? ui("notPublished") : NUMBER.format(round100(value));
}

export function wage(value) {
  return missing(value) ? ui("notPublished") : NUMBER.format(value);
}

// A model score to one decimal, with the comma the page writes numbers with: "7,0".
export const decimal = (value) => value.toFixed(1).replace(".", ",");
