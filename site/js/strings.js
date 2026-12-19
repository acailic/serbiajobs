// The words of the interface, written in Serbian Latin. ui(key) and t(text) give them in the script of the page.
import { currentScript, toCyrillic } from "./script.js";

export const STRINGS = {
  siteTitle: "Veštačka inteligencija i zanimanja u Srbiji",
  bulletin: "Statistički bilten",
  dataFor: "Podaci za {year}. godinu",
  subtitle: "Izloženost po ILO-u, ocena modela i zarada po grupama zanimanja",
  tagline: "Mapa tržišta rada Srbije obojena po izloženosti veštačkoj inteligenciji.",
  searchLabel: "Pretraga zanimanja",
  searchPlaceholder: "Traži zanimanje, bilo kojim pismom…",
  searchPlaceholderShort: "Traži zanimanje…",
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
  crumbsEntry: "Put do zanimanja",
  groupsHeading: "Glavne grupe zanimanja",
  byIlo: "po izloženosti veštačkoj inteligenciji",
  byModel: "po oceni modela",
  byWage: "po prosečnoj godišnjoj zaradi",
  chart: "Grafikon",
  table: "Tabela",
  chartGroups: "Glavne grupe zanimanja",
  chartSubmajors: "Podgrupe glavne grupe {group}",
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
  sourceOf: "Izvor",
  rzsName: "Republički zavod za statistiku",
  iloName: "Međunarodna organizacija rada",
  chartNoteLabel: "Napomena",
  repoLabel: "Kod na GitHub-u",
  noteRzs: "{rzs}: broj zaposlenih je iz Ankete o radnoj snazi za {lfs}. godinu, a zarade iz Istraživanja o strukturi zarada za {wages}. godinu.",
  noteIlo: "{ilo}: ocena izloženosti po zanimanju, iz radne sveske 140 (2025).",
  noteModel: "Jezički model {model}: ocena od 0 do 10 je njegovo mišljenje o zadacima zanimanja, ne merenje.",
  legendNote: "Boja raste sa vrednošću, a pločica bez boje je {grey}.",
  findingRoot: "U Srbiji je {year}. radilo {employed} ljudi.",
  findingTopIlo: "Najveću prosečnu ocenu izloženosti ima glavna grupa {value} od 100.",
  findingTopModel: "Najveću prosečnu ocenu modela ima glavna grupu {value} od 10.",
  findingTopWage: "Najvišu prosečnu godišnju zaradu u {wageYear}. imala je glavna grupa {value} dinara{flag}.",
  findingGroup: "U glavnoj grupi {name} radi {employed} ljudi{flag}.",
  findingGroupWage: "Prosečna godišnja zarada u glavnoj grupi {name} bila je {wageYear}. {value} dinara{flag}.",
  findingGroupNoWage: "Za glavnu grupu {name} zarada nije objavljena.",
  findingInside: "U njoj radi {employed} ljudi{flag}.",
  findingAverageIlo: "Prosečna ocena izloženosti u njoj je {value} od 100.",
  findingAverageModel: "Prosečna ocena modela u njoj je {value} od 10.",
  findingNoIlo: "Za ovu {unit} nema ocene ILO-a.",
  findingNoModel: "Za ovu {unit} model nije dao ocenu.",
  findingSubmajor: "U podgrupi {name} radi {employed} ljudi{flag}.",
  findingSubmajorBare: "Za podgrupu {name} broj zaposlenih nije objavljen.",
  findingSubmajorWage: "Zarada podgrupe {name} nije objavljena; prosečna godišnja zarada glavne grupe {group} bila je {wageYear}. {value} dinara{flag}.",
  findingSubmajorNoWage: "Zarada podgrupe {name} nije objavljena, ni zarada glavne grupe {group}.",
  unitGroup: "grupu",
  unitSubmajor: "podgrupu",
  noteChartIlo: "Površina pravougaonika odgovara broju zaposlenih{rzs}; boja je prosečna ocena izloženosti veštačkoj inteligenciji{ilo} po zanimanjima grupe.",
  noteChartModel: "Površina pravougaonika odgovara broju zaposlenih{rzs}; boja je prosečna ocena modela{model} po zanimanjima grupe.",
  noteChartWage: "Površina pravougaonika odgovara broju zaposlenih{rzs}; boja je prosečna godišnja zarada glavne grupe{rzs}; podgrupe nemaju objavljenu zaradu.",
  noEstimate: "Ništa na ovoj mapi nije naša procena.",
  countsGroups: "Glavne grupe",
  countsSubmajors: "Podgrupe",
  countsOccupations: "Zanimanja",
  tableGroups: "Glavne grupe zanimanja: broj zaposlenih, ocene i zarada",
  tableSubmajors: "Podgrupe glavne grupe {group}: broj zaposlenih i ocene",
  tableOccupations: "Zanimanja podgrupe {code}, poredana po izloženosti po ILO-u, od najviše",
  name: "Naziv",
  employedColumn: "Zaposleni",
  occupationColumn: "Zanimanje",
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

// The {placeholders} of a sentence are filled before the text around them changes script, so the
// name of a placeholder never reaches the transliteration.
export function fill(key, values) {
  return STRINGS[key].split(/\{(\w+)\}/g)
    .map((part, k) => (k % 2 ? (values[part] ?? `{${part}}`) : t(part)))
    .join("");
}
