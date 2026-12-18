"""Wages by major group, from the RZS bulletin on the 2022 earnings structure survey, table 2.1.4."""

from __future__ import annotations

import json
import re

from pipeline import config
from pipeline.core.pdf import pdf_text

ROWS = {  # the nine rows of the block "Укупно", in the Cyrillic of the bulletin
    "Руководиоци (директори), функционери и законодавци": "1",
    "Стручњаци и уметници": "2",
    "Инжењери, стручни сарадници и техничари": "3",
    "Административни службеници": "4",
    "Услужна и трговачка занимања": "5",
    "Пољопривредници, шумари, рибари и сродни": "6",
    "Занатлије и сродни": "7",
    "Руковаоци машинама и постројењима, монтери и возачи": "8",
    "Једноставна занимања": "9",
}
BLOCKS = ("Укупно", "Мушкарци", "Жене")  # the three blocks of the table; only "Укупно" is read
TOTAL = "Свега"
TOTAL_MEAN = "1366633"
NUMERIC = re.compile(r"^\(?\d[\d.,]*\)?$|^/$")
MINIMUM = 5  # a row carries seven numbers; fewer at the end of a line do not end a row


def _split(tokens: list[str]) -> tuple[str, list[str]]:
    """(the words of a name, the numbers that follow them) of one line."""
    for k in range(len(tokens)):
        if len(tokens) - k >= MINIMUM and all(NUMERIC.match(token) for token in tokens[k:]):
            return " ".join(tokens[:k]), tokens[k:]
    return " ".join(tokens), []


def rows(lines: list[str]) -> list[tuple[str, list[str]]]:
    """(name, numbers) for every row of the table, block headings included with no numbers. A name can wrap over
    lines, and its numbers can sit on the next line."""
    out: list[tuple[str, list[str]]] = []
    pending: list[str] = []
    for line in lines:
        name, numbers = _split(line.split())
        if name in BLOCKS and not numbers:
            out.append((name, []))
            pending = []  # a block heading: what gathered above it belongs to the table's head
        elif numbers:
            out.append((" ".join(pending + ([name] if name else [])), numbers))
            pending = []
        elif name:
            pending.append(name)
    return out


def _value(token: str) -> tuple[int | None, bool]:
    """(the number, whether the bulletin prints it in parentheses); (None, False) for "/"."""
    if token == "/":
        return None, False
    return int(token.strip("()").replace(".", "").replace(",", "")), token.startswith("(")


def parse(lines: list[str]) -> dict:
    """{"total_mean": int, "wages": {code: {"mean", "median", "reliability"} or None}}.

    The block "Укупно" of table 2.1.4 is read: the row "Свега" with the national mean, then the nine major groups.
    The national mean opens three other tables of the bulletin too, so the right "Свега" is the one that is followed
    by a major group. The first number of a row is the mean annual earnings, the fifth the median. Parentheses mean
    "less reliable" and "/" means "not available". A major group without a row is an error.
    """
    table = rows(lines)
    totals = [i for i, (name, numbers) in enumerate(table) if name == TOTAL and numbers[:1] == [TOTAL_MEAN]]
    start = next((i for i in totals if i + 1 < len(table) and table[i + 1][0] in ROWS), None)
    if start is None:
        raise ValueError(f"no '{TOTAL}' row with the mean {TOTAL_MEAN} is followed by a major group")
    found: dict[str, dict] = {}
    for name, numbers in table[start + 1:]:
        if name in BLOCKS:
            break
        if name not in ROWS:
            raise ValueError(f"a row of the earnings table that is not a major group: {name!r}")
        mean, mean_low = _value(numbers[0])
        median, median_low = _value(numbers[4])
        found[ROWS[name]] = {
            "mean": mean, "median": median,
            "reliability": "none" if mean is None and median is None else "low" if mean_low or median_low else "ok",
        }
    missing = [code for code in "123456789" if code not in found]
    if missing:
        raise ValueError(f"the earnings table has no row for the major groups {missing}")
    return {"total_mean": int(TOTAL_MEAN), "wages": {code: found.get(code) for code in config.ISCO_MAJORS}}


def run() -> dict:
    """Read the cached bulletin PDF and write data/interim/wages.json."""
    data = {"source": config.BULLETIN, "table": config.BULLETIN_TABLE, "year": config.BULLETIN_YEAR,
            **parse(pdf_text(config.RAW / "rzs" / "isz2022.pdf"))}
    config.INTERIM.mkdir(parents=True, exist_ok=True)
    (config.INTERIM / "wages.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    shown = ", ".join(f"{code} {wage['mean'] if wage else '-'}" for code, wage in data["wages"].items())
    print(f"wages {config.BULLETIN_YEAR}, mean annual by major group: {shown}")
    return data
