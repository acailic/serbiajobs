// Figures and their sources: the raised mark of a source, the number of a figure, and the note of a source.
// Every value the sources published is honest only with its mark, so the mark travels with the number.
import { fill, t, ui } from "./strings.js";

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (ch) => ENTITIES[ch]);

export const RZS_DATABASE = "https://data.stat.gov.rs/?languageCode=sr-Latn";
export const ILO_REPOSITORY = "https://github.com/pgmyrek/2025_GenAI_scores_ISCO08";

// The label of a source in the script of the page. ILO is a protected name and stays Latin in both scripts.
export const SOURCE_LABEL = {
  rzs: () => t("RZS"),
  ilo: () => "ILO",
  model: () => t("model"),
};

// The source of a layer's value: wages belong to the Republic institute, the scores to their scorers.
export const SOURCE_OF = { ilo: "ilo", model: "model", wage: "rzs" };

// The raised mark of a source, as a button that opens the note about it. Inside a finding the mark
// carries no text of its own: the label is read from data-label by the stylesheet, so the sentence
// around it stays one plain sentence, and the aria-label keeps the name for a screen reader.
export function mark(source, labeled = true) {
  const label = SOURCE_LABEL[source]();
  return `<button type="button" class="src" data-source="${source}" aria-label="${ui("sourceOf")} ${label}"` +
    ` aria-expanded="false"${labeled ? `>${label}</button>` : ` data-label="${label}"></button>`}`;
}

// A value with the mark of its source: "539.500" raised "RZS", set in the narrow sans.
export const figure = (value, source) => `<span class="fig">${value}${mark(source)}</span>`;

// "Grafikon 1", "Grafikon 1.4", "Tabela 1.43": the number is the path from the whole map.
export function figureNumber(word, selection) {
  return `${word} ${["1", ...(selection ? [selection] : [])].join(".")}`;
}

// One sentence about a source, with the years and the model's name taken from site/data.json.
export function noteHtml(source, data) {
  if (source === "rzs") {
    return fill("noteRzs", {
      rzs: `<a href="${RZS_DATABASE}">${ui("rzsName")}</a>`,
      lfs: String(data.meta.lfs.year),
      wages: String(data.meta.wages.year),
    });
  }
  if (source === "ilo") {
    return fill("noteIlo", { ilo: `<a href="${ILO_REPOSITORY}">${ui("iloName")}</a>` });
  }
  return fill("noteModel", { model: `<code>${escapeHtml(data.meta.llm.model)}</code>` });
}
