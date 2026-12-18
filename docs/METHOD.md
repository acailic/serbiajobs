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
