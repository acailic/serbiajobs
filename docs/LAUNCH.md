# Objava sajta

Repozitorijum je javan od 18. decembra 2026, a sajt je objavljen na <https://acailic.github.io/serbiajobs/>.
Ovaj opis je redosled koraka koji je tada praćen: prva dva radi vlasnik repozitorijuma u podešavanjima GitHub-a,
a ostalo su naredbe.

## 1. Repozitorijum postaje javan

GitHub, redom: **Settings**, **General**, **Danger Zone**, **Change repository visibility**, **Make public**.

Pre toga proveriti da u repozitorijumu nema tajni: `.env` je u `.gitignore` i nikad nije komitovan
(`git ls-files | grep -c "^.env$"` mora biti `0`).

## 2. GitHub Pages se pali na „GitHub Actions“

GitHub, redom: **Settings**, **Pages**, **Build and deployment**, **Source**: **GitHub Actions**.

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
      - uses: actions/checkout@v7
      - uses: actions/configure-pages@v6
      - uses: actions/upload-pages-artifact@v5
        with:
          path: site
      - id: deployment
        uses: actions/deploy-pages@v5
```

pa je komitovati i poslati:

```
git add .github/workflows/pages.yml
git commit -m "Publish the site with GitHub Pages"
git push
```

Posao objavljuje ono što je komitovano u `site/`: `data.json` i `z/` moraju biti komitovani (generisani su i u
`.gitignore`-u nisu), kao i `fonts/`, koja je deo sajta.

Fontovi su datoteke sajta: deset `.woff2` datoteka u `site/fonts/`, ukupno 134.588 bajtova — dve familije, PT Serif
i PT Sans Narrow, svaka podeljena po pismu na latiničke i ćiriličke podskupove. Deklariše ih `site/fonts.css`, a
tekstovi njihove licence SIL Open Font License stoje pored njih (`OFL-PTSerif.txt`, `OFL-PTSansNarrow.txt`). Samo
latinički podskupovi se preuzimaju unapred; fontovi drugog pisma učitavaju se kad ih stranica prvi put zatraži.
Akcija objave šalje ih sa ostalim datotekama: ništa se ne instalira i nijedan font ne stiže sa drugog servera.

## 4. Provera posle objave

Lokalno, pre objave, sve osim samog domena proverava `scripts/smoke.mjs`, naredbom iz dela „Testovi“ u README-u;
broj svojih provera ispisuje na kraju svakog pokretanja. Posle objave otvoriti:

- Sajt: <https://acailic.github.io/serbiajobs/>
- Zanimanje: <https://acailic.github.io/serbiajobs/#/2512>
- Stranica za deljenje: <https://acailic.github.io/serbiajobs/z/2512.html>, ubačena u Viber ili WhatsApp, treba da
  pokaže naslov i opis sa ocenama.
- Ćirilica: <https://acailic.github.io/serbiajobs/?script=cyr>
- Telefon: stranice od 360 i 390 piksela — proverava ih i `scripts/smoke.mjs`; uprkos tome, posle objave otvoriti
  ih jednom i na pravom telefonu.

## 5. Kasnije izmene

`git push` na `main` ponovo objavljuje sajt. Za nove brojeve: `uv run python -m pipeline all --force` (bez `--force`
preuzimanje ostaje u kešu), pa `score --force` i `build` ako se menja model (bez `--force` ostaju ocene starog
modela), pa komit generisanih datoteka (`site/data.json`, `site/z/`, `docs/build-report.md`). Slike u `docs/images/`
pravi `scripts/shots.mjs`, posle izgradnje; ako se brojevi menjaju, ponovo ih napraviti i komitovati.

Ako se ime repozitorijuma ili vlasnika promeni, promeniti adresu u `docs/LAUNCH.md` i link na kod u
`site/js/about.js`.
