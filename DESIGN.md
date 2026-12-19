---
name: Bilten (serbiajobs)
description: Serbia's labour market as a living statistical bulletin — a treemap on warm paper where every figure carries its source.
colors:
  paper: "#f6f1e6"
  ink: "#1c1a17"
  ink-soft: "#5d574c"
  oxblood: "#7a1f2b"
  oxblood-deep: "#5e1620"
  rule: "rgba(28, 26, 23, .4)"
  neutral: "#e7e1d3"
  bare: "#dcd6c8"
  ilo-mist: "#eef1f6"
  ilo-haze: "#cdd7e5"
  ilo-slate: "#9fb4cf"
  ilo-steel: "#4a6a92"
  ilo-navy: "#14355e"
  model-blush: "#f6e9e6"
  model-clay: "#e3c3bc"
  model-brick: "#cc8f85"
  model-oxblood: "#8f2f3a"
  model-wine: "#6b1a26"
  wage-mist: "#eef3ea"
  wage-sage: "#cfdfc4"
  wage-leaf: "#a3c294"
  wage-forest: "#3f6b36"
  wage-pine: "#22471f"
typography:
  display:
    fontFamily: "PT Serif, Georgia, Times New Roman, serif"
    fontSize: "clamp(30px, 3.5vw, 50px)"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-.005em"
  headline:
    fontFamily: "PT Serif, Georgia, Times New Roman, serif"
    fontSize: "clamp(22px, 2.1vw, 30px)"
    fontWeight: 400
    lineHeight: 1.3
  title:
    fontFamily: "PT Serif, Georgia, Times New Roman, serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "PT Serif, Georgia, Times New Roman, serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "PT Sans Narrow, Arial Narrow, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: ".08em"
  figure:
    fontFamily: "PT Serif, Georgia, Times New Roman, serif"
    fontWeight: 700
    fontFeature: "tnum"
  lead-figure:
    fontFamily: "PT Serif, Georgia, Times New Roman, serif"
    fontSize: "clamp(44px, 4.5vw, 64px)"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  caption:
    fontFamily: "PT Serif, Georgia, Times New Roman, serif"
    fontSize: "13.5px"
    fontWeight: 400
    letterSpacing: ".02em"
spacing:
  margin: "clamp(20px, 4.45vw, 64px)"
  column: "clamp(330px, 31.1vw, 448px)"
  gap: "clamp(28px, 3.9vw, 56px)"
components:
  button-primary:
    backgroundColor: "{colors.oxblood}"
    textColor: "{colors.paper}"
    typography: "{typography.body}"
    rounded: "0"
    padding: ".45rem .85rem"
  button-primary-hover:
    backgroundColor: "{colors.oxblood-deep}"
    textColor: "{colors.paper}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "0"
    padding: ".45rem .85rem"
  button-outline-hover:
    backgroundColor: "transparent"
    textColor: "{colors.oxblood}"
  source-mark:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    padding: "2px 1px"
  figure-inline:
    backgroundColor: "transparent"
    textColor: "{colors.oxblood}"
    typography: "{typography.figure}"
---

# Design System: Bilten (serbiajobs)

## Overview

**Creative North Star: "Bilten — a statistical bulletin that became a living page."**

The page is a printed statistical bulletin that answers to the touch. Warm paper (`#f6f1e6`) is the ground everywhere; ink (`#1c1a17`) is the only text and hairline colour; oxblood (`#7a1f2b`) is the one accent, spent on figures and active states and nothing else. Structure comes from hairline rules, not boxes: there is not one `border-radius`, `box-shadow`, gradient or pill anywhere in the stylesheet. Figures — not chrome — are the argument: the left column opens with the finding, one or two serif sentences whose numbers are set in oxblood, each raised source mark beside it, and the map, the tables and the entry continue the same grammar. The interface is Serbian only, in both scripts as equals: Latin is authored, Cyrillic is generated.

Where the direction contract and the build differ, the build wins. The contract sketched one ink-blue exposure ramp and a giant bare figure 2.869.500; the shipped page gives each of the three layers its own five-step tint ramp (ink-blue for the ILO score, an oxblood wash for the model's score, field green for the wage) and folds the giant number into the finding as its lead figure — the sketch's kickers and hero-metric block were refused by the craft floor and replaced by the finding sentence, which is a rule of this world, not a defect. The chart's height constant (`calc(100vh - 430px)`), the tile name's 1.22 line-height, the marks' 11 px floor and the sheets' three container-driven forms are accepted deviations, recorded where they occur below.

**Key Characteristics:**
- Flat paper world: hairline rules, outlined chart rectangles, no boxes, shadows, radii, pills or gradients.
- One accent: oxblood on lead figures, named links and active states; its deep variant `#5e1620` only as the primary button's hover.
- The finding sentence leads the column; no kickers, no eyebrows, no hero-metric block.
- The honesty rule: every figure carries exactly one raised source mark (RZS, ILO, model) that opens a one-sentence note; absences and flags are set quieter than figures.
- Two self-hosted ParaType faces (PT Serif, PT Sans Narrow) with Latin and Cyrillic subsets; Cyrillic is never typed by hand.
- Numbers as the argument: tabular figures everywhere a value is printed; figure numbers are paths ("Grafikon 1.4", "Tabela 1.43").
- Motion is authored once and small: a 160 ms fade, a 180 ms tile fade-in, a 240 ms layer transition, a 400 ms digit tween; all of it zero under reduced motion.

## Colors

The palette is warm paper, tinted ink, and one oxblood, plus three five-step data ramps — one per layer — that carry the whole map. Secondary text is never grey: it is the ink itself, softened (`#5d574c`, 6.36 : 1 on the paper).

### Primary
- **Oxblood** (`{colors.oxblood}`): the page's single accent. Lead figures inside the finding and the entry, the active legend row's name and rule, the selected table row's rule and tile stroke, the focus ring, the caret, text selection, hover colour of every link and text button, and the primary button's fill. On hover the primary button deepens to **Deep Oxblood** (`{colors.oxblood-deep}`) — its only use.

### Neutral
- **Bulletin Paper** (`{colors.paper}`): the ground of everything, including overlays (tooltip, source note, search results); also the text colour on ramp steps 3–4.
- **Ink** (`{colors.ink}`): all primary text, structural hairlines, tile strokes, table headings' underline; the text colour on ramp steps 0–2.
- **Soft Ink** (`{colors.ink-soft}`): secondary text, tinted from the ink — subtitle, captions, notes, sources, absence sentences, flags. Never plain grey.
- **Rule Grey** (`{colors.rule}` — ink at 40 %): row separators, scrollbar thumb, the stripes pattern of unpublished tiles.
- **Neutral Tile** (`{colors.neutral}`): a tile (or sub-major group) with no value in the current layer; also the background of inline `code`.
- **Bare Tile** (`{colors.bare}`): a tile with no score at all.

### The layer ramps (five steps each, low to high)
- **ILO — ink blue**: `{colors.ilo-mist}`, `{colors.ilo-haze}`, `{colors.ilo-slate}`, `{colors.ilo-steel}`, `{colors.ilo-navy}`. Exposure by the ILO score (0–100).
- **Model — oxblood wash**: `{colors.model-blush}`, `{colors.model-clay}`, `{colors.model-brick}`, `{colors.model-oxblood}`, `{colors.model-wine}`. The model's 0–10 opinion.
- **Wage — field green**: `{colors.wage-mist}`, `{colors.wage-sage}`, `{colors.wage-leaf}`, `{colors.wage-forest}`, `{colors.wage-pine}`. Mean annual wage, major groups only.
- Text on ramp steps 0–2 is ink; on steps 3–4, paper. The step of a tile is `floor(value / max × 5)`; the colour of a group tile is the unweighted mean of its members' scores. A standing unit test keeps every step's label text at 4.5 : 1 or better.

### Named Rules
**The One Accent Rule.** Oxblood is the only accent on the page, and it marks things that carry a number or a state — figures, active rows, selection, focus. It is never decoration.

**The One Mark Rule.** Every figure carries exactly one raised source mark — RZS, ILO or model — a button that opens the one-sentence note about its source. No number without its mark; when a named figure carries the mark, the lead riding beside it goes bare, so no figure is ever marked twice. While the lead's digits tween, figure and mark dim to half together: no unpublished value is ever shown under a mark.

**The Quieter Absence Rule.** A value the source did not publish prints its sentence ("nije objavljeno", "bez ocene ILO-a", "model nije dao ocenu") and a flagged value's "manje pouzdano" — both italic, weight 400, soft ink, never bold, so two absences in neighbouring columns cannot read as one figure.

## Typography

**Display Font:** PT Serif (regular 400, bold 700, italic 400), with Georgia and Times New Roman as fallbacks.
**Body Font:** PT Serif — one serif carries display and body both; the scale is the hierarchy.
**Label Font:** PT Sans Narrow (regular 400, bold 700), with Arial Narrow and Arial as fallbacks — labels, headings of tables, source marks.
**Code Font:** DejaVu Sans Mono / ui-monospace at .88em, on a neutral tile — only ever for identifiers and commands.

**Character:** a bulletin pairing — the serif speaks (titles, sentences, figures), the narrow sans annotates (running head, subtitle, legend names, column headings, marks). Both faces are self-hosted woff2 under `site/fonts/` (OFL, licence files travelling with them), each split by script into `-lat` and `-cyr` subsets declared with `unicode-range`, `font-display: swap`; the Latin subsets of the map page are preloaded. Cyrillic is never authored by hand: new sentences are written in Serbian Latin in `STRINGS` and rendered through `t()` / `to_cyrillic`. The subsets have no glyphs for U+2190–U+2193, so the UI uses "›" and never an arrow character.

### Hierarchy
- **Display** (600, clamp(30px, 3.5vw, 50px), 1.1, -.005em): the page title and the static pages' h1 — the one place the serif sets large.
- **Headline — the finding** (400, clamp(22px, 2.1vw, 30px), 1.3): the sentences that say where the visitor is; the figures inside them are 700 oxblood tabular, and their lead opens at **Lead figure** (700, clamp(44px, 4.5vw, 64px), 1). Flagged figures' "manje pouzdano" rides at .6em italic soft ink.
- **Title** (700, 1.35rem, 1.2): the entry's occupation name; the method's title is the same voice at 22px, its parts at 16px.
- **Body** (400, 16px, 1.55): everything read in sentences; the method holds 14px inside a 46rem measure.
- **Label** (PT Sans Narrow 700, 12–14.5px, letter-spacing .08–.16em, uppercase): the running head (12.5px/.16em), subtitle (14.5px/.14em), legend names (14px/.08em), sheet headings (12px/.08em), source marks (max(.52em, 11px)/.08em), the ruled rows' data labels (12px/.08em).
- **Figure** (700, tabular-nums, never wraps): every printed value — in sentences, tiles, tables. Tiles fit 12–26 px names and 14–56 px figures; inline entry figures 1.5rem; sheet figures right-aligned 700.
- **Caption** (italic 400, 13.5px, .02em): "Grafikon 1. …" above the chart; the sheet caption below its rule.

### Named Rules
**The No-Arrow Rule.** The typefaces have no arrows: separators and paths are drawn with "›", never with U+2190–U+2193. The one place a direction is needed outside text (the way back) is an underlined text button.

**The Tabular Figure Rule.** Every figure is set in PT Serif 700 with `font-variant-numeric: tabular-nums` and forbidden to wrap (`white-space: nowrap`); thousands are dots, decimals commas ("2.869.500", "7,0"), and a heading may wrap while its figures never do.

**The Narrow-Sans Head Rule.** Anything that labels rather than reads — running head, subtitle, legend names, table headings, marks — is PT Sans Narrow, uppercase, letterspaced between .08 and .16em. Sentence text never takes the sans.

## Layout

The page is a folio: a left column beside a figure, on a shared side margin. The side margin is `clamp(20px, 4.45vw, 64px)` (`--margin`), the column `clamp(330px, 31.1vw, 448px)` (`--column`), the gutter `clamp(28px, 3.9vw, 56px)` (`--gap`). Above about 1800 px of viewport every top-level block takes a symmetric side of `max(var(--margin), calc((100% - 1800px) / 2))`: the content holds one centred measure of 1800 px instead of stretching.

**The desk (two columns, from 1180 px):** running head, title, subtitle, then the folio grid `var(--column) minmax(0, 1fr)` — left column: finding (or entry), search, legend, counts; right: crumbs, caption, chart, chart note, sources, sheet. The chart gives its height to the fold: `clamp(360px, calc(100vh - 430px), 540px)`, so at 1440 × 900 the sources row closes the first viewport (the 430 constant is an accepted deviation from the sketch: the sources row must land inside the fold).

**One column (below 1180 px):** the folio drops its side margins and orders the same parts by `order`: finding/entry, search, legend, crumbs, caption, chart (`clamp(300px, 60vw, 460px)`), chart note, then the tail by level (a level marker picks whether sources or the sheet come first: at sub-major and occupation level the occupation table is the content, so it precedes the sources). Below 480 px the chart grows to `calc(130vw - 52px)` — about 1.3 times the map's width, so a 430 px phone names as many tiles as a 360 px one — and the legend rows and the running head re-stack into two lines each.

**The sheet's three forms, by its own box:** `#panel` is a size container. From 800 px of container width the table prints whole (its six honest columns need about 753–769 px); from 660 to 800 a compact table of the same columns (11–14px type, reduced padding, headings allowed to wrap); below 660 it prints as ruled rows — the boxes go block, the figures flow and wrap, each carries its column's word, and the hidden headings keep their words for assistive technology. The thresholds are measured minimums, not taste: the six columns cannot go lower than 655 px.

### Named Rules
**The Centred Measure Rule.** Above about 1800 px of viewport the page stops widening and centres one measure of 1800 px; margins grow equally on both sides.

**The Sheet's Box Rule.** A sheet takes its form from its container's measured minimum — full from 800 px, compact to 800, ruled rows below 660 — whatever the viewport, so no table ever scrolls sideways or lies about its columns.

**The Fold Rule.** The chart yields height so the sources row closes the first viewport at the desk; on phones it gains height (130vw − 52 px) so tiles can speak.

## Elevation & Depth

The world is flat by conviction. There are no `box-shadow` values anywhere; depth is carried by rules, order and one small pop of z-index. Layering is declared exactly once each: the search results sit at `z-index: 6`, the tooltip at 5, the source note at 40 — and the note is paper with a 1 px ink border, not a floating card. Depth cues that exist are all ink-derived: hairlines (1 px solid ink for structural edges, `rgba(28, 26, 23, .4)` for row separators), the tiles' 1 px `rgba(28, 26, 23, .55)` stroke, the ramp swatches' inset 1 px outline, and the stripes pattern (a 45° 2 px line on a 6 px cell) that marks a tile whose number was never published. Keyboard focus is the one loud depth state: a 2 px oxblood ring (`:focus-visible`) on HTML controls, and on a dark tile a 2 px stroke in that fill's own label colour, at full strength in one frame.

### Named Rules
**The Hairline Structure Rule.** Structure is drawn with rules, declared once — a solid ink line for a structural edge, 40 % ink for a row, dotted currentcolor under a mark, 2 px oxblood for selection. No rule ever doubles as a border under a shadow, because there are no shadows.

## Shapes

Rectangles only. The radius vocabulary is one value — 0 — and it is used everywhere: tiles, buttons, inputs, notes, results, swatches. Form is edges: charts are outlined rectangles; buttons are ruled rectangles or underlined text; tables are columns separated by 1 px rules, not boxed cells; the search is a baseline rule that turns oxblood when focused; the kbd hint is a 1 px ink rectangle. Nothing is a pill; nothing is clipped by geometry — a tile label that does not fit is cut at a word boundary with a glued ellipsis, never masked.

## Components

### Buttons
- **Shape:** rectangles, radius 0; two grammars — text buttons and ruled rectangles.
- **Text buttons:** no background, no border; underlined at 1 px with .18em offset; hover and focus turn oxblood (the way-back button reverses: oxblood at rest, ink on hover). Padding and negative margins grow every small text control to a ≥24 px target without moving a hair of the surrounding rule.
- **Primary (rect):** oxblood fill, paper text, 1 px oxblood border, `.45rem .85rem`; hover fills Deep Oxblood `#5e1620`.
- **Secondary (rect):** transparent on paper, 1 px ink border, ink text; hover turns the border and text oxblood. Used for "Open page" beside "Share".
- **Focus:** `:focus-visible` outline, 2px solid oxblood, offset 2px.

### The finding (signature)
One or two serif sentences that open the column and change with path and layer. Figures inside are oxblood 700 tabular with their raised mark; the first figure of the page is the lead, 44–64 px; a named group is a button riding inside its figure, its colon inside the button's text so no line can begin with punctuation; "manje pouzdano" follows a flagged figure as italic soft ink after a middle dot. The lead's digits tween (400 ms, exponential ease-out) when the navigation keeps its kind, dimming with its mark while rolling; otherwise the sentence fades in (160 ms).

### Source mark (signature)
`RZS`, `ILO`, `model` — a `<button class="src">` raised (`vertical-align: super`) in PT Sans Narrow 700 at `max(.52em, 11px)`, letterspaced .08em, underlined with 1 px dotted currentcolor, 2px/1px padding. Inside a finding it carries no text of its own (the label rides in `data-label`), so the sentence stays one sentence. It always opens the one-sentence note; hover and focus turn it oxblood. Nothing may set it below 11 px.

### Source note
A fixed paper note, max-width 360 px, 1 px ink border, 13px/1.45, opened beside the mark that called it (fade and 4 px rise over 120 ms). One sentence per source, with the years and the model's name from the data. Closes on a second tap of the mark, Esc, an outside click, a scroll, or a width-changing resize.

### Search
A baseline: input and a bordered `/` kbd sitting on one bottom rule; focus-within turns the rule oxblood. Placeholder 19px serif soft ink (a 16-character short form below 480 px so it never clips). Results drop as ruled listbox rows — name over `code · ILO score`, synonyms after "›" — the active row oxblood; the input is the combobox (aria-expanded, aria-activedescendant), each option carries its own click.

### Legend
Three rows that are both legend and switch: five outlined ramp swatches (22×13, inset 1 px `rgba(28,26,23,.55)`), the layer's name (narrow sans uppercase), the scale's ends in tabular figures, and the source mark. The active row takes an oxblood rule underneath and an oxblood 700 name. One sentence under the rows names the colourless rectangle.

### Sheets (signature)
Tables under the chart, captioned "Tabela ⟨path⟩." in italic. Column headings: narrow sans 700 uppercase 12px over a solid ink rule, with the column's source mark beside the words. Cells: values right-aligned 700 tabular, bare (marks live in the headings); codes left in the first column; the name of a row is an underlined button that opens it; the open row carries a 2 px oxblood top rule. Absences print their sentence in italic soft ink; flags ride at .78em italic. The three container forms are specified under Layout.

### Chart tiles (signature)
Squarified d3 treemap on the paper, outlined 1 px `rgba(28,26,23,.55)`; hover deepens the stroke to ink; the selected tile gets a 2 px oxblood stroke; keyboard focus draws a 2 px stroke in the fill's own label colour with no stroke transition. Labels live in a flex column spread between the label's top and the figures' bottom: name first (700, 12–26 px, line-height 1.22 — the smallest value whose box covers PT Serif's real content area), figures at the bottom (700 tabular 14–56 px, each with its mark). A measured fit model steps the type down to the floors, lays figures in a row on short wide tiles, gives up name lines, then figures, then keeps a word-wrapped name alone; a name breaks only between words and a cut ends with the ellipsis glued to its last word; a tile too small for even that shows no label — the tooltip speaks for it. A member with no published number is a 14 px strip on the right, filled with the 45° stripes pattern and, when tall enough, a rotated 11 px "nije objavljeno".

### Tooltip
A small ruled note on paper: 1 px `rgba(28,26,23,.4)` border, 13px/1.4, max-width 62 % (90 % on one column), follows the pointer, hides over a source mark so the note can be read.

### Entry (the occupation in the column)
Crumbs, the name as h2 (1.35rem), the English-name hint when due, then a definition list of ruled rows (8.5rem labels, soft-ink 0.85rem) — code, synonyms, ILO figure + category sentence, model figure + rationale, wage figure + per-year + flag — then Share (primary) and Open page (secondary), the share status, and the way back as an underlined text button. The static pages under `site/z/` print the same entry without scripts on the same paper: the name speaks in the title's voice, the generated Cyrillic name sits under it as a `lang="sr-Cyrl"` subtitle, the verdict sentence closes, and the three source notes stand as a list.

### Navigation
Crumbs above the caption: every ancestor a button, the level itself plain text, separated by "›"; the entry's path carries its own aria-label so the two navs never share a name. The running head: "Statistički bilten" left; data year, the script switch (each name shown in its own script), GitHub right, on one hairline; on a phone the year takes the second line and no line leads with a separator. Figure numbers are the path: "Grafikon 1", "Grafikon 1.4", "Tabela 1.43".

### Method and footer
"Odakle brojevi?" opens the method inline under the notes (aria-expanded; Esc closes): 14px on a 46rem measure, title 22px, parts 16px, the three source labels as ruled definition rows, the ILO citation and its two licence statements in English with Serbian beside them. The footer closes the document with the sources, their years, "Ništa na ovoj mapi nije naša procena." above it, and the attributions (karpathy/jobs as inspiration, d3, the code).

### Named Rules
**The Finding Leads Rule.** A column opens with the sentence that says where the visitor is — never with a kicker, an eyebrow, or a bare number over a label. (The sketch's kickers and giant-number block were refused and replaced by the finding; that refusal is this world's rule.)

**The Whole-Word Rule.** A tile name breaks only between words and a cut ends with "…" glued to its last kept word; the fit steps the type down (name floor 12 px, figure floor 14 px, mark floor 11 px) before it ever cuts, and a tile whose first word cannot fit shows no name at all.

**The 24-px Target Rule.** Every small control (marks, head controls, method button) grows its hit box to at least 24 px with padding and hands the room straight back with negative margins, so the composition never moves.

## Do's and Don'ts

### Do:
- **Do** give every figure exactly one raised source mark — PT Sans Narrow 700, `max(.52em, 11px)`, dotted underline — as a button that opens the one-sentence note about RZS, ILO or the model.
- **Do** print values in PT Serif 700 tabular-nums, oxblood inside sentences, right-aligned in tables, thousands dotted ("2.869.500"), decimals comma ("7,0").
- **Do** keep the chart's height `clamp(360px, calc(100vh - 430px), 540px)` at the desk (sources close the fold), `clamp(300px, 60vw, 460px)` in one column, `calc(130vw - 52px)` below 480 px.
- **Do** write new sentences in Serbian Latin through `STRINGS` / `t()`; Cyrillic is generated, and each script's name in the switch is shown in its own letters.
- **Do** theme the browser surfaces from the palette: selection oxblood with paper text, caret oxblood, scrollbars `--rule` on paper, focus ring 2px oxblood, links underlined 1 px at .18em offset.
- **Do** keep motion to the authored set — 160 ms fade, 180 ms tile-in from opacity .4, 240 ms `cubic-bezier(.2,.8,.2,1)` layer transition, 120 ms note, 400 ms lead tween — and zero everything under `prefers-reduced-motion`.
- **Do** number figures by their path ("Grafikon 1.4", "Tabela 1.43") and caption them with level, layer and year.

### Don't:
- **Don't** open a column with a kicker or eyebrow, or lead with a bare hero number over a label — the finding sentence is the opener of this world.
- **Don't** use boxes, shadows, border-radius, pills or gradients; structure is hairlines on paper, radius is 0 everywhere.
- **Don't** type an arrow character (U+2190–U+2193 — the faces have no glyphs); use "›".
- **Don't** author Cyrillic by hand or add an English interface; Latin is authored, Cyrillic generated.
- **Don't** estimate a number or show an unpublished value under a mark; a missing value prints its sentence (italic, soft ink, quieter than a figure), a flagged one adds "manje pouzdano".
- **Don't** set a source mark under 11 px, a tile name under 12 px, a tile figure under 14 px, or break a tile name inside a word; a tile too small shows no label and its tooltip speaks.
- **Don't** reach for monospace beyond identifiers and commands, and never for "technical" costume.
- **Don't** open a modal for reading; notes open beside their mark and close on Esc, scroll, outside click — and a sheet never scrolls sideways: it changes form by its container's measured minimum.
