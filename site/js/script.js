// Serbian Latin and Cyrillic in the browser, with the tables and rules of pipeline/core/srtext.py.
// tests/js/script.test.js keeps the two in step: the same cases are run against the Python module.

// Latin to Cyrillic, digraphs first, so that "lj", "nj" and "dž" never split into two letters.
export const L2C_DIGRAPHS = [
  ["DŽ", "Џ"],
  ["Dž", "Џ"],
  ["dž", "џ"],
  ["LJ", "Љ"],
  ["Lj", "Љ"],
  ["lj", "љ"],
  ["NJ", "Њ"],
  ["Nj", "Њ"],
  ["nj", "њ"],
];
export const L2C = new Map(Object.entries({
  "a": "а", "A": "А", "b": "б", "B": "Б", "c": "ц", "C": "Ц", "d": "д", "D": "Д",
  "e": "е", "E": "Е", "f": "ф", "F": "Ф", "g": "г", "G": "Г", "h": "х", "H": "Х",
  "i": "и", "I": "И", "j": "ј", "J": "Ј", "k": "к", "K": "К", "l": "л", "L": "Л",
  "m": "м", "M": "М", "n": "н", "N": "Н", "o": "о", "O": "О", "p": "п", "P": "П",
  "r": "р", "R": "Р", "s": "с", "S": "С", "t": "т", "T": "Т", "u": "у", "U": "У",
  "v": "в", "V": "В", "z": "з", "Z": "З", "ć": "ћ", "Ć": "Ћ", "č": "ч", "Č": "Ч",
  "đ": "ђ", "Đ": "Ђ", "š": "ш", "Š": "Ш", "ž": "ж", "Ž": "Ж",
}));
// Cyrillic to Latin, one letter at a time; the three Cyrillic digraph letters are handled per word.
export const C2L = new Map(Object.entries({
  "а": "a", "А": "A", "б": "b", "Б": "B", "в": "v", "В": "V", "г": "g", "Г": "G",
  "д": "d", "Д": "D", "е": "e", "Е": "E", "ж": "ž", "Ж": "Ž", "з": "z", "З": "Z",
  "и": "i", "И": "I", "к": "k", "К": "K", "л": "l", "Л": "L", "м": "m", "М": "M",
  "н": "n", "Н": "N", "о": "o", "О": "O", "п": "p", "П": "P", "р": "r", "Р": "R",
  "с": "s", "С": "S", "т": "t", "Т": "T", "у": "u", "У": "U", "ф": "f", "Ф": "F",
  "х": "h", "Х": "H", "ц": "c", "Ц": "C", "ч": "č", "Ч": "Č", "ш": "š", "Ш": "Š",
  "ђ": "đ", "Ђ": "Đ", "ј": "j", "Ј": "J", "ћ": "ć", "Ћ": "Ć",
}));
export const C2L_DIGRAPHS = {
  "љ": "lj",
  "њ": "nj",
  "џ": "dž",
  "Љ": ["Lj", "LJ"],
  "Њ": ["Nj", "NJ"],
  "Џ": ["Dž", "DŽ"],
};
// Names that are written in Latin in both scripts: publishers, products, licences and acronyms.
export const PROTECTED = [
  "AI", "CC BY 4.0", "Eurostat", "GitHub Pages", "GitHub", "GLM",
  "ILO", "ISCO-08", "ISCO", "MIT", "Viber", "WhatsApp",
  "Z.AI", "d3",
];

const IDENTIFIER = [
  "(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]{2,}(?:\\.[A-Za-z0-9_-]+)*\\.[A-Za-z]{2,}",
  "|[A-Za-z]*[QWXYqwxy][A-Za-z]*",
  "|[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+",
  "|[A-Za-z]+[0-9][A-Za-z0-9]*|[0-9]+[A-Za-z][A-Za-z0-9]*",
].join("");
const PROTECT = new RegExp(
  "(?<![A-Za-z0-9_])(" + IDENTIFIER + "|" +
  [...PROTECTED].sort((a, b) => b.length - a.length).map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") +
  ")(?![A-Za-z0-9_])", "g");
const WORD = /\p{L}+/gu;  // letters of any script: JavaScript's \w is ASCII only

export function toCyrillic(text) {
  if (!text) return text;
  return String(text).split(PROTECT).map((part, k) => {
    if (k % 2) return part;
    for (const [latin, cyrillic] of L2C_DIGRAPHS) part = part.split(latin).join(cyrillic);
    return [...part].map((ch) => L2C.get(ch) ?? ch).join("");
  }).join("");
}

export function toLatin(text) {
  if (!text) return text;
  text = String(text);
  let out = "", pos = 0;
  for (const match of text.matchAll(WORD)) {
    out += text.slice(pos, match.index);
    const word = match[0];
    if ([...word].some((ch) => Object.hasOwn(C2L_DIGRAPHS, ch) || C2L.has(ch))) {
      const caps = word.length > 1 && word === word.toUpperCase();
      out += [...word].map((ch) => {
        const digraph = C2L_DIGRAPHS[ch];
        if (digraph) return Array.isArray(digraph) ? digraph[caps ? 1 : 0] : digraph;
        return C2L.get(ch) ?? ch;
      }).join("");
    } else {
      out += word;
    }
    pos = match.index + word.length;
  }
  return out + text.slice(pos);
}

const SEARCH_DIGRAPHS = [["DŽ", "DZ"], ["Dž", "Dz"], ["dž", "dz"], ["Đ", "Dj"], ["đ", "dj"]];
const SEARCH_LETTERS = new Map(Object.entries({"č": "c", "ć": "c", "š": "s", "ž": "z", "Č": "C", "Ć": "C", "Š": "S", "Ž": "Z"}));

export function searchKey(text) {
  if (text === null || text === undefined) return "";
  let key = toLatin(String(text));
  for (const [latin, plain] of SEARCH_DIGRAPHS) key = key.split(latin).join(plain);
  key = [...key].map((ch) => SEARCH_LETTERS.get(ch) ?? ch).join("").toLowerCase();
  return key.replace(/[^a-z0-9]+/g, " ").trim();
}

// The script of the page: a `script=cyr` or `script=lat` parameter in the address wins, then the last choice, then Latin.
const STORAGE = "serbiajobs.script";

export function currentScript() {
  const fromAddress = new URLSearchParams(globalThis.location?.search ?? "").get("script");
  if (fromAddress === "cyr" || fromAddress === "lat") return fromAddress;
  return globalThis.localStorage?.getItem(STORAGE) === "cyr" ? "cyr" : "lat";
}

export function rememberScript(script) {
  globalThis.localStorage?.setItem(STORAGE, script);
}
