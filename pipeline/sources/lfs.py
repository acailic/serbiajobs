"""The Labour Force Survey: employed persons in Serbia by major group and by sub-major group.

Eurostat publishes the office's survey at the two-digit level of ISCO-08 (dataset lfsa_egai2d, for age 15 and over);
the office's own database stops at the one-digit level and serves as the cross-check. A cell the survey does not
publish is null; a cell it flags is "low".
"""

from __future__ import annotations

import json

from pipeline import config
from pipeline.core import rzs

def labels_from(dataset: rzs.Dataset) -> dict[str, str]:
    """{the text of a node: its id} for the occupation dimension of the dataset's result page. A record's
    nZanimanje is matched to a major group through it, so no label is ever typed by hand."""
    return {node.text.strip(): node.id for node in dataset.dims["agg-100"] if node.id.strip()}


def _code(category: str) -> str | None:
    """"OC11" → "11" and "OC1" → "1"; None for the total, the non-response and the aggregates such as "OC1-5"."""
    if not category.startswith("OC") or "-" in category:
        return None
    return category[2:]


def _flat(positions: dict[str, int], order: list[str], size: list[int]) -> int:
    """The flat index of a cell of a JSON-stat table; a dimension that is not a position takes its first category."""
    flat, stride = 0, 1
    for dim, n in reversed(list(zip(order, size))):
        flat += positions.get(dim, 0) * stride
        stride *= n
    return flat


def read_eurostat(table: dict) -> dict[int, dict]:
    """{year: {code: {"employed": persons or None, "reliability": "ok" or "low"}}} for every year and code."""
    order, size = table["id"], table["size"]
    for dim, n in zip(order, size):  # the table was asked for one category of everything but ISCO and time
        if dim not in ("isco08", "time") and n != 1:
            raise ValueError(f"the table has {n} categories of {dim} where one was asked for")
    index = {dim: table["dimension"][dim]["category"]["index"] for dim in order}
    values, status = table.get("value", {}), table.get("status", {})
    out: dict[int, dict] = {}
    for year, t in index["time"].items():
        cells = out[int(year)] = {}
        for category, i in index["isco08"].items():
            code = _code(category)
            if code is not None:
                flat = str(_flat({"isco08": i, "time": t}, order, size))
                value = values.get(flat)
                cells[code] = {"employed": None if value is None else round(value * 1000),
                               "reliability": "low" if status.get(flat) else "ok"}  # any flag the source gives is a caveat on the value
    return out


def read_rzs(records: list[dict], year: int, labels: dict[str, str]) -> dict[str, int]:
    """{code: persons}: the office's final national figures for both sexes in `year`, by major group. `labels` is
    what labels_from() read from the page."""
    out: dict[str, int] = {}
    for record in records:
        label = str(record.get("nZanimanje", "")).strip()
        wanted = (str(record.get("God+Mes")) == f"{year}00" and str(record.get("nPol")) == "Ukupno"
                  and str(record.get("IDTer", "")).strip() == "RS" and record.get("IDStatusPodatka") == "A"
                  and record.get("IDJedinicaMere") == "THS")
        value = rzs.value(record) if wanted and label in labels else None
        if value is not None:
            out[labels[label]] = round(value * 1000)
    return out


def build(table: dict, records: list[dict], labels: dict[str, str]) -> dict:
    """The interim file, for the latest year the Eurostat table holds."""
    year = max(int(y) for y in table["dimension"]["time"]["category"]["index"])
    cells = read_eurostat(table)[year]
    missing = [code for code in (*config.ISCO_MAJORS, *config.ISCO_SUBMAJORS) if code not in cells]
    if missing:
        raise ValueError(f"the Eurostat table has no category for {missing}")
    office = read_rzs(records, year, labels)
    return {
        "year": year,
        "eurostat": {"dataset": config.EUROSTAT_DATASET, "geo": config.EUROSTAT_PARAMS["geo"],
                     "sex": config.EUROSTAT_PARAMS["sex"], "age": config.EUROSTAT_PARAMS["age"]},
        "groups": [dict(code=code, **cells[code]) for code in config.ISCO_MAJORS],
        "submajors": [dict(code=code, **cells[code]) for code in config.ISCO_SUBMAJORS],
        "rzs": {"dataset": config.RZS_LFS_DATASET, "year": year,
                "groups": [{"code": code, "employed": office.get(code)} for code in config.ISCO_MAJORS]},
    }


def run() -> dict:
    """Read the cached Eurostat table and the cached RZS export, and write data/interim/lfs.json."""
    table = json.loads((config.RAW / "eurostat" / f"{config.EUROSTAT_DATASET}.json").read_text(encoding="utf-8"))
    records = json.loads((config.RAW / rzs.SOURCE_ID / "export.json").read_text(encoding="utf-8"))
    labels = labels_from(rzs.load_dataset(config.RZS_LFS_DATASET))
    data = build(table, records, labels)
    config.INTERIM.mkdir(parents=True, exist_ok=True)
    (config.INTERIM / "lfs.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    total = sum(group["employed"] or 0 for group in data["groups"])
    unpublished = [sub["code"] for sub in data["submajors"] if sub["employed"] is None]
    print(f"lfs {data['year']}: {total:,} employed in {len(data['groups'])} groups and {len(data['submajors'])} "
          f"sub-major groups; not published: {unpublished}")
    return data
