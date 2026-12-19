"""The build stage: site/data.json, one static page per occupation, and docs/build-report.md."""

from __future__ import annotations

import html
import json
from datetime import datetime, timezone
from pathlib import Path

from pipeline import config
from pipeline.core import fetch, srtext

SITE_TITLE = "AI i zanimanja u Srbiji"
RUNNING = "{bulletin} · zanimanje {code}"  # the running head of a static page
VERDICT = "Ocena izloženosti nije predviđanje nestanka posla."
MODEL_UNNAMED = "bez imena"  # when the score stage has not recorded which model scored
CATEGORIES = {  # the ILO's potential25, said in Serbian
    "Exposed: Gradient 4": "Najviša izloženost: većina zadataka je u oblasti gde veštačka inteligencija može da preuzme veliki deo posla.",
    "Exposed: Gradient 3": "Znatna izloženost: pojedini zadaci ostaju manje izloženi, ali potencijal automatizacije raste.",
    "Exposed: Gradient 2": "Umerena izloženost: mešavina izloženih i neizloženih zadataka, pa je uticaj nejednak.",
    "Exposed: Gradient 1": "Niska izloženost u celini, ali pojedini zadaci imaju povišen potencijal automatizacije.",
    "Minimal Exposure": "Niska izloženost: pojedini zadaci pokazuju umeren potencijal, ali zanimanje ostaje uglavnom pošteđeno.",
    "Not Exposed": "Nije izloženo: većina zadataka ostaje netaknuta veštačkom inteligencijom.",
}
# The words of the static page: the same keys the interactive entry takes from site/js/strings.js.
# The sentences exist twice, once per runtime, and the test keeps the two identical.
UI = {
    "bulletin": "Statistički bilten",
    "rzsName": "Republički zavod za statistiku",
    "iloName": "Međunarodna organizacija rada",
    "crumbsLabel": "Put do onoga što je otvoreno",
    "code": "Šifra",
    "synonyms": "Drugi nazivi",
    "cardIlo": "Izloženost po ILO-u",
    "layerModel": "Ocena modela",
    "cardWage": "Prosečna godišnja zarada u glavnoj grupi",
    "of100": "od 100",
    "of10": "od 10",
    "perYear": "dinara godišnje",
    "notPublished": "nije objavljeno",
    "lessReliable": "manje pouzdano",
    "cardNoModel": "Model nije dao ocenu za ovo zanimanje.",
    "noSerbianName": "RZS nema srpski naziv za ovo zanimanje; prikazan je naziv na engleskom.",
}
NOTES = {
    "noteRzs": "{rzs}: broj zaposlenih je iz Ankete o radnoj snazi za {lfs}. godinu, a zarade iz Istraživanja o strukturi zarada za {wages}. godinu.",
    "noteIlo": "{ilo}: ocena izloženosti po zanimanju, iz radne sveske 140 (2025).",
    "noteModel": "Jezički model {model}: ocena od 0 do 10 je njegovo mišljenje o zadacima zanimanja, ne merenje.",
}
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
<link rel="icon" href="data:,">
<link rel="preload" href="../fonts/pt-serif-regular-lat.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../fonts/pt-serif-regular-cyr.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../fonts/pt-serif-bold-lat.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../fonts/pt-sans-narrow-bold-lat.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../fonts.css">
<link rel="stylesheet" href="../style.css">
</head>
<body>
<header class="running"><span>{running}</span><span class="r"><a href="{map}">{site_title}</a></span></header>
<main class="entry-page">
<h1>{name}</h1>
<p class="subtitle" lang="sr-Cyrl">{name_cyr}</p>
<article class="entry">
{crumbs}
{hint}
<dl class="facts">{facts}</dl>
<p class="verdict">{verdict}</p>
</article>
<div class="sources">{sources}</div>
</main>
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
    """The static page of one occupation: the entry of the bulletin, without scripts."""
    escape = html.escape
    group = next(g for g in data["groups"] if g["code"] == occupation["group"])
    submajor = next(s for s in data["submajors"] if s["code"] == occupation["submajor"])
    synonyms = occupation["synonyms"]["lat"]
    mean = group["wage_annual_mean"]
    model_name = data["meta"]["llm"]["model"] or MODEL_UNNAMED

    def fact(label: str, body: str) -> str:
        return f"<div><dt>{label}</dt><dd>{body}</dd></div>"

    facts = [fact(escape(UI["code"]), escape(occupation["code"]))]
    if synonyms:
        facts.append(fact(escape(UI["synonyms"]), escape(", ".join(synonyms))))
    facts.append(fact(escape(UI["cardIlo"]),
                      f'<span class="fig">{round(occupation["ilo"]["score"] * 100)}'
                      f'<span class="src">ILO</span></span> {escape(UI["of100"])}'
                      f"<p>{escape(occupation['ilo']['category_sr']['lat'])}</p>"))
    if occupation["llm"]:
        facts.append(fact(escape(UI["layerModel"]),
                          f'<span class="fig">{escape(str(occupation["llm"]["score"]))}'
                          f'<span class="src">model</span></span> {escape(UI["of10"])}'
                          f"<p>{escape(occupation['llm']['rationale']['lat'])}</p>"))
    else:
        facts.append(fact(escape(UI["layerModel"]), f"<p>{escape(UI['cardNoModel'])}</p>"))
    if mean is None:
        facts.append(fact(escape(UI["cardWage"]), escape(UI["notPublished"])))
    else:
        flag = f'<i class="flag"> · {escape(UI["lessReliable"])}</i>' if group["wage_reliability"] == "low" else ""
        wage = f"{mean:,}".replace(",", ".")
        facts.append(fact(escape(UI["cardWage"]),
                          f'<span class="fig">{wage}<span class="src">RZS</span></span> '
                          f'{escape(UI["perYear"])}{flag}'))
    hint = (f'<p class="hint">{escape(UI["noSerbianName"])}</p>'
            if occupation["name_source"] != "rzs" else "")
    crumbs = (f'<nav class="crumbs" aria-label="{escape(UI["crumbsLabel"])}">'
              f'<a href="../index.html#/{escape(group["code"])}">{escape(group["name"]["lat"])}</a> › '
              f'<a href="../index.html#/{escape(submajor["code"])}">{escape(submajor["name"]["lat"])}</a></nav>')
    sources = "".join(f"<p>{line}</p>" for line in (
        '<span class="src">RZS</span> ' + escape(NOTES["noteRzs"].format(
            rzs=UI["rzsName"], lfs=data["meta"]["lfs"]["year"], wages=data["meta"]["wages"]["year"])),
        '<span class="src">ILO</span> ' + escape(NOTES["noteIlo"].format(ilo=UI["iloName"])),
        '<span class="src">model</span> ' + NOTES["noteModel"].format(model=f"<code>{escape(model_name)}</code>"),
    ))
    return PAGE.format(
        title=escape(f"{occupation['name']['lat']} — {SITE_TITLE}"), description=escape(describe(occupation)),
        map=f"../index.html#/{escape(occupation['code'])}", site_title=escape(SITE_TITLE),
        running=escape(RUNNING.format(bulletin=UI["bulletin"], code=occupation["code"])),
        name=escape(occupation["name"]["lat"]), name_cyr=escape(occupation["name"]["cyr"]),
        crumbs=crumbs, hint=hint, facts="".join(facts),
        verdict=escape(VERDICT), sources=sources,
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
