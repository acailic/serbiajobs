// "Odakle brojevi": where every number comes from, and the footer with the sources and the attributions.
import { escapeHtml } from "./panel.js";
import { t, ui } from "./strings.js";

const ILO_REPOSITORY = "https://github.com/pgmyrek/2025_GenAI_scores_ISCO08";
const RZS_DATABASE = "https://data.stat.gov.rs/?languageCode=sr-Latn";
const RZS_BULLETIN = "https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf";
const RZS_CLASSIFICATION = "https://publikacije.stat.gov.rs/G2011/Pdf/G201121007.pdf";
const EUROSTAT = "https://ec.europa.eu/eurostat/databrowser/view/lfsa_egai2d/default/table?lang=en";
const JOBS = "https://github.com/karpathy/jobs";
export const CODE = "https://github.com/acailic/serbiajobs";
const SCORE_COMMAND = "uv run python -m pipeline score";

// The citation and the two disclaimers that the licence of the ILO file asks for, in the English original.
// The Serbian sentences beside them are ours.
const ILO_CITATION = "Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K., " +
  "Troszyński, M. 2025. Generative AI and Jobs: A Refined Global Index of Occupational Exposure. " +
  "ILO Working Paper 140. Geneva: International Labour Office. © ILO. https://doi.org/10.54394/HETP0387";
const TRANSLATION_EN = "This is a translation of a copyrighted work of the International Labour Organization (ILO). " +
  "This translation has not been prepared, reviewed or endorsed by the ILO and should not be considered an " +
  "official ILO translation. The ILO disclaims all responsibility for its content and accuracy. " +
  "Responsibility rests solely with the author(s) of the translation.";
const ADAPTATION_EN = "This is an adaptation of a copyrighted work of the International Labour Organization (ILO). " +
  "This adaptation has not been prepared, reviewed or endorsed by the ILO and should not be considered an " +
  "official ILO adaptation. The ILO disclaims all responsibility for its content and accuracy. " +
  "Responsibility rests solely with the author(s) of the adaptation.";

// Text written in Serbian Latin is transliterated into the script of the page; raw(parts) is inserted as it is:
// identifiers, addresses, citations in English.
const raw = (html) => ({ html });
const say = (parts) => parts.map((part) => (typeof part === "string" ? t(part) : part.html)).join("");

const p = (...parts) => `<p>${say(parts)}</p>`;
const label = (tag, body) => `<div><dt>${tag}</dt><dd>${body}</dd></div>`;

export const rzsSource = () => p("Izvor: ", raw(`<a href="${RZS_DATABASE}">`), "Republički zavod za statistiku", raw("</a>."));

export function methodHtml(data) {
  const lfsYear = data.meta.lfs.year;
  const wageYear = data.meta.wages.year;
  const count = data.meta.counts.occupations;
  const model = data.meta.llm.model ? raw(`<code>${escapeHtml(data.meta.llm.model)}</code>`) : "–";
  return `<h2>${ui("methodTitle")}</h2>` +
    p("Svaki broj na ovoj mapi nosi jednu od tri oznake: RZS, ILO ili model.") +
    `<dl class="labels">` +
    label(t("RZS"),
      p("Broj zaposlenih i zarade. Zaposleni po zanimanju su iz Ankete o radnoj snazi za ", String(lfsYear),
        ". godinu, preuzeti iz tabele ", raw("<code>lfsa_egai2d</code>"),
        " Eurostata, u kojoj Eurostat objavljuje tu anketu za deset glavnih grupa i 43 podgrupe; svaka glavna grupa " +
        "poklapa se sa bazom podataka Republičkog zavoda za statistiku. Zarade su iz biltena " +
        "„Istraživanje o strukturi zarada, ", String(wageYear),
        "“, tabela 2.1.4: prosečna godišnja zarada u dinarima, objavljena za devet glavnih grupa; za vojna " +
        "zanimanja nije objavljena.")) +
    label("ILO",
      p("Ocena izloženosti veštačkoj inteligenciji od 0 do 100 za svako od ", String(count),
        " zanimanja. Dali su je istraživači Međunarodne organizacije rada 2025. godine, u radnom papiru ILO-a " +
        "br. 140 pod licencom CC BY 4.0, i preuzeta je nepromenjeno. Boja pločice je prosek ocena zanimanja u " +
        "njoj, bez obzira na to koliko je ljudi u njima zaposleno. Rečenica uz ocenu je naš prevod kategorije " +
        "iz tog rada.")) +
    label(t("model"),
      p("Ocena od 0 do 10 i obrazloženje na srpskom, koje je dao ", model, ". Model je dobio srpski naziv, " +
        "engleski naziv, šifru i zvaničnu listu zadataka zanimanja, bez ijednog podatka o Srbiji, i traženo je " +
        "da sudi samo po toj listi. To je mišljenje jednog modela, a ne merenje. Ocena se može ponoviti " +
        "komandom ", raw(`<code>${SCORE_COMMAND}</code>`), ".")) +
    `</dl>` +
    `<h3>${t("Obuhvat istraživanja")}</h3>` +
    p("Anketa o radnoj snazi ne pokriva Kosovo i Metohiju. Istraživanje o strukturi zarada pokriva firme sa 10 i " +
      "više zaposlenih, u delatnostima od B do S, i takođe ne pokriva Kosovo i Metohiju.") +
    `<h3>${t("Šta ocena izloženosti ne znači")}</h3>` +
    p("Ocena izloženosti opisuje koliki deo zadataka jednog zanimanja veštačka inteligencija može da preuzme. " +
      "Nije predviđanje da će posao nestati i ne kaže koliko će radnih mesta biti ugašeno niti kada. Data je " +
      "po zanimanju za ceo svet, pa je za isto zanimanje ista u svakoj državi.") +
    `<h3>${t("Izvor ocena izloženosti")}</h3>` +
    `<p class="original" lang="en">${ILO_CITATION}</p>` +
    p("Ocene su preuzete nepromenjeno iz repozitorijuma ", raw(`<a href="${ILO_REPOSITORY}">pgmyrek/2025_GenAI_scores_ISCO08</a>`),
      " pod licencom CC BY 4.0. Ova mapa nije proizvod Međunarodne organizacije rada; njen znak i logo nisu " +
      "korišćeni. Licenca traži dve izjave, i donose se na engleskom i u našem prevodu.") +
    p("Prevod izjave o prevodima: ", raw(`<span lang="en">${TRANSLATION_EN}</span>`)) +
    p("Ovo je prevod autorskog dela Međunarodne organizacije rada (ILO). Ovaj prevod nije pripremila, pregledala " +
      "niti odobrila Međunarodna organizacija rada i ne treba ga smatrati zvaničnim prevodom ILO-a. ILO ne " +
      "preuzima nikakvu odgovornost za njegov sadržaj i tačnost. Odgovornost snosi isključivo autor prevoda.") +
    p("Izjava o prilagodbi: ", raw(`<span lang="en">${ADAPTATION_EN}</span>`)) +
    p("Ovo je prilagodba autorskog dela Međunarodne organizacije rada (ILO). Ovu prilagodbu nije pripremila, " +
      "pregledala niti odobrila Međunarodna organizacija rada i ne treba je smatrati zvaničnom prilagodbom " +
      "ILO-a. ILO ne preuzima nikakvu odgovornost za njen sadržaj i tačnost. Odgovornost snosi isključivo " +
      "autor prilagodbe.");
}

export function footerHtml(data) {
  const retrieved = raw(escapeHtml(String(data.meta.lfs.retrieved ?? "").slice(0, 10)));
  return `<footer>` +
    p("Izvori: ", raw(`<a href="${RZS_DATABASE}">`), "Republički zavod za statistiku", raw("</a>"),
      " (Anketa o radnoj snazi ", String(data.meta.lfs.year), ", ", raw(`<a href="${RZS_BULLETIN}">`),
      "Istraživanje o strukturi zarada", raw("</a>, "), raw(`<a href="${RZS_CLASSIFICATION}">`),
      "Klasifikacija zanimanja", raw(`</a> · <a href="${EUROSTAT}">Eurostat</a>, <code>lfsa_egai2d</code>, `),
      "preuzeto ", retrieved, ", © Eurostat · ", raw(`<a href="${ILO_REPOSITORY}">ILO</a>, <span lang="en">Gmyrek et al. 2025</span>, CC BY 4.0.`)) +
    p("Inspiracija: ", raw(`<a href="${JOBS}">karpathy/jobs</a>. `), "Karta je nacrtana bibliotekom ",
      raw(`<a href="https://d3js.org">d3</a>`), " (ISC). Kod: ", raw(`<a href="${CODE}">acailic/serbiajobs</a>`), ", MIT.") +
    rzsSource() +
    `</footer>`;
}
