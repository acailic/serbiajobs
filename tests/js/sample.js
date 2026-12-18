// A small site/data.json for the tests of the page: two major groups, three sub-major groups, four occupations.
import { toCyrillic } from "../../site/js/script.js";

export const both = (latin) => ({ lat: latin, cyr: toCyrillic(latin) });
export const synonyms = (lat) => ({ lat, cyr: lat.map(toCyrillic) });

const occupation = (code, name, score, llm, extra = {}) => ({
  code, name: both(name), name_source: "rzs", synonyms: synonyms([]), title_en: name,
  submajor: code.slice(0, 2), group: code[0],
  ilo: { score, sd: 0.05, category: "Exposed: Gradient 2", category_sr: both("Umerena izloženost."), tasks: 6 },
  llm,
  ...extra,
});

export function sample() {
  return {
    meta: {
      lfs: { year: 2025, retrieved: "2026-12-18T10:20:57+00:00" },
      wages: { year: 2022 },
      llm: { model: "glm-test", scored: "2026-12-18T11:00:00+00:00" },
      counts: { occupations: 4, submajors: 3, groups: 2 },
    },
    groups: [
      { code: "2", name: both("Stručnjaci i umetnici"), employed: 1000, reliability: "ok",
        wage_annual_mean: 2000000, wage_annual_median: 1400000, wage_reliability: "ok" },
      { code: "9", name: both("Jednostavna zanimanja"), employed: 600, reliability: "low",
        wage_annual_mean: null, wage_annual_median: null, wage_reliability: "none" },
    ],
    submajors: [
      { code: "25", name: both("Softverski stručnjaci"), group: "2", employed: 600, reliability: "ok" },
      { code: "26", name: both("Pravni stručnjaci"), group: "2", employed: 400, reliability: "ok" },
      { code: "95", name: both("Ulični prodavci"), group: "9", employed: null, reliability: "low" },
    ],
    occupations: [
      occupation("2511", "Programeri aplikacija", 0.4, null),
      occupation("2512", "Programeri softvera", 0.9,
        { score: 9, rationale: { lat: "Skoro svi <zadaci> su na računaru & više.",
          cyr: toCyrillic("Skoro svi zadaci su na računaru i više.") } }),
      occupation("2519", "Sistem-analitičari", 0.6, { score: 5, rationale: both("Pola zadataka je na računaru.") }),
      occupation("2619", "Legal and Social Professionals", 0.3, { score: 2, rationale: both("Zadaci su uglavnom lični.") },
        { name_source: "isco-en" }),
    ],
  };
}
