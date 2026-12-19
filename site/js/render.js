// Drawing the map with d3, which index.html loads as a global from vendor/d3.v7.min.js.
import { STRIP_WIDTH, layout } from "./treemap.js";

// members: [{code, employed}] → one tile each, sized by the number of employed.
// describe: {mapLabel, selected, fill(tile), label(tile), text(tile), strip}. The tile whose code is `selected`
// is marked. onOpen(code) opens a tile.
// The tiles are joined by their code: when the caller keeps the svg (same level of the chart), the
// rectangles persist and their fill and stroke transition; new rectangles — a changed level — fade in,
// both by the stylesheet (D10).
export function drawMap(d3, container, members, describe, onOpen) {
  // The chart gets its height from the stylesheet (D3); the drawing follows the box it finds.
  const width = Math.max(300, container.clientWidth || 720);
  const height = Math.max(240, container.clientHeight || 420);
  const tiles = layout(d3, members.map((member) => ({ code: member.code, value: member.employed })), width, height);

  let svg = container.querySelector("svg.map-svg");
  if (!svg) {
    container.replaceChildren();
    svg = d3.select(container).append("svg")
      .attr("viewBox", `0 0 ${width} ${height}`).attr("class", "map-svg")
      .attr("role", "group").attr("aria-label", describe.mapLabel).node();
    d3.select(svg).append("defs").append("pattern").attr("id", "stripes")
      .attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)")
      .append("line").attr("y2", 6).attr("stroke", "rgba(28, 26, 23, .4)").attr("stroke-width", 2);
  } else {
    d3.select(svg).attr("viewBox", `0 0 ${width} ${height}`).attr("aria-label", describe.mapLabel);
  }
  const tooltip = d3.select(container.querySelector(".tooltip") ??
    d3.select(container).append("div").attr("class", "tooltip").attr("hidden", "").node());
  // The tooltip is reused across renders: hide it before the tiles are bound again, so a note that
  // was open at the moment of navigation never carries its text and position over the new level.
  tooltip.attr("hidden", "");

  const tile = d3.select(svg).selectAll("g.tile").data(tiles, (d) => d.code).join(
    (enter) => {
      const g = enter.append("g").attr("tabindex", 0).attr("role", "button");
      g.append("rect");
      g.append("foreignObject").append("xhtml:div").attr("class", "tile-label");
      g.append("text").attr("class", "strip-label");
      return g;
    },
    (update) => update,
    (exit) => exit.remove()
  )
    .attr("class", (d) => `tile${d.strip ? " strip" : ""}${d.code === describe.selected ? " selected" : ""}`)
    .attr("transform", (d) => `translate(${d.x},${d.y})`)
    .attr("aria-label", (d) => describe.text(d));

  tile.select("rect").attr("width", (d) => d.width).attr("height", (d) => d.height).attr("fill", (d) => describe.fill(d));
  // A tile whose label does not fit (describe.label answers "" then, D12) has no label; the tooltip
  // says everything on hover.
  tile.select("foreignObject")
    .attr("x", 6).attr("y", 6)
    .attr("width", (d) => Math.max(0, d.width - 12)).attr("height", (d) => Math.max(0, d.height - 12))
    .each(function (d) {
      const label = describe.label(d);
      d3.select(this).attr("display", !d.strip && label ? null : "none")
        .select("div").style("color", describe.ink(d)).html(label);
    });
  tile.select("text")
    .attr("display", (d) => (d.strip && d.height >= 120 ? null : "none"))
    .attr("transform", `translate(${STRIP_WIDTH - 3}, ${height - 8}) rotate(-90)`)
    .text(describe.strip);

  // A click or a key on the source mark inside a tile belongs to the mark, never to the tile:
  // the mark opens the note of its source, and the tile must not open with it — nor show its tooltip.
  const fromMark = (event) => Boolean(event.target.closest(".src"));
  const move = (event, d) => {
    if (fromMark(event)) {
      tooltip.attr("hidden", "");  // over the mark the tile's tooltip hides, so the note can be read
      return;
    }
    const [x, y] = d3.pointer(event, container);
    tooltip.attr("hidden", null).text(describe.text(d))
      .style("left", x > width / 2 ? "" : `${x + 14}px`)
      .style("right", x > width / 2 ? `${width - x + 14}px` : "")
      .style("top", `${Math.min(y + 16, height - 48)}px`);
  };
  tile.on("click", (event, d) => { if (!fromMark(event)) onOpen(d.code); })
    .on("keydown", (event, d) => {
      if (fromMark(event)) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onOpen(d.code);
      }
    })
    // The tooltip answers to real movement only: after a render the browser re-dispatches a
    // synthetic mouseover and mouseenter (no mousemove) to the tile under a parked pointer, and
    // that re-entry must not re-open the note the navigation just closed.
    .on("mousemove", move).on("mouseleave", () => tooltip.attr("hidden", ""))
    .on("focus", (event, d) => {
      if (fromMark(event)) return;
      // On the keyboard the tile outlines itself in its own label colour (M3): describe.ink is the
      // colour the label on this fill is set in, at least 4.5:1 by the unit test; the stylesheet
      // drops the stroke transition on focus, so the ring is at full strength within one frame.
      d3.select(event.currentTarget).select("rect").style("stroke", describe.ink(d));
      tooltip.attr("hidden", null).text(describe.text(d))
        .style("left", `${Math.min(d.x + 6, width / 2)}px`).style("right", "")
        .style("top", `${Math.min(d.y + 6, height - 64)}px`);
    })
    .on("blur", (event) => {
      d3.select(event.currentTarget).select("rect").style("stroke", null);
      tooltip.attr("hidden", "");
    });
}
