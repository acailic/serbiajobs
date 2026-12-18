"""The fetch stage: every file the pipeline reads, downloaded once and cached under data/raw/."""

from __future__ import annotations

import json
import urllib.parse

from pipeline import config
from pipeline.core import fetch, rzs


def _is_json(path) -> None:
    with open(path, encoding="utf-8") as f:
        json.load(f)


def run(*, force: bool = False) -> None:
    """The ILO spreadsheet and its licence, the two RZS PDFs, the Eurostat table and the RZS export."""
    fetch.download("ilo", config.ILO_RAW, config.ILO_FILE, force=force, expect_binary=True)
    fetch.download("ilo", config.ILO_LICENSE, "LICENSE", force=force, expect_binary=True)
    fetch.download("rzs", config.CLASSIFICATION_PDF, "klasifikacija_zanimanja.pdf", force=force, expect_binary=True)
    fetch.download("rzs", config.BULLETIN_PDF, "isz2022.pdf", force=force, expect_binary=True)
    url = f"{config.EUROSTAT_URL}?{urllib.parse.urlencode(config.EUROSTAT_PARAMS)}"
    fetch.download("eurostat", url, f"{config.EUROSTAT_DATASET}.json", force=force, expect_binary=True,
                   validate=_is_json)
    ds = rzs.load_dataset(config.RZS_LFS_DATASET, force=force)
    selection = {
        "indicators": list(ds.indicators),
        "agg-100": [node.id for node in ds.dims["agg-100"] if node.id.strip()],  # the ten groups, not the "Ukupno" box
        "agg-23": ["0"],  # both sexes
        "agg-102": ["RS"],  # the Republic of Serbia
        "agg-2": [node.id for node in ds.dims["agg-2"]],  # every year
    }
    rzs.export(ds, selection, "export.json", force=force)
