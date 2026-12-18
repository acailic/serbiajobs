"""The occupations stage: the ILO's 427 occupations, named in Serbian by the RZS classification."""

from __future__ import annotations

import json

from pipeline import config
from pipeline.core import srtext
from pipeline.core.pdf import pdf_text
from pipeline.sources import classification, ilo


def bilingual(cyrillic: str | None, fallback: str) -> dict:
    """{"lat", "cyr"}: the title in Latin, and Cyrillic generated from that Latin. A missing title repeats `fallback`."""
    if cyrillic is None:
        return {"lat": fallback, "cyr": fallback}
    latin = srtext.to_latin(cyrillic)
    return {"lat": latin, "cyr": srtext.to_cyrillic(latin)}


def build(records: list[dict], parsed: dict[str, dict]) -> dict:
    """The interim file: the occupations with their names, and the names of the groups and sub-major groups."""
    occupations = []
    for record in records:
        entry = parsed.get(record["code"])
        synonyms = [srtext.to_latin(synonym) for synonym in entry["synonyms"]] if entry else []
        occupations.append({
            "code": record["code"], "title_en": record["title_en"],
            "ilo": {"score": record["score"], "sd": record["sd"], "category": record["category"],
                    "tasks": record["tasks"]},
            "name": bilingual(entry["title"] if entry else None, record["title_en"]),
            "synonyms": {"lat": synonyms, "cyr": [srtext.to_cyrillic(synonym) for synonym in synonyms]},
            "name_source": "rzs" if entry else "isco-en",
        })
    names = {}
    for code in (*config.ISCO_MAJORS, *config.ISCO_SUBMAJORS):
        entry = parsed.get(code)
        if entry is None:
            raise ValueError(f"the classification has no title for the ISCO-08 group {code}")
        latin = srtext.sentence_case(srtext.to_latin(entry["title"]))
        names[code] = {"lat": latin, "cyr": srtext.to_cyrillic(latin)}
    return {
        "ilo": {"repository": config.ILO_REPOSITORY, "commit": config.ILO_COMMIT, "file": config.ILO_FILE,
                "paper": config.ILO_PAPER},
        "occupations": occupations,
        "names": names,
    }


def run() -> dict:
    """Read the cached spreadsheet and the cached PDF, and write data/interim/occupations.json."""
    records = ilo.read_ilo(config.RAW / "ilo" / config.ILO_FILE)
    parsed = classification.parse(pdf_text(config.RAW / "rzs" / "klasifikacija_zanimanja.pdf"))
    data = build(records, parsed)
    config.INTERIM.mkdir(parents=True, exist_ok=True)
    path = config.INTERIM / "occupations.json"
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    missing = [occupation["code"] for occupation in data["occupations"] if occupation["name_source"] != "rzs"]
    print(f"occupations: {len(data['occupations'])}, {len(data['occupations']) - len(missing)} with a Serbian name, "
          f"without: {missing}")
    return data
