"""A complete synthetic input for the build and check stages: 427 occupations in the 40 sub-major groups that
ISCO-08 divides further, with employment and wages that satisfy every invariant."""

from pipeline import config

DIVIDED = config.ISCO_SUBMAJORS[:40]  # "11" to "96"; the three military groups have no occupations


def codes() -> list[str]:
    """427 unique four-digit codes, each inside a sub-major group of ISCO-08."""
    return [DIVIDED[i % len(DIVIDED)] + f"{10 + i // len(DIVIDED):02d}" for i in range(427)]


def bilingual(latin: str) -> dict:
    return {"lat": latin, "cyr": latin}


def interim() -> dict:
    """occupations.json, lfs.json and wages.json as the stages write them, from nothing but config."""
    employed = {code: (index + 1) * 1000 for index, code in enumerate(config.ISCO_SUBMAJORS)}
    by_group = {code: sum(n for sub, n in employed.items() if sub[0] == code) for code in config.ISCO_MAJORS}
    return {
        "occupations.json": {
            "ilo": {"repository": "r", "commit": "c", "file": "f", "paper": "p"},
            "names": {code: bilingual(f"Group {code}") for code in (*config.ISCO_MAJORS, *config.ISCO_SUBMAJORS)},
            "occupations": [
                {"code": code, "title_en": f"Occupation {code}", "name": bilingual(f"Name {code}"),
                 "synonyms": {"lat": [], "cyr": []}, "name_source": "rzs",
                 "ilo": {"score": 0.5, "sd": 0.1, "category": "Not Exposed", "tasks": ["A task"]}}
                for code in codes()],
        },
        "lfs.json": {
            "year": 2025,
            "eurostat": {"dataset": config.EUROSTAT_DATASET, "geo": "RS", "sex": "T", "age": "Y_GE15"},
            "groups": [{"code": code, "employed": n, "reliability": "ok"} for code, n in by_group.items()],
            "submajors": [{"code": code, "employed": n, "reliability": "ok"} for code, n in employed.items()],
            "rzs": {"dataset": config.RZS_LFS_DATASET, "year": 2025,
                    "groups": [{"code": code, "employed": n} for code, n in by_group.items()]},
        },
        "wages.json": {
            "source": "RZS, Bilten", "table": config.BULLETIN_TABLE, "year": config.BULLETIN_YEAR, "total_mean": 1,
            "wages": {code: (None if code == "0" else
                             {"mean": 100000 + int(code) * 1000, "median": 90000, "reliability": "ok"})
                      for code in config.ISCO_MAJORS},
        },
    }


def scores() -> dict:
    """llm_scores.json with every occupation scored 5."""
    return {"model": "m", "base_url": "https://example.org/v1", "scored": "2026-01-01T00:00:00+00:00",
            "scores": {code: {"score": 5,
                              "rationale": "Polovina zadataka je za računarom, a polovina traži prisustvo čoveka."}
                       for code in codes()}}
