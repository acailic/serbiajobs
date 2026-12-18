---
version: 1
slug: "site-index-html"
primary_target: "site/index.html"
related_targets: ["site/style.css","site/js/app.js","site/js/panel.js","site/js/render.js","site/js/about.js","pipeline/build.py"]
---

# The map and its pages — Bilten

## Scope and visitor mode

`site/index.html`, the interactive map, with its stylesheet, scripts and the page template in `pipeline/build.py` that makes the 427 static pages under `site/z/`. One visual world for both. Visitor mode: Experience — the map leads from the first viewport.

## Audience, job, action

People in Serbia who arrive from a shared link, mostly on a phone, asking "how exposed is my job?". They read the chart, search their occupation, open its entry and send it on.

## Content and proof

`site/data.json`: 10 major groups, 43 sub-major groups, 427 occupations; employed by group and sub-major group (RZS, 2025), mean annual wage by major group (RZS, 2022), the ILO score (0–100) and the model's score (0–10) with a Serbian rationale.

## Constraints

- Every number keeps exactly one source label: RZS, ILO or model. A value that was not published says "nije objavljeno"; a value the source flagged says "manje pouzdano". Nothing is estimated.
- Serbian only; Latin is authored and Cyrillic is generated.
- Every function of the map stays: three layers, search over names and synonyms in either script, addresses, the occupation card, the keyboard (`/`, `Esc`, left arrow).
- Nothing is requested from another server at runtime; fonts are served from the site with their licence recorded in `NOTICE.md`.
- Chosen by the user on 2026-12-18 in the safer register of the second round, code-led. The chosen sketch is `.impeccable/mocks/decision/grounded-bilten.html`.

## Unresolved decisions

No accessibility standard has been set by the user. The Eurostat amendment for the sizes of the sub-major groups is still unconfirmed.

## Direction contract

THESIS: The page is a statistical bulletin that became a living page — warm paper, figures as the argument — and refuses the category's default of a dashboard or a centred headline over cards.

OWN-WORLD: Warm paper, ink and one oxblood; exposure as a ramp of ink-blue tints; hairline rules and outlined chart rectangles; a serif with small caps and tabular figures beside a narrow sans for labels; no boxes, shadows or pills.

STORY: The visitor reads a numbered figure and its caption as in a printed bulletin, trusts each number because its source stands beside it as a superscript, walks from the chart into a table and an entry, and leaves with one honest figure.

FIRST VIEWPORT: A small-caps running head; the title at 50 px; on the left the giant figure 2.869.500 with its superscript RZS, a ruled count table, the search line and the numbered list of layers; on the right "Grafikon 1", its caption, and ten outlined groups filling the rest; notes and sources along the bottom.

FORM: Bilten, candidate 4 of my ordered seven, chosen in the safer re-roll; seed:13a5bcfde48f6324. Signature interaction: touching a figure opens the one-sentence note on its source; the giant figure rewrites itself at every step of the path.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
