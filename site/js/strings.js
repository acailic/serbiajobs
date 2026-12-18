// The words of the interface, written in Serbian Latin. ui(key) and t(text) give them in the script of the page.
import { currentScript, toCyrillic } from "./script.js";

export const STRINGS = {
  siteTitle: "AI i zanimanja u Srbiji",
  tagline: "Mapa tržišta rada Srbije obojena po izloženosti veštačkoj inteligenciji.",
  searchLabel: "Pretraga zanimanja",
  searchPlaceholder: "Traži zanimanje, bilo kojim pismom…",
  searchHint: "Kucaj „/“ za pretragu.",
  noResults: "Ništa ne odgovara.",
  layerLabel: "Boja pokazuje",
  layerIlo: "Izloženost po ILO-u",
  layerModel: "Ocena modela",
  layerWage: "Zarada",
  low: "nisko",
  high: "visoko",
  notPublished: "nije objavljeno",
  lessReliable: "manje pouzdano",
  employed: "zaposlenih",
  areaNote: "Površina pločice je broj zaposlenih. Pojedinačno zanimanje nema svoj broj zaposlenih, pa sva " +
    "zanimanja u podgrupi imaju istu površinu.",
  allGroups: "Sve grupe",
  crumbsLabel: "Put do onoga što je otvoreno",
  groupsHeading: "Glavne grupe zanimanja",
  submajorsHeading: "Podgrupe",
  occupationsHeading: "Zanimanja",
  byIlo: "Poredana po izloženosti po ILO-u, od najviše.",
  noOccupations: "Klasifikacija ISCO-08 ovu podgrupu ne deli na zanimanja.",
  synonyms: "Drugi nazivi",
  code: "Šifra",
  group: "Glavna grupa",
  submajor: "Podgrupa",
  cardIlo: "Izloženost po ILO-u",
  cardNoModel: "Model nije dao ocenu za ovo zanimanje.",
  cardWage: "Prosečna godišnja zarada u glavnoj grupi",
  wageCoverage: "Istraživanje o strukturi zarada pokriva firme sa 10 i više zaposlenih i ne pokriva Kosovo i Metohiju.",
  share: "Podeli",
  copied: "Veza je kopirana.",
  copyFailed: "Kopiranje nije uspelo. Veza za kopiranje:",
  openPage: "Stranica zanimanja",
  back: "Nazad na podgrupu",
  mapLabel: "Mapa zanimanja",
  of100: "od 100",
  of10: "od 10",
  perYear: "dinara godišnje",
  close: "Zatvori",
  methodTitle: "Odakle brojevi",
  methodOpen: "Odakle brojevi?",
  noSerbianName: "RZS nema srpski naziv za ovo zanimanje; prikazan je naziv na engleskom.",
  noScore: "bez ocene ILO-a",
  noModelScore: "model nije dao ocenu",
  submajorNoWage: "zarada podgrupe nije objavljena",
  failedToLoad: "Podaci se nisu učitali. Otvorite sajt preko servera:",
};

// A command is an identifier: it stays as written in both scripts.
export const SERVE_COMMAND = "uv run python -m pipeline serve";

export function t(text) {
  return currentScript() === "cyr" ? toCyrillic(text) : text;
}

export function ui(key) {
  return t(STRINGS[key]);
}
