# serbiajobs — AI i zanimanja u Srbiji

Interaktivna mapa tržišta rada Srbije, obojena po izloženosti zanimanja veštačkoj inteligenciji.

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
| **RZS** | broj zaposlenih po glavnim i podgrupama (2025) i prosečna godišnja zarada po glavnim grupama (2022) | Anketa o radnoj snazi i Istraživanje o strukturi zarada, [Republički zavod za statistiku](https://data.stat.gov.rs/?languageCode=sr-Latn); zaposleni su preuzeti iz tabele `lfsa_egai2d` [Eurostata](https://ec.europa.eu/eurostat/databrowser/view/lfsa_egai2d/default/table?lang=en), koja objavljuje anketu zavoda, a svaka glavna grupa poklapa se sa bazom zavoda |
| **ILO** | ocena izloženosti od 0 do 100 za svako zanimanje | Gmyrek i saradnici 2025, ILO Working Paper 140, [CC BY 4.0](https://github.com/pgmyrek/2025_GenAI_scores_ISCO08) |
| **model** | ocena od 0 do 10 i obrazloženje na srpskom | jezički model `glm-5.3-flash` (Z.AI), samo na osnovu službene liste zadataka zanimanja |

Pun navod za ocene ILO-a: Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K.,
Troszyński, M. 2025. *Generative AI and Jobs: A Refined Global Index of Occupational Exposure*. ILO Working Paper
140. Geneva: International Labour Office. © ILO. [https://doi.org/10.54394/HETP0387](https://doi.org/10.54394/HETP0387)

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
dok ta datoteka nije izgrađena. Ponašanje stranice u čitaču bez glave proverava `scripts/smoke.mjs` (27 provera, sa
slikama u `docs/images/`), a slike pravi `scripts/shots.mjs`; oba traži da je Playwright instaliran globalno i da je `python3` na raspolaganju:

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

serbiajobs is an interactive map of Serbia's labour market coloured by each occupation's exposure to AI. Ten ISCO-08
major groups and 43 sub-major groups are sized by the number of employed (Labour Force Survey 2025, from the
Statistical Office of the Republic of Serbia and Eurostat), 427 occupations carry an ILO exposure score and a 0–10
score with a Serbian rationale from a language model, and each major group carries its mean annual wage (Structure
of Earnings Survey 2022). The interface is in Serbian, Latin or Cyrillic. Build with
`uv run python -m pipeline all --data-only`, `score`, `build` and `check`; serve with `serve`. The design and the
plans are in `docs/superpowers/`, the method in `docs/METHOD.md`.

## Inspiracija

Inspiracija je [karpathy/jobs](https://github.com/karpathy/jobs), mapa američkih zanimanja koju je napravio Andrej
Karpathy: 342 zanimanja iz priručnika američkog BLS-a (Occupational Outlook Handbook), svako sa ocenom izloženosti
veštačkoj inteligenciji od 0 do 10 i obrazloženjem koji je napisao jezički model. Ova mapa je ista zamisao za Srbiju:
površina pločice je broj zaposlenih, a uz ocenu modela svako zanimanje nosi i ocenu ILO-a. Iz karpathy/jobs ništa nije
preuzeto, jer taj repozitorijum nema licencu.

Inspiration: [karpathy/jobs](https://github.com/karpathy/jobs), Andrej Karpathy's map of American occupations — 342
occupations from the BLS handbook, each with a 0–10 score of its exposure to AI and a rationale written by a language
model. This map is the same idea for Serbia; nothing is taken from karpathy/jobs, as that repository has no licence.
