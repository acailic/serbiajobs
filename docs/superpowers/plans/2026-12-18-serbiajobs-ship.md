# serbiajobs ship — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The release: the documentation of milestone M4, the real run of the pipeline with the model scores, the pictures for the README, and the final verification. At the end the repository is complete and private, and the user can say "objavi".

**Architecture:** Nothing new is built. Task 1 adds four documents. Task 2 is an operations task: it creates the git-ignored `.env` from the key that is already in the user's shell profile, runs the stages on the real sources, and commits what they generate. Task 3 verifies the result against the design and reports.

**Tech Stack:** The pipeline of the pipeline plan, `uv`, the JavaScript tests, Playwright for the browser check and the pictures.

## Global Constraints

- The design is `docs/superpowers/specs/2026-12-18-serbiajobs-design.md`, sections 8, 10 and 11.
- **The key is never printed, never committed and never written anywhere but `.env`.** `.env` is in `.gitignore`. No command in this plan echoes it; a step that needs to know whether it is set prints only `present` or `missing`.
- The repository stays private. Nothing here makes it public: that is the user's decision, and `docs/LAUNCH.md` describes how.
- Documents for the reader are in Serbian Latin and are not transliterated: README, METHOD and LAUNCH. NOTICE keeps names, citations and licences as their owners wrote them.
- A document states only what the pipeline and the checks have shown. Where a number depends on the run, the report of Task 2 supplies it.
- Run every command from the repository root, on `main`, with a clean working tree.

---

### Task 1: The four documents

**Files:**
- Modify: `README.md` (it replaces the stub)
- Create: `docs/METHOD.md`, `NOTICE.md`, `docs/LAUNCH.md`

- [ ] **Step 1: Write the documents**

Create `README.md`:

````markdown
# serbiajobs — AI i zanimanja u Srbiji

Interaktivna mapa tržišta rada Srbije, obojena po izloženosti zanimanja veštačkoj inteligenciji. Inspiracija je
[karpathy/jobs](https://github.com/karpathy/jobs), mapa američkih zanimanja koju je napravio Andrej Karpathy. Iz nje
ništa nije preuzeto, jer taj repozitorijum nema licencu.

![Mapa: deset glavnih grupa zanimanja obojenih po izloženosti veštačkoj inteligenciji](docs/images/map.png)

Deset glavnih grupa zanimanja podeljeno je na 43 podgrupe, a podgrupe na 427 zanimanja. Površina pločice je broj
zaposlenih. Boja je ocena izloženosti veštačkoj inteligenciji, po ILO-u ili po modelu, ili je prosečna zarada grupe.
Svako zanimanje ima svoju stranicu sa ocenom i obrazloženjem na srpskom.

## Šta mapa pokazuje

- **Grupe i podgrupe.** Klik na glavnu grupu otvara njene podgrupe, čija je površina broj zaposlenih. Podgrupa za
  koju broj nije objavljen nacrtana je kao uzak trag sa natpisom „nije objavljeno“.
- **Tri sloja boje.** „Izloženost po ILO-u“ i „Ocena modela“ idu od svetle (nisko) do tamnocrvene (visoko). Boja
  pločice je prosek ocena zanimanja u njoj, bez obzira na to koliko je ljudi u njima zaposleno. „Zarada“ je
  prosečna godišnja zarada glavne grupe, u zelenom.
- **Zanimanja.** Klik na podgrupu izlistava njena zanimanja, poredana po izloženosti po ILO-u, sa obe ocene. Klik na
  zanimanje otvara karticu sa obe ocene, obrazloženjem modela i zaradom svoje grupe.
- **Pretraga.** Traži po nazivu i po drugim nazivima, u bilo kom pismu, sa dijakritikom ili bez nje. Taster `/`
  prebacuje kursor u polje za pretragu.
- **Pismo.** Latinica ili ćirilica, po izboru; izbor se pamti. Adresa `?script=cyr` ili `?script=lat` ga određuje.
- **Tasteri.** `Esc` zatvara karticu zanimanja, strelica levo vraća na nivo iznad.
- **Adrese.** `index.html#/2512` je zanimanje, `#/25` podgrupa, `#/2` glavna grupa.

## Odakle brojevi

| Oznaka | Šta je | Izvor |
| --- | --- | --- |
| **RZS** | broj zaposlenih po glavnim i podgrupama (2025) i prosečna godišnja zarada po glavnim grupama (2022) | Anketa o radnoj snazi i Istraživanje o strukturi zarada, [Republički zavod za statistiku](https://data.stat.gov.rs/?languageCode=sr-Latn); podgrupe su iz tabele `lfsa_egai2d` [Eurostata](https://ec.europa.eu/eurostat/databrowser/view/lfsa_egai2d/default/table?lang=en), čiji se zbirovi poklapaju sa bazom zavoda |
| **ILO** | ocena izloženosti od 0 do 100 za svako zanimanje | Gmyrek i saradnici 2025, ILO Working Paper 140, [CC BY 4.0](https://github.com/pgmyrek/2025_GenAI_scores_ISCO08) |
| **model** | ocena od 0 do 10 i obrazloženje na srpskom | jezički model `glm-5.3-flash` (Z.AI), samo na osnovu službene liste zadataka zanimanja |

Pun navod za ocene ILO-a: Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K.,
Troszyński, M. 2025. *Generative AI and Jobs: A Refined Global Index of Occupational Exposure*. ILO Working Paper
140. Geneva: International Labour Office. © ILO. [https://doi.org/10.54394/HETP0387](https://doi.org/10.54394/HETP0387).

Nijedan broj na mapi nije naša procena. Ono što nije objavljeno piše „nije objavljeno“, a ono što je izvor označio
kao manje pouzdano piše „manje pouzdano“.

Anketa o radnoj snazi i Istraživanje o strukturi zarada ne pokrivaju Kosovo i Metohiju. Istraživanje zarada pokriva
firme sa 10 i više zaposlenih.

Ocena izloženosti opisuje koliki deo zadataka jednog zanimanja veštačka inteligencija može da preuzme. Nije
predviđanje da će posao nestati. Ceo postupak je opisan u [docs/METHOD.md](docs/METHOD.md), a panel „Odakle brojevi?“
na mapi daje kratko objašnjenje.

## Pokretanje

Potreban je Python 3.11 ili noviji sa [uv](https://docs.astral.sh/uv/) i `pdftotext` iz paketa `poppler-utils`.
Sajt je statičan: nema serverskog jezika i u čitaču ne traži ništa ni od kog drugog servera.

```
uv run python -m pipeline all --data-only   # preuzmi izvore i izgradi sajt bez ocena modela
uv run python -m pipeline score             # ocene modela: 427 poziva, traži .env (primer je u .env.example)
uv run python -m pipeline build             # spoji sve u site/data.json i 427 stranica
uv run python -m pipeline check             # osam provera brojeva
uv run python -m pipeline serve             # http://127.0.0.1:8765
```

`fetch`, `occupations`, `lfs`, `wages`, `build` i `check` su faze od kojih se `all` sastoji; `score` je zasebna
faza: jedina koja košta i jedina kojoj treba ključ. Preuzete datoteke se čuvaju u `data/raw/`: `--offline` koristi samo
keš, a `--force` preuzima ponovo. Za probu ocene modela: `uv run python -m pipeline score --limit 5`.

## Testovi

```
uv run python -m unittest discover -s tests -b
node --test "tests/js/**/*.test.js"
```

Jedan JavaScript test poredi ćiriličke nazive u `site/data.json` sa onim što stranica sama izračunava; preskače se
dok ta datoteka nije izgrađena. Ponašanje stranice u čitaču bez glave proverava `scripts/smoke.mjs` (24 provere, sa
slikama u `docs/images/`), a slike pravi `scripts/shots.mjs`; oba traži da je Playwright instaliran globalno:

```
NODE_PATH=$(npm root -g) node scripts/smoke.mjs
NODE_PATH=$(npm root -g) node scripts/shots.mjs
```

## Sadržaj

```
pipeline/   preuzimanje izvora, obrada, izrada sajta i provere
site/       statički sajt: index.html, js/, vendor/, data.json i stranice zanimanja u z/
tests/      Python testovi i, u tests/js/, JavaScript testovi
scripts/    smoke.mjs i shots.mjs za čitač bez glave
docs/       METHOD.md, build-report.md (generisan), images/, LAUNCH.md
```

## Licenca i izvori

Kod je pod [licencom MIT](LICENSE). Ocene izloženosti pripadaju Međunarodnoj organizaciji rada i preuzete su pod
licencom CC BY 4.0; podaci o zaposlenima i zaradama su Republičkog zavoda za statistiku. Puni spisak izvora,
licenci i izjava nalazi se u [NOTICE.md](NOTICE.md).

## English

serbiajobs is an interactive map of Serbia's labour market coloured by each occupation's exposure to AI, the Serbian
counterpart of [karpathy/jobs](https://github.com/karpathy/jobs) (nothing is taken from it, as that repository has no
licence). Ten ISCO-08 major groups and 43 sub-major groups are sized by the number of employed (Labour Force Survey
2025, from the Statistical Office of the Republic of Serbia and Eurostat), 427 occupations carry an ILO exposure
score and a 0–10 score with a Serbian rationale from a language model, and each major group carries its mean annual
wage (Structure of Earnings Survey 2022). The interface is in Serbian, Latin or Cyrillic. Build with
`uv run python -m pipeline all --data-only`, `score`, `build` and `check`; serve with `serve`. The design and the
plans are in `docs/superpowers/`, the method in `docs/METHOD.md`.
````

Create `docs/METHOD.md`:

```markdown
# Metod: odakle brojevi na mapi

Ovaj tekst opisuje kako je svaki broj na mapi nastao, šta je preuzeto, šta je izračunato i šta je procena
jezičkog modela. Naredbe su `uv run python -m pipeline <faza>`; kod je u `pipeline/`.

## 1. Šta mapa meri

Mapa prikazuje tržište rada Srbije po zanimanjima. Površina pločice je broj zaposlenih, a boja je ocena
izloženosti veštačkoj inteligenciji ili zarada. Ocena izloženosti odgovara na pitanje: koliki deo zadataka jednog
zanimanja veštačka inteligencija može da preuzme? Ona ne govori koliko će radnih mesta nestati, niti kada.

## 2. Struktura: ISCO-08

RZS-ova Klasifikacija zanimanja usklađena je sa međunarodnom klasifikacijom ISCO-08. Zato se sve tri brojke
poklapaju izvor sa izvorom:

| nivo | koliko | šifra |
| --- | --- | --- |
| glavna grupa | 10 | jedna cifra, `0` do `9` |
| podgrupa | 43 | dve cifre, npr. `25` |
| zanimanje | 427 | četiri cifre, npr. `2512` |

Tri podgrupe glavne grupe `0` (vojni oficiri, podoficiri i vojnici) klasifikacija ne deli na zanimanja, pa za
njih mapa nema pločice zanimanja.

## 3. Zaposleni: RZS

**Izvor.** Anketa o radnoj snazi za 2025. godinu, Republički zavod za statistiku (RZS).

**Glavne grupe** (10) preuzete su iz baze podataka RZS-a, skup podataka `240003020206` „Zaposleni prema zanimanju,
polu i regionu“, godišnje: teritorija RS, oba pola, status podatka A, jedinica hiljada.

**Podgrupe** (43) preuzete su iz tabele `lfsa_egai2d` Eurostata za Srbiju (`geo=RS`, `sex=T`, `age=Y_GE15`),
najnovija godina 2025. RZS u svojoj bazi objavljuje zaposlene po zanimanju samo za deset glavnih grupa, a Eurostat
za Srbiju objavljuje i dvocifreni nivo iz iste ankete. Zbirovi podgrupa po glavnim grupama poklapaju se sa brojevima
RZS-a (u ovom preuzimanju razlika je 0; provera 6 u `check` dozvoljava do 50 lica), pa se tabelama veruje kao
jednom izvoru.

**Šta je obrada, a šta nije.** Hiljade su pretvorene u lica množenjem sa 1000. Više ništa: nijedan broj zaposlenih
nije procenjen ni raspoređen.

**Nedostajuće i označene vrednosti.** Eurostat za 2025. nije objavio podgrupe `63` i `95`; na mapi stoje kao uzak
trag „nije objavljeno“ i ne ulaze u nijedan zbir. Vrednosti podgrupa `01`, `02` i `95` Eurostat označava kao
manje pouzdanima (`u`), i to piše uz njih.

**Obuhvat.** Anketa o radnoj snazi ne pokriva Kosovo i Metohiju (metodološko uputstvo RZS-a), pa ni mapa ne pokriva.

**Za prikaz.** Broj zaposlenih se na mapi zaokružuje na stotine.

## 4. Zarade: RZS

**Izvor.** RZS, Bilten „Istraživanje o strukturi zarada, 2022“, tabela 2.1.4, blok „Укупно“.

**Šta je uzeto.** Prosečna i medijana godišnja zarada u dinarima za devet glavnih grupa (`1` do `9`). Za glavnu
grupu `0` zarada nije objavljena.

**Obuhvat.** Istraživanje pokriva pravna lica sa 10 i više zaposlenih, u delatnostima od B do S, i ne pokriva Kosovo
i Metohiju. Na mapi se pokazuje samo prosečna zarada, uz tu napomenu i oznaku RZS.

**Obrada.** Redovi tabele su čitani iz teksta biltena po fiksnim ćiriličkim nazivima grupa; vrednost u zagradi
čuva se kao manje pouzdana. Pored toga, ništa nije računato.

## 5. Nazivi zanimanja: RZS

**Izvor.** RZS, „Klasifikacija zanimanja 2011“, sistematski spisak naziva zanimanja.

**Pravilo čitanja.** Između naslova spiska i naslova „Структура класификације занимања“ svaki red koji počinje
šifrom od jedne do četiri cifre, pa razmacima i nazivom, jedan je unos. Prvi red bloka jedne šifre je naziv, a
ostali redovi četvorocifrenog bloka su drugi nazivi (sinonimi).

**Pokrivenost.** Za 425 od 427 zanimanja RZS ima srpski naziv. Za `1113` i `2240` nema, pa je prikazan engleski
naziv iz ILO-ove datoteke, što na kartici piše.

**Pismo.** Nazivi su uneti u ćirilici i prevedeni na latinicu mehanički, po tabeli za jedan znak jedan glas.
Latinica je izvorno pismo interfejsa, a ćirilica se iz nje generiše istim pravilima u čitaču.

## 6. Ocena izloženosti: ILO

**Izvor.** Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K., Troszyński,
M. 2025. *Generative AI and Jobs: A Refined Global Index of Occupational Exposure*. ILO Working Paper 140. Geneva:
International Labour Office. © ILO. https://doi.org/10.54394/HETP0387. Datoteka
`Final_Scores_ISCO08_Gmyrek_et_al_2025.xlsx` iz repozitorijuma [pgmyrek/2025_GenAI_scores_ISCO08](https://github.com/pgmyrek/2025_GenAI_scores_ISCO08)
(komit `ce5fc25`), licenca CC BY 4.0.

**Šta je preuzeto.** Za svako zanimanje njegov prosek ocena po zadacima (`mean_score_2025`), standardno odstupanje
i kategoriju izloženosti (`potential25`). Vrednosti su između 0 i 1 i preuzete su nepromenjeno.

**Kategorije.** Šest kategorija rada prevedeno je na srpski u po jednu rečenicu, koja stoji uz ocenu na kartici.
Prevod je naš.

**Za prikaz.** Ocena zanimanja množi se sa 100 i zaokružuje na ceo broj. Boja pločice grupe ili podgrupe je
prosek ocena zanimanja u njoj, bez ponderisanja brojem zaposlenih: svako zanimanje se broji jednom, jer po
zanimanju nema objavljenog broja zaposlenih. Skala boje ima pet stepeni.

Ocena je data po zanimanju za ceo svet, pa je za isto zanimanje ista u svakoj državi.

## 7. Ocena modela

**Model.** `glm-5.3-flash` (Z.AI), temperature 0,2. Podešavanja su u git-ignored `.env` datoteci (adresa bilo kog
OpenAI-kompatibilnog endpointa, ključ, ime modela), a primer je u `.env.example`.

**Šta model dobija.** Srpski naziv, engleski naziv, šifru i zvaničnu englesku listu zadataka zanimanja iz ILO-ove
datoteke. Nijedan podatak o Srbiji.

**Šta se od njega traži.** Jedna ocena od 0 do 10 i obrazloženje u dve do tri kratke rečenice, običnim srpskim
jezikom u latinici. Od njega se traži da sudi samo po listi zadataka, bez brojeva i bez tvrdnji o Srbiji, i da
odgovori samo JSON objektom. Ocena se ravna po šest orijentira:

| Ocena | Posao je… |
| --- | --- |
| 0–1 | gotovo isključivo fizički, u okruženju koje se ne može predvideti |
| 2–3 | pretežno fizički ili licem u lice; AI pomaže oko sporednih poslova |
| 4–5 | mešavina; AI značajno pomaže u delu koji se svodi na obradu informacija |
| 6–7 | pretežno rad sa znanjem u kom ipak treba ljudski sud, odnosi ili prisustvo |
| 8–9 | gotovo ceo posao je za računarom |
| 10 | rutinska obrada informacija, bez fizičkog dela |

**Kako se odgovor prima.** Odgovor mora biti JSON objekat sa celobrojnom ocenom od 0 do 10 i obrazloženjem od
bar osam reči u latinici. Nakon najviše tri pokušaja (sa čekanjem od 2 i 4 sekunde) zanimanje ostaje bez ocene i na
mapi piše „model nije dao ocenu“. Najviše četiri zahteva idu istovremeno. Svaki odgovor se odmah upisuje u
`data/interim/llm_scores.json`, pa se prekinut posao nastavlja gde je stao.

**Šta ocena modela jeste, a šta nije.** Ona je mišljenje jednog modela o listi zadataka. Nije merenje, nije
anketa i ne odnosi se na Srbiju. Drugačiji model ili drugi datum daje drugačije ocene; postupak je opisan ovde da
bi se mogao ponoviti.

## 8. Šta je izračunato, a šta nije procenjeno

Na mapi nema naših procena. Izvor se preuzima i pretvara u broj, a jedini brojevi koji se računaju su:

- zbir podgrupa, samo kao provera da li se poklapa sa glavnom grupom;
- prosek ocena zanimanja u pločici (bez ponderisanja);
- gornja granica skale zarada: najviša prosečna zarada grupe, zaokružena na sto hiljada;
- zaokruživanje za prikaz.

## 9. Provere

`uv run python -m pipeline check` prolazi kroz osam provera i izlazi sa kodom 1 ako ijedna ne uspe. `check
--data-only` izostavlja treću i koristi se pre nego što postoje ocene modela.

1. **Brojevi i šifre.** Tačno 10 grupa, 43 podgrupe i 427 zanimanja, sa šiframa kakve ISCO-08 traži.
2. **Srpski nazivi.** Najviše osam zanimanja bez srpskog naziva.
3. **Ocene modela.** Najviše 21 zanimanje bez ocene modela (5%).
4. **Ocene ILO-a.** Svako zanimanje ima ocenu između 0 i 1.
5. **Zbirovi podgrupa.** Zbir podgrupa svake grupe poklapa se sa grupom na 500 lica.
6. **Ukrštena provera sa RZS-om.** Svaka glavna grupa iz Eurostata jednaka je broju RZS-a na 50 lica.
7. **Zarade.** Nijedna zarada nije negativna; grupa `0` nema zaradu, a svaka druga grupa je ima ili je označena
   kao nedostupna.
8. **Oznake.** Svaki broj u `site/data.json` nalazi se u polju kojem dizajn daje oznaku: RZS, ILO ili model.

## 10. Ograničenja

- Po zanimanju nema objavljenog broja zaposlenih, pa sva zanimanja u podgrupi imaju istu površinu.
- Anketa je uzorak: mali brojevi su manje pouzdani, a RZS i Eurostat ih tako i označavaju.
- Zarade su iz 2022, a zaposleni iz 2025; pokrivaju samo firme sa 10 i više zaposlenih.
- ILO-ova ocena je globalna i data po zanimanju, a ne po državi.
- Ocena modela je mišljenje i menja se sa modelom.
```

Create `NOTICE.md`:

````markdown
# Notice: licences, sources and attributions

## Code

serbiajobs is licensed under the MIT License, Copyright (c) 2026 Aleksandar Ilic; the licence is in `LICENSE`.

Three modules, `pipeline/core/fetch.py`, `pipeline/core/rzs.py` and `pipeline/core/srtext.py`, are adapted from
[serbiaciv](https://github.com/acailic/serbiaciv), a fork of `usaciv` by Andrej Karpathy. They carry the licence of
that repository:

```
MIT License

Copyright (c) 2026 Andrej Karpathy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

`site/vendor/d3.v7.min.js` is d3 7.9.0, <https://d3js.org>, under the ISC licence in `site/vendor/d3.LICENSE`.

## karpathy/jobs

The project is inspired by <https://github.com/karpathy/jobs>. That repository has no licence, so no text, code or
data was taken from it.

## ILO: Generative AI and Jobs: A Refined Global Index of Occupational Exposure

Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K., Troszyński, M. 2025.
*Generative AI and Jobs: A Refined Global Index of Occupational Exposure*. ILO Working Paper 140. Geneva:
International Labour Office. © ILO. https://doi.org/10.54394/HETP0387

Source: <https://github.com/pgmyrek/2025_GenAI_scores_ISCO08>, file `Final_Scores_ISCO08_Gmyrek_et_al_2025.xlsx`,
commit `ce5fc25c2a0db2757c5bfa797c4cfc8b408431ea`. Licence: Creative Commons Attribution 4.0 International
(CC BY 4.0), <https://creativecommons.org/licenses/by/4.0/>.

What was used: for each occupation its mean exposure score, standard deviation and exposure category, taken over
unchanged. The colour of a group is an unweighted mean of the scores of the occupations inside it, computed by this
project. The six category sentences in Serbian are a translation by this project.

The licence asks for two disclaimers. They are given in the English original and in a Serbian translation that is
ours.

*This is a translation of a copyrighted work of the International Labour Organization (ILO). This translation has
not been prepared, reviewed or endorsed by the ILO and should not be considered an official ILO translation. The
ILO disclaims all responsibility for its content and accuracy. Responsibility rests solely with the author(s) of
the translation.*

Ovo je prevod autorskog dela Međunarodne organizacije rada (ILO). Ovaj prevod nije pripremila, pregledala niti
odobrila Međunarodna organizacija rada i ne treba ga smatrati zvaničnim prevodom ILO-a. ILO ne preuzima nikakvu
odgovornost za njegov sadržaj i tačnost. Odgovornost snosi isključivo autor prevoda.

*This is an adaptation of a copyrighted work of the International Labour Organization (ILO). This adaptation has
not been prepared, reviewed or endorsed by the ILO and should not be considered an official ILO adaptation. The
ILO disclaims all responsibility for its content and accuracy. Responsibility rests solely with the author(s) of
the adaptation.*

Ovo je prilagodba autorskog dela Međunarodne organizacije rada (ILO). Ovu prilagodbu nije pripremila, pregledala
niti odobrila Međunarodna organizacija rada i ne treba je smatrati zvaničnom prilagodbom ILO-a. ILO ne preuzima
nikakvu odgovornost za njen sadržaj i tačnost. Odgovornost snosi isključivo autor prilagodbe.

The emblem, name and logo of the ILO are not used. This project is not a product of the ILO and does not present
itself as one.

## Statistical Office of the Republic of Serbia (RZS)

The number of employed by major group (2025) is from dataset `240003020206` of the RZS dissemination database,
<https://data.stat.gov.rs/?languageCode=sr-Latn>. The mean and the median annual wage by major group (2022) are
from the bulletin "Istraživanje o strukturi zarada, 2022", table 2.1.4,
<https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf>. The Serbian names of the occupations are from
"Klasifikacija zanimanja 2011", <https://publikacije.stat.gov.rs/G2011/Pdf/G201121007.pdf>.

Izvor: Republički zavod za statistiku.

## Eurostat

The number of employed by sub-major group (2025) is from dataset `lfsa_egai2d`, extracted on 2026-12-18:
<https://ec.europa.eu/eurostat/databrowser/view/lfsa_egai2d/default/table?lang=en>. © Eurostat.

## Language model

The score from 0 to 10 and the explanation in Serbian were written by the model `glm-5.3-flash` (Z.AI) from the
official task list of each occupation, as described in `docs/METHOD.md`.
````

Create `docs/LAUNCH.md`:

````markdown
# Objava sajta

Repozitorijum je privatan dok se ne kaže „objavi“. Ovaj opis je redosled koraka za objavu; prva dva radi vlasnik
repozitorijuma u podešavanjima GitHub-a, a ostalo su naredbe.

## 1. Repozitorijum postaje javan

GitHub → **Settings** → **General** → **Danger Zone** → **Change repository visibility** → **Make public**.

Pre toga proveriti da u repozitorijumu nema tajni: `.env` je u `.gitignore` i nikad nije komitovan
(`git ls-files | grep -c "^.env$"` mora biti `0`).

## 2. GitHub Pages se pali na „GitHub Actions“

GitHub → **Settings** → **Pages** → **Build and deployment** → **Source**: **GitHub Actions**.

## 3. Posao koji objavljuje `site/`

GitHub Pages iz grane objavljuje samo koren repozitorijuma ili fasciklu `docs/`; fasciklu `site/` objavljuje
akcija. Dodati datoteku `.github/workflows/pages.yml`:

```yaml
name: Publish the site
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  publish:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: site
      - id: deployment
        uses: actions/deploy-pages@v4
```

pa je komitovati i poslati:

```
git add .github/workflows/pages.yml
git commit -m "Publish the site with GitHub Pages"
git push
```

Posao objavljuje ono što je komitovano u `site/`: `data.json` i `z/` moraju biti komitovani (generisani su i u
`.gitignore`-u nisu).

## 4. Provera posle objave

Lokalno, pre objave, sve osim samog domena proverava `scripts/smoke.mjs` (24 provere u čitaču bez glave), naredbom
iz dela „Testovi“ u README-u. Posle objave otvoriti:

- Sajt: <https://acailic.github.io/serbiajobs/>
- Zanimanje: <https://acailic.github.io/serbiajobs/#/2512>
- Stranica za deljenje: <https://acailic.github.io/serbiajobs/z/2512.html>, ubačena u Viber ili WhatsApp, treba da
  pokaže naslov i opis sa ocenama.
- Ćirilica: <https://acailic.github.io/serbiajobs/?script=cyr>

## 5. Kasnije izmene

`git push` na `main` ponovo objavljuje sajt. Za nove brojeve: `uv run python -m pipeline all --force` (bez `--force`
preuzimanje ostaje u kešu), pa `score --force` i `build` ako se menja model (bez `--force` ostaju ocene starog
modela), pa komit generisanih datoteka (`site/data.json`, `site/z/`, `docs/build-report.md`).

Ako se ime repozitorijuma ili vlasnika promeni, promeniti adresu u `docs/LAUNCH.md` i link na kod u
`site/js/about.js`.
````

- [ ] **Step 2: Check the links and the claims**

Run: `python3 -I - <<'EOF'` … then the block below. It reads the four documents, resolves every relative link to a file in the repository, and prints `ok` or the links that lead nowhere. `docs/images/map.png` is the one file that is allowed to be missing here: Task 2 writes it.

```bash
python3 -I - <<'EOF'
import re
from pathlib import Path

missing = []
for name in ("README.md", "docs/METHOD.md", "NOTICE.md", "docs/LAUNCH.md"):
    path = Path(name)
    for target in re.findall(r"\]\(([^)#]+)\)", path.read_text(encoding="utf-8")):
        if target.startswith("http"):
            continue
        resolved = (path.parent / target).resolve()
        if not resolved.exists() and resolved != Path("docs/images/map.png").resolve():
            missing.append(f"{name} -> {target}")
print("ok" if not missing else "\n".join(missing))
EOF
```

Expected: `ok`.

Then read the four documents once against the pipeline: every number in METHOD.md is one that a stage prints or a check verifies. If a sentence does not match the code, change the sentence.

- [ ] **Step 3: Commit**

```bash
git add README.md docs/METHOD.md NOTICE.md docs/LAUNCH.md
git commit -m "Write the README, the method, the notice and the launch guide"
```

- [ ] **Step 4: Report**

Report the commit and the output of the link check. Do not merge.

---

### Task 2: The real run

**Run by the orchestrator**, because it alone touches the key and spends the calls. Working tree clean, on `main`, with Tasks 1 to 5 of the pipeline plan and Tasks 1 and 2 of the site plan merged. `site/data.json` without model scores is already committed.

- [ ] **Step 1: Create `.env` from the key in the shell profile**

The profile exports `ZAI_API_KEY`. It is read into the environment of this step only; nothing prints it.

```bash
umask 077
export ZAI_API_KEY="$(grep -E '^export ZAI_API_KEY=' ~/.bashrc | head -1 | cut -d= -f2- | tr -d "\"'")"
test -n "$ZAI_API_KEY" && echo "key: present" || echo "key: missing"
printf 'SERBIAJOBS_API_BASE=https://api.z.ai/api/coding/paas/v4\nSERBIAJOBS_API_KEY=%s\nSERBIAJOBS_MODEL=glm-5.3-flash\n' "$ZAI_API_KEY" > .env
unset ZAI_API_KEY
grep -c '^SERBIAJOBS_' .env
git check-ignore .env
```

Expected: `key: present`, then `3`, then `.env`. Stop if the key is missing: the score stage needs it and nothing else in this plan does.

- [ ] **Step 2: Fetch and build the data without model scores**

```bash
uv run python -m pipeline all --data-only
uv run python -m unittest discover -s tests -b
node --test "tests/js/**/*.test.js"
```

Expected: the stages print their counts — 427 occupations, 425 with a Serbian name; 2,869,500 employed in 10 groups and 43 sub-major groups, not published `63` and `95`; `built site/data.json (427 occupations), 427 pages and docs/build-report.md` — then eight lines `PASS`, `Ran 77 tests … OK`, and `# tests 43`, `# pass 43`, `# fail 0`.

If a download fails, the stage says which source. `fetch` writes into `data/raw/` only; nothing is committed from there.

- [ ] **Step 3: The smoke test of the model: five occupations**

```bash
uv run python -m pipeline score --limit 5
```

Expected: `scoring 5 occupations with glm-5.3-flash; 0 already saved`, five lines `<code> <name>: <score>`, and `scored 5 of 427; without a score: […]` — a list of 422 codes. Each answer takes about five seconds; five run at most four at a time, so under a minute.

Then look at the five rationales:

```bash
python3 -I - <<'EOF'
import json
scores = json.load(open("data/interim/llm_scores.json", encoding="utf-8"))
print(scores["model"], scores["scored"], len(scores["scores"]))
for code, answer in scores["scores"].items():
    print(code, answer["score"], answer["rationale"])
EOF
```

Expected: five rationales in Serbian Latin, two or three sentences each, about the task list, with no number about Serbia in them. If one is off — English, Cyrillic, a claim about Serbia, a score far from what the anchors say — stop and report it; do not run the other 422.

- [ ] **Step 4: Score all occupations**

```bash
uv run python -m pipeline score
```

Expected: `scoring 422 occupations with glm-5.3-flash; 5 already saved`, then a line per occupation as its answer arrives, then `scored N of 427; without a score: […]`. With four requests at a time and about five seconds each, about ten minutes. An interrupted run is simply started again: every answer is saved as it arrives.

- [ ] **Step 5: Build and check**

```bash
uv run python -m pipeline build
uv run python -m pipeline check
```

Expected: `built site/data.json (427 occupations), 427 pages and docs/build-report.md`, then eight lines `PASS` and exit code 0. `FAIL 3 model scores: …` means more than 21 occupations got no score: run `score` again for the rest before anything else.

- [ ] **Step 6: The tests, the browser and the pictures**

```bash
uv run python -m unittest discover -s tests -b
node --test "tests/js/**/*.test.js"
NODE_PATH=$HOME/.nvm/versions/node/v22.23.4/lib/node_modules node scripts/smoke.mjs
NODE_PATH=$HOME/.nvm/versions/node/v22.23.4/lib/node_modules node scripts/shots.mjs
```

Expected: `Ran 77 tests … OK`; `# tests 43`, `# pass 43`; `24 of 24 checks pass`; six lines `docs/images/<name>.png`. The six pictures show the ILO layer, so look at the model layer once by hand: `uv run python -m pipeline serve`, then in a browser `http://127.0.0.1:8765`, the layer "Ocena modela", and the card of an occupation with its rationale.

- [ ] **Step 7: Commit what the run generated**

```bash
git status --short
git add site/data.json site/z docs/build-report.md docs/images
git commit -m "Build the site with the model scores of 427 occupations"
git log --oneline -3
```

Expected before the commit: `site/data.json` modified, `site/z/` and `docs/build-report.md` modified, `docs/images/` untracked, and nothing else — in particular no `.env` and nothing under `data/`.

---

### Task 3: Final verification and report

- [ ] **Step 1: The invariants hold on the committed data**

Run: `uv run python -m pipeline check`
Expected: eight lines `PASS`, exit code 0.

- [ ] **Step 2: Section 7 of the design, point by point**

Run: `NODE_PATH=$HOME/.nvm/versions/node/v22.23.4/lib/node_modules node scripts/smoke.mjs`
Expected: `24 of 24 checks pass`. Each point of section 7 is covered: header and layers (3 checks), treemap and tile labels (3), colour of a tile (unit tests in `tests/js/treemap.test.js` and `panel.test.js`), panel and card (6), search (3), keys (2), addresses (1), static page (1), script (2), method panel (2), footer (1), screens (1).

- [ ] **Step 3: Nothing private is committed**

```bash
git ls-files | grep -E "^\.env$|^data/" ; echo "exit $?"
git log --all -p -- .env | head -1 ; echo "exit $?"
```

Expected: no file names, `exit 1` twice. If anything is listed, stop and tell the user before going on.

- [ ] **Step 4: Push**

```bash
git push origin main
git status -sb
```

Expected: `## main...origin/main` with nothing to commit.

- [ ] **Step 5: Report**

Report to the user, in Serbian: what was built; the numbers of the run — occupations scored, those without a score and why, the ten highest and ten lowest model scores from `docs/build-report.md`; the result of every check; what differs from the design (the amendments recorded in the spec); and that the repository is private and complete, with `docs/LAUNCH.md` as the next step when they say "objavi".

---

## Note after the final review (2026-12-18)

The whole-branch review followed the tasks above. Its fixes are on `main` (the commit "Mark a flagged wage wherever it is shown; say where the numbers come from"). The documents on `main` are the reference; this is what differs from the text of Task 1:

- README, METHOD and NOTICE say where the numbers of the employed come from: Eurostat's table at both levels, the RZS database as the cross-check.
- README carries the full citation of the ILO work under its table, and says what `--force` does.
- README and LAUNCH say 27 browser checks, and that the two scripts also need `python3`; LAUNCH lists the screenshots among the files a refresh commits.
