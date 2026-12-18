"""The check stage: the invariants of the design's section 9, on the built site/data.json.

Every invariant is reported; the stage exits with 1 when any of them fails.
"""

from __future__ import annotations

import json

from pipeline import config


class Failure(AssertionError):
    """An invariant that does not hold."""


def counts(data: dict) -> None:
    """1: exactly 427 occupations, 43 sub-major groups and 10 groups, with unique codes of the right length, every
    occupation in the group and sub-major group its code spells, and the ISCO-08 groups of the project."""
    occupations, submajors, groups = data["occupations"], data["submajors"], data["groups"]
    if (len(occupations), len(submajors), len(groups)) != (427, 43, 10):
        raise Failure(f"{len(occupations)} occupations, {len(submajors)} sub-major groups, {len(groups)} groups")
    for records, length, kind in ((occupations, 4, "occupation"), (submajors, 2, "sub-major group"), (groups, 1, "group")):
        codes = [record["code"] for record in records]
        if len(set(codes)) != len(codes) or not all(len(code) == length and code.isdigit() for code in codes):
            raise Failure(f"a {kind} code is not unique or is not {length} digit(s)")
    for occupation in occupations:
        if occupation["submajor"] != occupation["code"][:2] or occupation["group"] != occupation["code"][:1]:
            raise Failure(f"{occupation['code']}: its group and sub-major group are not prefixes of its code")
    if {s["code"] for s in submajors} != set(config.ISCO_SUBMAJORS) or {g["code"] for g in groups} != set(config.ISCO_MAJORS):
        raise Failure("the groups are not the ISCO-08 groups of the project")


def names(data: dict) -> None:
    """2: at most MAX_MISSING_NAMES occupations without a Serbian name."""
    missing = [o["code"] for o in data["occupations"] if o["name_source"] != "rzs"]
    if len(missing) > config.MAX_MISSING_NAMES:
        raise Failure(f"{len(missing)} occupations without a Serbian name: {missing}")


def scores(data: dict) -> None:
    """3: at most MAX_MISSING_SCORES occupations without a model score; every score a whole number from 0 to 10
    with a rationale in both scripts."""
    missing = [o["code"] for o in data["occupations"] if not o["llm"]]
    if len(missing) > config.MAX_MISSING_SCORES:
        raise Failure(f"{len(missing)} occupations without a model score, among them {missing[:12]}")
    for occupation in data["occupations"]:
        answer = occupation["llm"]
        if not answer:
            continue
        rationale = answer["rationale"]
        if (type(answer["score"]) is not int or not 0 <= answer["score"] <= 10
                or not rationale["lat"].strip() or not rationale["cyr"].strip()):
            raise Failure(f"{occupation['code']}: score {answer['score']!r} or an empty rationale")


def ilo_scores(data: dict) -> None:
    """4: every ILO score lies between 0 and 1."""
    bad = [o["code"] for o in data["occupations"] if not 0 <= o["ilo"]["score"] <= 1]
    if bad:
        raise Failure(f"an ILO score outside 0 to 1: {bad[:12]}")


def submajor_sums(data: dict) -> None:
    """5: the published sub-major values of a group sum to within SUBMAJOR_SUM_TOLERANCE persons of it."""
    for group in data["groups"]:
        if group["employed"] is None:
            continue
        total = sum(sub["employed"] or 0 for sub in data["submajors"] if sub["group"] == group["code"])
        if abs(total - group["employed"]) > config.SUBMAJOR_SUM_TOLERANCE:
            raise Failure(f"group {group['code']}: {total} against {group['employed']}")


def rzs_crosscheck(data: dict, lfs: dict | None) -> None:
    """6: every major-group value equals the office's export within RZS_CROSSCHECK_TOLERANCE persons."""
    if not lfs:
        raise Failure("data/interim/lfs.json is missing, so there is nothing to cross-check with")
    office = {record["code"]: record["employed"] for record in lfs["rzs"]["groups"]}
    for group in data["groups"]:
        theirs, ours = office.get(group["code"]), group["employed"]
        if ours is None or theirs is None or abs(theirs - ours) > config.RZS_CROSSCHECK_TOLERANCE:
            raise Failure(f"group {group['code']}: {ours} against the office's {theirs}")


def wages(data: dict) -> None:
    """7: each of the nine groups has a mean annual wage or is marked as not available; no wage is negative."""
    for group in data["groups"]:
        for field in ("wage_annual_mean", "wage_annual_median"):
            if group[field] is not None and group[field] < 0:
                raise Failure(f"group {group['code']}: a negative {field}")
        if group["code"] == "0":
            if group["wage_annual_mean"] is not None:
                raise Failure("group 0 has a wage, and the bulletin prints none")
        elif group["wage_annual_mean"] is None and group["wage_reliability"] != "none":
            raise Failure(f"group {group['code']}: no wage, and not marked as not available")


NUMERIC_FIELDS = {  # the fields that may hold a number, each with the label the design gives it
    "groups[].employed", "groups[].wage_annual_mean", "groups[].wage_annual_median",  # RZS
    "submajors[].employed",  # RZS
    "occupations[].ilo.score", "occupations[].ilo.sd", "occupations[].ilo.tasks",  # ILO
    "occupations[].llm.score",  # model
    "meta.lfs.year", "meta.wages.year", "meta.counts.occupations", "meta.counts.submajors", "meta.counts.groups",
}


def _numbers(node, path: str = ""):
    """(path, value) of every number in a JSON tree; a list item shows as [] in the path."""
    if isinstance(node, bool):
        return
    if isinstance(node, (int, float)):
        yield path, node
    elif isinstance(node, dict):
        for key, value in node.items():
            yield from _numbers(value, f"{path}.{key}" if path else key)
    elif isinstance(node, list):
        for value in node:
            yield from _numbers(value, path + "[]")


def labels(data: dict) -> None:
    """8: every number sits in a field that the design gives a label."""
    outside = sorted({path for path, _ in _numbers(data) if path not in NUMERIC_FIELDS})
    if outside:
        raise Failure(f"numbers in fields without a label: {outside}")


def run(*, data_only: bool = False) -> bool:
    """Print every invariant with PASS or FAIL. True when all of them hold. `data_only` leaves out the scores."""
    data = json.loads((config.SITE / "data.json").read_text(encoding="utf-8"))
    lfs_path = config.INTERIM / "lfs.json"
    lfs = json.loads(lfs_path.read_text(encoding="utf-8")) if lfs_path.exists() else None
    tests = [("1 counts and codes", lambda: counts(data)), ("2 Serbian names", lambda: names(data))]
    if not data_only:
        tests.append(("3 model scores", lambda: scores(data)))
    tests += [
        ("4 ILO scores", lambda: ilo_scores(data)),
        ("5 sub-major sums", lambda: submajor_sums(data)),
        ("6 cross-check with the RZS export", lambda: rzs_crosscheck(data, lfs)),
        ("7 wages", lambda: wages(data)),
        ("8 labels", lambda: labels(data)),
    ]
    ok = True
    for name, test in tests:
        try:
            test()
            print(f"PASS {name}")
        except (Failure, KeyError, TypeError, ValueError) as failure:  # a broken shape fails its invariant too
            ok = False
            print(f"FAIL {name}: {failure}")
    return ok
