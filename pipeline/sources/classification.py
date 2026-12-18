"""The RZS classification of occupations, the Serbian translation of ISCO-08, read from its PDF.

In the systematic list every group has a title line, and a four-digit unit group is followed by synonym lines
under the same code. A line of the PDF can carry the header or the footer of its page; clean() removes them.
"""

from __future__ import annotations

import re

START = "Систематски списак назива занимања"
END = "Структура класификације занимања"
ENTRY = re.compile(r"^\s*(\d{1,4})\s+(\S.*?)\s*$")
CYRILLIC = re.compile(r"[А-ШЁа-шё]")
FOOTER = re.compile(
    r"\s{2,}(?:Републички завод за статистику(?:\s+\d{1,3})?|Прилог 2\.5\.12|Класификација занимања"
    r"(?: - Систематски списак назива занимања)?|Попис становништва, домаћинстава и станова \d{4}\. године"
    r"|stat\.gov\.rs)\s*$")
PAGE_NUMBER = re.compile(r"^\d{1,3}\s+Републички завод за статистику$")  # the footer of an odd page
HEADER = re.compile(
    r"^(?:Прилог [\d.]+|Класификација занимања(?: - .*)?|Попис становништва, домаћинстава и станова \d{4}\. године"
    r"|Републички завод за статистику(?:\s+\d{1,3})?|stat\.gov\.rs)$")


def clean(raw: str) -> str:
    """A line without its form feed and without the header or footer its page adds to it; '' when nothing is left."""
    s = raw.replace("\x0c", " ").strip()
    if not s or PAGE_NUMBER.match(s) or HEADER.match(s):
        return ""
    s = FOOTER.sub("", s)
    return "" if HEADER.match(s) else s


def parse(lines: list[str]) -> dict[str, dict]:
    """{code: {"title": str, "synonyms": [str, …]}} for the systematic list, in Cyrillic as printed.

    The first line of a code's block is its title. The later lines of a four-digit block are its synonyms. A name
    that wraps onto the next line is joined. Nothing outside the systematic list is read.
    """
    start = next((i for i, line in enumerate(lines) if line.strip() == START), None)
    end = next((i for i in range(start + 1, len(lines)) if lines[i].strip() == END), None) if start is not None else None
    if start is None or end is None:  # a revised bulletin, or a text that is not the classification
        raise ValueError("the systematic list of the classification is not in the text: "
                         f"{'its first' if start is None else 'its last'} heading was not found")
    out: dict[str, dict] = {}
    last: str | None = None
    for raw in lines[start + 1:end]:
        s = clean(raw)
        if not s:
            continue
        entry = ENTRY.match(s)
        if entry and CYRILLIC.search(entry.group(2)):
            code, name = entry.group(1), entry.group(2).strip()
            last = code
            if code not in out:
                out[code] = {"title": name, "synonyms": []}
            elif len(code) == 4:
                out[code]["synonyms"].append(name)
        elif last is not None and CYRILLIC.search(s) and not re.match(r"^\d", s):
            record = out[last]
            if record["synonyms"]:
                record["synonyms"][-1] += " " + s
            else:
                record["title"] += " " + s
    return out
