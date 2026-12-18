// Search over names and synonyms. A hit on a name comes before a hit on a synonym.
import { searchKey } from "./script.js";

// rank: a name that starts with the query, a name that contains it, then the same two for a synonym.
// `via` is the synonym that matched, or "" when the name did.
export function buildIndex(occupations) {
  const index = [];
  const add = (occupation, text, base, via = "") => {
    const key = searchKey(text);
    if (key) index.push({ code: occupation.code, key, rank: base, via });
  };
  for (const occupation of occupations) {
    add(occupation, occupation.name.lat, 0);
    for (const synonym of occupation.synonyms.lat) add(occupation, synonym, 2, synonym);
  }
  return index;
}

// → [{code, via}], best first.
export function search(index, query, limit = 12) {
  const wanted = searchKey(query);
  if (!wanted) return [];
  const best = new Map();
  for (const entry of index) {
    const found = entry.key.indexOf(wanted);
    if (found < 0) continue;
    const rank = entry.rank + (found === 0 ? 0 : 1);
    if (!best.has(entry.code) || rank < best.get(entry.code).rank) best.set(entry.code, { rank, via: entry.via });
  }
  return [...best.entries()]
    .sort((a, b) => a[1].rank - b[1].rank || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([code, hit]) => ({ code, via: hit.via }));
}
