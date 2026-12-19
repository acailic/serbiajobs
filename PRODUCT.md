# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People in Serbia who saw a shared link, mostly on a social network or in a messenger, and open it — often on a phone — to see their own occupation or their children's. They arrive with one question ("how exposed is my job?"), not with an interest in methodology. Confirmed by the user on 2026-12-18.

## Product Purpose

A static website, in Serbian, that answers two questions about a job in Serbia: how exposed it is to AI, and how many people do it. It is drawn as a nested treemap. It is a tool for exploring, not a scientific publication; it does not predict job loss. It exists so that the map can be browsed, shared and later grown.

## Positioning

Every one of the 427 occupations is on one map under its official name — Serbian, or the classification's English name where the office published none. The area is the number of people who do the work, the colour is the exposure, and each occupation carries two independent scores — the ILO's research score and a language model's 0–10 with a rationale in Serbian — beside official Serbian figures on employment and wages. Every number says where it comes from and nothing is estimated.

## Operating Context

- Opened from a shared link: `index.html#/2512` on the map, or `z/2512.html`, the page made for messengers (title, both scores, link back).
- Read in Serbian Latin or Serbian Cyrillic, by the visitor's choice; the choice is remembered and can be carried in the address.
- Published on GitHub Pages; every push to `main` republishes. The data is rebuilt by the pipeline in this repository, not by hand.
- The numbers are revised when the sources publish a new year; the model scores change when the model changes.

## Capabilities and Constraints

- Nested map: 10 major groups, 43 sub-major groups, 427 occupations as equal tiles. Headcounts stop at the sub-major group: **no occupation gets a headcount.**
- Three colour layers: the ILO score, the model's score, the mean annual wage of a major group. Search over names and synonyms in either script, with or without diacritics. An entry per occupation in the left column, a static page per occupation, a method section under the button "Odakle brojevi?".
- The honesty rule: every number carries exactly one label, RZS, ILO or model; a value that was not published says "nije objavljeno"; a value the source flagged says "manje pouzdano". Nothing on the page is estimated.
- The interface is only in Serbian, in both scripts. Latin is authored, Cyrillic is generated. There is no English interface.
- Wages are shown only at the level of the ten major groups.
- Nothing is copied from karpathy/jobs, which has no licence; it is named as the inspiration.
- At runtime the site asks nothing from any other server. It has no build step.
- Visual world since 2026-12-18: Bilten, a statistical bulletin that became a living page (direction contract in `.impeccable/surfaces/site-index-html.md`). The visible title of the map is 'Veštačka inteligencija i zanimanja u Srbiji', and since the rebuild it is also the map's `<title>`; the pages for messengers keep the site name 'AI i zanimanja u Srbiji' after the occupation's name.
- **Open decision:** the sizes of the sub-major groups come from Eurostat's table of the office's own survey, with the office's database as a cross-check. The user was asked once and has not answered; everything else about the nested map is confirmed.
- **Open decision:** no accessibility standard has been set. The keyboard operation the page has today (the `/` key for search, `Esc`, the left arrow) and both scripts stay. What the build verified on 2026-12-19: the keyboard focus order, reduced motion, the 24 px target size of the legend's marks, a standing unit test that keeps the text on every step of the three ramps at 4.5 : 1 or better (`tests/js/treemap.test.js`), the contrast of the ruled rows' words (6.36 : 1, computed once with the WCAG formula), and the page at widths from 360 to 2560 px. No full audit against a standard was made.

## Brand Commitments

- Name: serbiajobs. Title of the page: "Veštačka inteligencija i zanimanja u Srbiji" (in the tab and in link previews too); the name "AI i zanimanja u Srbiji" stays on the repository and after the occupation's name in the titles of the messenger pages.
- Voice: plain Serbian, short sentences, no alarm ("the score is not a prediction that the job will disappear").
- Tone of the page: the calm of a printed bulletin; one accent (oxblood); every figure with its source beside it.
- Attribution is part of the product: the Statistical Office's figures carry its name and link, the ILO's work carries its citation and both disclaimers its licence asks for, the model's score is called an opinion.

## Evidence on Hand

- The data of the live build: `site/data.json` (427 occupations, 427 scored by the model; 2,869,500 employed in 2025), `docs/build-report.md`.
- Sources: the Statistical Office of the Republic of Serbia (Labour Force Survey 2025, Structure of Earnings Survey 2022, Classification of Occupations 2011), Eurostat `lfsa_egai2d`, ILO Working Paper 140 (CC BY 4.0), the model `glm-5.3-flash`.
- The method for readers: `docs/METHOD.md`. Licences and disclaimers: `NOTICE.md`. Six pictures of the current page: `docs/images/`.
- Absences that future work must not fabricate: there are no photographs, no interviews, no testimonials, no user research, no number of employed per occupation, and no measurement of what happened to any job.

## Product Principles

1. Every number says where it comes from, and nothing is estimated. A missing number is shown as missing.
2. The map is the argument: explore first, explain on demand.
3. Serbian only, in both scripts, as equals.
4. Open data and a method anyone can repeat, rather than claims.
5. It must work on a phone, on a shared link, on the first screen.
