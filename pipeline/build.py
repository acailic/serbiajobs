"""The build stage: site/data.json, one static page per occupation, and docs/build-report.md."""

from __future__ import annotations

import html
import json
from datetime import datetime, timezone
from pathlib import Path

from pipeline import config
from pipeline.core import fetch, srtext

SITE_TITLE = "AI i zanimanja u Srbiji"
CATEGORIES = {  # the ILO's potential25, said in Serbian
    "Exposed: Gradient 4": "Najviša izloženost: većina zadataka je u oblasti gde veštačka inteligencija može da preuzme veliki deo posla.",
    "Exposed: Gradient 3": "Znatna izloženost: pojedini zadaci ostaju manje izloženi, ali potencijal automatizacije raste.",
    "Exposed: Gradient 2": "Umerena izloženost: mešavina izloženih i neizloženih zadataka, pa je uticaj nejednak.",
    "Exposed: Gradient 1": "Niska izloženost u celini, ali pojedini zadaci imaju povišen potencijal automatizacije.",
    "Minimal Exposure": "Niska izloženost: pojedini zadaci pokazuju umeren potencijal, ali zanimanje ostaje uglavnom pošteđeno.",
    "Not Exposed": "Nije izloženo: većina zadataka ostaje netaknuta veštačkom inteligencijom.",
}
NOTE = ("Izvori i objašnjenje ocena su u panelu „Odakle brojevi“ na mapi. Zaposleni: Anketa o radnoj snazi, "
        "Republički zavod za statistiku (ne pokriva Kosovo i Metohiju). Zarade: RZS, Bilten „Istraživanje o "
        "strukturi zarada, 2022“ (firme sa 10 i više zaposlenih). Ocenu izloženosti dali su Gmyrek i sar. 2025, "
        "ILO Working Paper 140 (CC BY 4.0), preuzetu nepromenjeno. Ocenu modela dao je {model}. "
        "Ocena izloženosti nije predviđanje nestanka posla.")
PAGE = """<!doctype html>
<html lang="sr-Latn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{description}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:type" content="website">
<link rel="canonical" href="{map}">
<style>
body {{ margin: 2rem auto; max-width: 34rem; padding: 0 1rem; font-family: system-ui, "Segoe UI", Roboto, sans-serif; line-height: 1.5; color: #1c1c1c; }}
h1 {{ margin: 0.4rem 0 0; }} .cyr {{ font-weight: normal; font-size: 1.1rem; margin: 0.2rem 0 0; }}
.scores {{ display: flex; gap: 2rem; margin: 1.2rem 0; }} .scores b {{ display: block; font-size: 2.2rem; }}
.label {{ font-size: 0.85rem; color: #555; }} .note {{ font-size: 0.85rem; color: #555; border-top: 1px solid #ddd; padding-top: 0.8rem; }}
</style>
</head>
<body>
<p><a href="{map}">&larr; {site_title}</a></p>
<h1>{name}</h1>
<p class="cyr" lang="sr-Cyrl">{name_cyr}</p>
<p class="label">{code} &middot; {group} &middot; {submajor}{synonyms}</p>
<div class="scores">
<div><b>{ilo}</b><span class="label">Izloženost po ILO-u, 0&ndash;100<br><b>ILO</b></span></div>
<div><b>{llm}</b><span class="label">Ocena modela, 0&ndash;10<br><b>model</b></span></div>
<div><b>{wage}</b><span class="label">Prosečna godišnja zarada u grupi, RSD<br><b>RZS</b>{wage_flag}</span></div>
</div>
<p>{category}</p>
<p>{rationale}</p>
<p class="note">{note}</p>
</body>
</html>
"""


def bilingual(latin: str) -> dict:
    return {"lat": latin, "cyr": srtext.to_cyrillic(latin)}


def build(occupations: dict, lfs: dict, wages: dict, scores: dict | None) -> dict:
    """site/data.json as a dict. `scores` is None before the score stage has run."""
    names = occupations["names"]
    by_group = {group["code"]: group for group in lfs["groups"]}
    by_submajor = {sub["code"]: sub for sub in lfs["submajors"]}
    groups = []
    for code in config.ISCO_MAJORS:
        wage = wages["wages"].get(code)
        groups.append({
            "code": code, "name": names[code], "employed": by_group[code]["employed"],
            "reliability": by_group[code]["reliability"],
            "wage_annual_mean": wage["mean"] if wage else None,
            "wage_annual_median": wage["median"] if wage else None,
            "wage_reliability": wage["reliability"] if wage else "none",
        })
    submajors = [{"code": code, "name": names[code], "group": code[0], "employed": by_submajor[code]["employed"],
                  "reliability": by_submajor[code]["reliability"]} for code in config.ISCO_SUBMAJORS]
    answers = (scores or {}).get("scores", {})
    listed = []
    for occupation in occupations["occupations"]:
        answer = answers.get(occupation["code"])
        ilo = occupation["ilo"]
        listed.append({
            "code": occupation["code"], "name": occupation["name"], "name_source": occupation["name_source"],
            "synonyms": occupation["synonyms"], "title_en": occupation["title_en"],
            "submajor": occupation["code"][:2], "group": occupation["code"][0],
            "ilo": {"score": ilo["score"], "sd": ilo["sd"], "category": ilo["category"],
                    "category_sr": bilingual(CATEGORIES.get(ilo["category"], ilo["category"])),
                    "tasks": len(ilo["tasks"])},
            "llm": {"score": answer["score"], "rationale": bilingual(answer["rationale"])} if answer else None,
        })
    return {
        "meta": {
            "lfs": {**lfs["eurostat"], "year": lfs["year"], "rzs_dataset": lfs["rzs"]["dataset"]},
            "ilo": occupations["ilo"],
            "wages": {"source": wages["source"], "table": wages["table"], "year": wages["year"]},
            "llm": {"model": (scores or {}).get("model"), "scored": (scores or {}).get("scored")},
            "built": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "counts": {"occupations": len(listed), "submajors": len(submajors), "groups": len(groups)},
        },
        "groups": groups,
        "submajors": submajors,
        "occupations": listed,
    }


def describe(occupation: dict) -> str:
    """The two scores in two sentences, for the description of a static page."""
    ilo = round(occupation["ilo"]["score"] * 100)
    model = f"{occupation['llm']['score']} od 10" if occupation["llm"] else "nije data"
    return (f"Izloženost po ILO-u: {ilo} od 100. Ocena modela: {model}. "
            f"{occupation['ilo']['category_sr']['lat']}")


def page_html(data: dict, occupation: dict) -> str:
    """The static page of one occupation."""
    escape = html.escape
    group = next(g for g in data["groups"] if g["code"] == occupation["group"])
    submajor = next(s for s in data["submajors"] if s["code"] == occupation["submajor"])
    synonyms = occupation["synonyms"]["lat"][:6]
    mean = group["wage_annual_mean"]
    model = data["meta"]["llm"]["model"] or "model čije ime nije zabeleženo"
    return PAGE.format(
        title=escape(f"{occupation['name']['lat']} — {SITE_TITLE}"), description=escape(describe(occupation)),
        map=f"../index.html#/{occupation['code']}", site_title=SITE_TITLE,
        name=escape(occupation["name"]["lat"]), name_cyr=escape(occupation["name"]["cyr"]),
        code=occupation["code"], group=escape(group["name"]["lat"]), submajor=escape(submajor["name"]["lat"]),
        synonyms=escape(" · " + ", ".join(synonyms)) if synonyms else "",
        ilo=round(occupation["ilo"]["score"] * 100),
        llm=occupation["llm"]["score"] if occupation["llm"] else "&ndash;",
        wage=f"{mean:,}".replace(",", ".") if mean is not None else "nije objavljena",
        wage_flag="<br>manje pouzdano" if group["wage_reliability"] == "low" else "",
        category=escape(occupation["ilo"]["category_sr"]["lat"]),
        rationale=escape(occupation["llm"]["rationale"]["lat"]) if occupation["llm"]
        else "Model nije dao ocenu za ovo zanimanje.",
        note=escape(NOTE.format(model=model)),
    )


def write_pages(data: dict) -> list[Path]:
    """site/z/<code>.html for every occupation; pages of occupations that no longer exist are removed."""
    folder = config.SITE / "z"
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*.html"):
        old.unlink()
    pages = []
    for occupation in data["occupations"]:
        page = folder / f"{occupation['code']}.html"
        page.write_text(page_html(data, occupation), encoding="utf-8")
        pages.append(page)
    return pages


def report_markdown(data: dict) -> str:
    """docs/build-report.md: what is missing, what is flagged, and the extremes of the model's scores."""
    occupations = data["occupations"]
    lines = [
        "# Build report", "",
        f"Built {data['meta']['built']}, with the Labour Force Survey of {data['meta']['lfs']['year']}.", "",
        "## Counts", "",
        f"- occupations: {len(occupations)}",
        f"- sub-major groups: {len(data['submajors'])}",
        f"- groups: {len(data['groups'])}", "",
        "## Occupations without a Serbian name", "",
        *(f"- {o['code']} {o['title_en']}" for o in occupations if o["name_source"] != "rzs"), "",
        "## Occupations without a model score", "",
        *(f"- {o['code']} {o['name']['lat']}" for o in occupations if not o["llm"]), "",
        "## Not published or less reliable", "",
    ]
    for kind, records in (("group", data["groups"]), ("sub-major group", data["submajors"])):
        for record in records:
            if record["employed"] is None:
                lines.append(f"- {kind} {record['code']} {record['name']['lat']}: not published")
            elif record["reliability"] == "low":
                lines.append(f"- {kind} {record['code']} {record['name']['lat']}: less reliable")
    lines += [f"- wage of group {g['code']} {g['name']['lat']}: {g['wage_reliability']}"
              for g in data["groups"] if g["wage_reliability"] != "ok"]
    scored = sorted((o for o in occupations if o["llm"]), key=lambda o: (-o["llm"]["score"], o["code"]))
    for title, part in (("highest", scored[:30]), ("lowest", scored[-30:])):
        lines += ["", f"## The 30 {title} scores of the model", ""]
        lines += [f"- {o['llm']['score']} — {o['code']} {o['name']['lat']}: {o['llm']['rationale']['lat']}"
                  for o in part]
    return "\n".join(lines) + "\n"


def run() -> dict:
    """Read the interim files; write site/data.json, the static pages and the build report."""
    def read(name: str) -> dict:
        return json.loads((config.INTERIM / name).read_text(encoding="utf-8"))

    scores = None
    if (config.INTERIM / "llm_scores.json").exists():
        scores = read("llm_scores.json")
    data = build(read("occupations.json"), read("lfs.json"), read("wages.json"), scores)
    entry = fetch.read_manifest("eurostat").get(f"{config.EUROSTAT_DATASET}.json", {})
    data["meta"]["lfs"]["retrieved"] = entry.get("retrieved")
    config.SITE.mkdir(parents=True, exist_ok=True)
    (config.SITE / "data.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")),
                                           encoding="utf-8")
    pages = write_pages(data)
    config.DOCS.mkdir(parents=True, exist_ok=True)
    (config.DOCS / "build-report.md").write_text(report_markdown(data), encoding="utf-8")
    print(f"built site/data.json ({len(data['occupations'])} occupations), {len(pages)} pages and "
          f"docs/build-report.md")
    return data
