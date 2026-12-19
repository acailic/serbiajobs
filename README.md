# serbiajobs — AI i zanimanja u Srbiji

Interaktivna mapa tržišta rada Srbije, obojena po izloženosti zanimanja veštačkoj inteligenciji.

![Mapa: deset glavnih grupa zanimanja obojenih po izloženosti veštačkoj inteligenciji](docs/images/map.png)

Deset glavnih grupa zanimanja podeljeno je na 43 podgrupe, a podgrupe na 427 zanimanja. Površina pločice je broj
zaposlenih. Boja je ocena izloženosti veštačkoj inteligenciji, po ILO-u ili po modelu, ili je prosečna zarada grupe.
Svako zanimanje ima svoju stranicu sa ocenom i obrazloženjem na srpskom.

## Šta mapa pokazuje

Stranica je uređena kao statistički bilten: zaglavlje nosi natpis „Statistički bilten“ i godinu podataka, ispod
naslova stoji nalaz, uz njega grafikon sa napomenom, pa tabele, a svaki broj zaposlenih, svaka ocena i svaka zarada
nose oznaku svog izvora.

- **Nalaz.** Levo pored grafikona stoji jedna rečenica sa glavnim brojem nivoa. Taj broj je tamnocrven, nosi oznaku
  izvora i rečenica se menja sa svakim korakom puta i sa svakim slojem. Kad se otvori zanimanje, umesto rečenice u
  koloni staje njegov unos.
- **Grafikon i tabele.** Grafikon i tabele nose broj po putu do njih: „Grafikon 1“ je cela mapa, „Grafikon 1.4“
  glavna grupa, „Grafikon 1.43“ podgrupa; isto rade tabele („Tabela 1“, „Tabela 1.2“, „Tabela 1.43“). Iznad
  grafikona stoji put do otvorenog nivoa („Sve grupe › …“), a ispod njega napomena o tome šta pokazuju površina i
  boja pravougaonika. Na užem ekranu se svaka tabela prikazuje kao redovi u kojima svaki broj stoji uz svoj naziv,
  pa kao zbijena tabela, a na širokom kao puna tabela.
- **Unos zanimanja.** Klik na zanimanje otvara njegov unos u levoj koloni: obe ocene sa oznakama, obrazloženje
  modela, prosečna godišnja zarada njegove glavne grupe, taster „Podeli“ i veza „Stranica zanimanja“.
- **Grupe i podgrupe.** Klik na glavnu grupu otvara njene podgrupe, čija je površina broj zaposlenih. Podgrupa za
  koju broj nije objavljen nacrtana je kao uzak trag sa natpisom „nije objavljeno“.
- **Tri sloja boje.** „Izloženost po ILO-u“ ide od svetle (nisko) do tamnoplave (visoko), a „Ocena modela“ od svetle
  do tamnocrvene (visoko). Boja pločice je prosek ocena zanimanja u njoj, bez obzira na to koliko je ljudi u njima
  zaposleno. „Zarada“ je prosečna godišnja zarada glavne grupe, u zelenom. Legenda su tri reda: taster u redu
  prebacuje sloj, a red nosi oznaku svog izvora.
- **Oznake izvora.** Svaka ocena, broj zaposlenih i zarada nose oznaku izvora — RZS, ILO ili model. Klik ili dodir
  na oznaku otvara napomenu od jedne rečenice o tom izvoru.
- **Zanimanja.** Klik na podgrupu otvara tabelu njenih zanimanja, poredanih po izloženosti po ILO-u, sa obe ocene.
- **Pretraga.** Traži po nazivu i po drugim nazivima, u bilo kom pismu, sa dijakritikom ili bez nje. Taster `/`
  prebacuje kursor u polje za pretragu.
- **Pismo.** Latinica ili ćirilica, po izboru; izbor se pamti. Prekidač u zaglavlju nudi drugo pismo, napisano
  njegovim slovima. Adresa `?script=cyr` ili `?script=lat` ga takođe određuje.
- **Tasteri.** `Esc` zatvara, tim redom: napomenu o izvoru, pa odeljak „Odakle brojevi“, pa otvoreno zanimanje
  vraća na njegovu podgrupu. Strelica levo vraća jedan nivo više, sve do početka.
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
predviđanje da će posao nestati. Ceo postupak je opisan u [docs/METHOD.md](docs/METHOD.md), a na mapi taster
„Odakle brojevi?“ otvara odeljak sa kratkim objašnjenjem.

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
dok ta datoteka nije izgrađena. Test provere fontova (`tests/test_check_fonts.py`) traži grupu `fonts`; bez nje se
preskače, a pokreće se naredbom `uv run --group fonts python -m unittest tests.test_check_fonts`. Ponašanje
stranice u čitaču bez glave proverava `scripts/smoke.mjs`; broj svojih provera ispisuje na kraju svakog pokretanja.
Jedno pokretanje proverava jedno Chromiumovo izdanje: podrazumevano ono bez glave, a pun čitač se bira uz
`CHROMIUM_BUILD=chrome`. Slike u `docs/images/` pravi `scripts/shots.mjs`, čiji režim `review` piše i pregledni
skup u `.impeccable/review/`. Oba traže da je Playwright instaliran globalno i da je `python3` na raspolaganju:

```
NODE_PATH=$(npm root -g) node scripts/smoke.mjs
NODE_PATH=$(npm root -g) node scripts/shots.mjs
```

## Sadržaj

```
pipeline/    preuzimanje izvora, obrada, izrada sajta i provere
site/        statički sajt: index.html, style.css, fonts.css, js/, vendor/, data.json i stranice zanimanja u z/
site/fonts/  fontovi sajta: PT Serif i PT Sans Narrow, deset .woff2 i dve OFL licence
tests/       Python testovi i, u tests/js/, JavaScript testovi
scripts/     smoke.mjs i shots.mjs za čitač bez glave
docs/        METHOD.md, build-report.md (generisan), images/, LAUNCH.md
```

## Licenca i izvori

Kod je pod [licencom MIT](LICENSE). Fontovi sajta, PT Serif i PT Sans Narrow, su pod licencom SIL Open Font
License, a tekstovi tih licenci stoje pored datoteka fontova u `site/fonts/`. Ocene izloženosti pripadaju
Međunarodnoj organizaciji rada i preuzete su pod licencom CC BY 4.0; podaci o zaposlenima i zaradama su
Republičkog zavoda za statistiku. Puni spisak izvora, licenci i izjava nalazi se u [NOTICE.md](NOTICE.md).

## English

serbiajobs is an interactive map of Serbia's labour market coloured by each occupation's exposure to AI. Ten ISCO-08
major groups and 43 sub-major groups are sized by the number of employed (Labour Force Survey 2025, from the
Statistical Office of the Republic of Serbia and Eurostat), 427 occupations carry an ILO exposure score and a 0–10
score with a Serbian rationale from a language model, and each major group carries its mean annual wage (Structure
of Earnings Survey 2022). The page is set as a statistical bulletin: a finding that rewrites itself at every step,
a chart and tables numbered by the path, and a source mark beside every count of employed, every score and every
wage. The interface is in Serbian, Latin or Cyrillic, and the two typefaces are served with the site. Build with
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
