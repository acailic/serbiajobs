"""The ILO's exposure scores: one record per occupation, from the task-level spreadsheet."""

from __future__ import annotations

from pathlib import Path

import openpyxl

COLUMNS = ("ISCO_08", "Title", "Task_ISCO", "mean_score_2025", "SD_2025", "potential25")


def _unit(value, code: str, what: str) -> float:
    number = float(value)
    if not 0 <= number <= 1:
        raise ValueError(f"{code}: {what} {number} is outside the interval from 0 to 1")
    return number


def read_ilo(path: Path) -> list[dict]:
    """One record per occupation, in the order of the spreadsheet's first row for it:

        {"code": "1111", "title_en": "Legislators", "score": 0.31, "sd": 0.04, "category": "Not Exposed",
         "tasks": ["…", …]}

    `score` is the occupation's mean over its tasks, as the ILO published it, taken over unchanged. Task rows of one
    occupation that disagree on the mean or the standard deviation are an error, and so is a score outside 0 to 1.
    """
    workbook = openpyxl.load_workbook(path, read_only=True)
    try:
        sheet = workbook.worksheets[0]
        rows = sheet.iter_rows(values_only=True)
        header = [str(cell).strip() for cell in next(rows)]
        column = {name: header.index(name) for name in COLUMNS}
        out: dict[str, dict] = {}
        for row in rows:
            code = str(row[column["ISCO_08"]]).strip()
            if not (len(code) == 4 and code.isdigit()):
                raise ValueError(f"not a four-digit ISCO-08 code: {code!r}")
            score = _unit(row[column["mean_score_2025"]], code, "mean score")
            sd = float(row[column["SD_2025"]])
            record = out.setdefault(code, {
                "code": code, "title_en": str(row[column["Title"]]).strip(), "score": score, "sd": sd,
                "category": str(row[column["potential25"]]).strip(), "tasks": [],
            })
            if abs(record["score"] - score) > 1e-9 or abs(record["sd"] - sd) > 1e-9:
                raise ValueError(f"{code}: its task rows disagree on the mean score or the standard deviation")
            record["tasks"].append(str(row[column["Task_ISCO"]]).strip())
    finally:
        workbook.close()
    return list(out.values())
