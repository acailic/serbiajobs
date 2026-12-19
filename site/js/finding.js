// The finding: one or two sentences in the left column that say where the visitor is, per layer and path.
// Every figure inside a sentence carries its source as a mark; the mark carries no text of its own (the
// stylesheet reads data-label), so a sentence reads as one plain sentence. The group named by the top
// sentence is a button, and rides inside that sentence's figure span, next to the number it opens.
import { decimal, employed, missing, wage } from "./format.js";
import { escapeHtml, mark } from "./figures.js";
import { nameOf } from "./panel.js";
import { fill as say, ui } from "./strings.js";

const FLAG = () => `<i class="flag"> · ${ui("lessReliable")}</i>`;
const lowEmployed = (member) => member.reliability === "low";
const lowWage = (member) => member.wage_reliability === "low";

// A figure of the finding, and the lead: the giant figure that opens the finding.
const fig = (value, source) => `<span class="fig">${value}${mark(source, false)}</span>`;
const lead = (value, source) => `<span class="fig"><span class="fig-lead">${value}</span>${mark(source, false)}</span>`;

// The named group and its number in one figure, as the top sentence of the whole map says them:
// "Stručnjaci i umetnici: 55", the name a button that opens the group. The colon rides inside the
// button (G1): the button's box is atomic on both Chromium builds — their style engines coerce a
// button's display:inline back to inline-block, and a soft wrap follows the box whatever text
// comes after it, so a colon outside could open a line (a word joiner is measured zero-width
// there but does not suppress the break). Inside, the flattened text of the name and the colon is
// one run with no break before the colon, and the name still wraps between its own words. The
// number and its mark stay on one line (span.num).
const named = (member, value, source) =>
  `<span class="fig"><button type="button" class="name" data-code="${escapeHtml(member.code)}">${nameOf(member.name)}:</button> ` +
  `<span class="num">${value}${mark(source, false)}</span></span>`;

const rounded = (value) => String(Math.round(value));

function wholeMap(view) {
  const total = view.data.groups.reduce((sum, group) => sum + (group.employed ?? 0), 0);
  // The sentence with the employed leads when it is the first figure of the page; behind the wage it does not.
  const root = (isLead) => say("findingRoot", {
    year: view.data.meta.lfs.year,
    employed: isLead ? lead(employed(total), "rzs") : fig(employed(total), "rzs"),
  });
  if (view.layer === "wage") {
    const ranked = view.data.groups.filter((group) => !missing(group.wage_annual_mean))
      .sort((a, b) => b.wage_annual_mean - a.wage_annual_mean);
    if (!ranked.length) return [root(true)];
    const best = ranked[0];
    // The named figure carries the one mark itself, so the lead rides without one (one mark per figure).
    return [say("findingTopWage", { wageYear: view.data.meta.wages.year,
      value: named(best, `<span class="fig-lead">${wage(best.wage_annual_mean)}</span>`, "rzs"),
      flag: lowWage(best) ? FLAG() : "" }), root()];
  }
  const ranked = view.data.groups.map((group) => [group, view.value(group)]).filter(([, value]) => !missing(value))
    .sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return [root(true)];  // nothing is claimed that the data does not state
  const [best, value] = ranked[0];
  const shown = view.layer === "model" ? decimal(value) : rounded(value);
  return [root(true), say(view.layer === "model" ? "findingTopModel" : "findingTopIlo",
    { value: named(best, shown, view.layer) })];
}

// The average of a group or a sub-major group, or the sentence that says why there is none.
function average(view, member, unit) {
  const value = view.value(member);
  if (missing(value)) {
    return say(view.layer === "model" ? "findingNoModel" : "findingNoIlo", { unit: ui(unit) });
  }
  const key = view.layer === "model" ? "findingAverageModel" : "findingAverageIlo";
  return say(key, { value: fig(view.layer === "model" ? decimal(value) : rounded(value), view.layer) });
}

function major(view, group) {
  if (view.layer === "wage") {
    const lines = [missing(group.wage_annual_mean)
      ? say("findingGroupNoWage", { name: nameOf(group.name) })
      : say("findingGroupWage", { name: nameOf(group.name), wageYear: view.data.meta.wages.year,
        value: lead(wage(group.wage_annual_mean), "rzs"), flag: lowWage(group) ? FLAG() : "" })];
    lines.push(say("findingInside", { employed: fig(employed(group.employed), "rzs"),
      flag: lowEmployed(group) ? FLAG() : "" }));
    return lines;
  }
  return [say("findingGroup", { name: nameOf(group.name), employed: lead(employed(group.employed), "rzs"),
    flag: lowEmployed(group) ? FLAG() : "" }), average(view, group, "unitGroup")];
}

function submajor(view, member) {
  if (view.layer === "wage") {
    const group = view.group(member.group);
    const published = group && !missing(group.wage_annual_mean);
    return [published
      ? say("findingSubmajorWage", { name: nameOf(member.name), group: nameOf(group.name),
        wageYear: view.data.meta.wages.year, value: fig(wage(group.wage_annual_mean), "rzs"),
        flag: lowWage(group) ? FLAG() : "" })
      : say("findingSubmajorNoWage", { name: nameOf(member.name), group: nameOf(group.name) })];
  }
  const first = missing(member.employed)
    ? say("findingSubmajorBare", { name: nameOf(member.name) })
    : say("findingSubmajor", { name: nameOf(member.name), employed: lead(employed(member.employed), "rzs"),
      flag: lowEmployed(member) ? FLAG() : "" });
  return [first, average(view, member, "unitSubmajor")];
}

// selection: null for the whole map, a group, a sub-major group, or an occupation, which has no finding.
export function finding(view, selection) {
  if (!selection) return wholeMap(view);
  if (selection.length === 4) return null;
  return selection.length === 1 ? major(view, view.group(selection)) : submajor(view, view.submajor(selection.slice(0, 2)));
}
