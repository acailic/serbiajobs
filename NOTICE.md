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

## Fonts

The site serves two typefaces, PT Serif (regular, bold, italic) and PT Sans Narrow (regular, bold),
under the SIL Open Font License 1.1. The full licence text travels with the fonts as
`site/fonts/OFL-PTSerif.txt` and `site/fonts/OFL-PTSansNarrow.txt`. The copyright lines of the two
licences are:

> Copyright (c) 2010, ParaType Ltd. (http://www.paratype.com/public),
> with Reserved Font Names "PT Sans", "PT Serif" and "ParaType". (PT Serif)

> Copyright (c) 2010, ParaType Ltd. (http://www.paratype.com/public),
> with Reserved Font Names "PT Sans" and "ParaType". (PT Sans Narrow)

The WOFF2 files in `site/fonts/` are subsets of the TTF sources in the [google/fonts](https://github.com/google/fonts)
repository, directories `ofl/ptserif` and `ofl/ptsansnarrow`, taken from commit
`f8656d9819bfc7754f09a597410c58825a5efcfc` and converted with pyftsubset (TrueType hinting dropped).
They are subsets covering Serbian Latin, Serbian Cyrillic, the letters of the ILO citation and
punctuation. The two arrows (U+2190, U+2192) of the stylesheet's Latin range have no glyphs in the
upstream sources, so a browser takes them from the next family in the font stack.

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

The numbers of employed by major group and by sub-major group (2025) are from Eurostat's `lfsa_egai2d`, which
publishes the Labour Force Survey of the office; every major group was checked against dataset `240003020206` of
the RZS dissemination database, <https://data.stat.gov.rs/?languageCode=sr-Latn>. The mean and the median annual wage by major group (2022) are
from the bulletin "Istraživanje o strukturi zarada, 2022", table 2.1.4,
<https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf>. The Serbian names of the occupations are from
"Klasifikacija zanimanja 2011", <https://publikacije.stat.gov.rs/G2011/Pdf/G201121007.pdf>.

Izvor: Republički zavod za statistiku.

## Eurostat

The numbers of employed by major group and by sub-major group (2025) are from dataset `lfsa_egai2d`, extracted
on 2026-12-18:
<https://ec.europa.eu/eurostat/databrowser/view/lfsa_egai2d/default/table?lang=en>. © Eurostat.

## Language model

The score from 0 to 10 and the explanation in Serbian were written by the model `glm-5.3-flash` (Z.AI) from the
official task list of each occupation, as described in `docs/METHOD.md`.
