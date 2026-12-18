# serbiajobs pipeline — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the data spine of serbiajobs: fetch four sources, turn them into interim JSON, score the 427 occupations with a language model, and build `site/data.json` that passes every invariant.

**Architecture:** A Python package `pipeline` with one stage per command: `fetch`, `occupations`, `lfs`, `wages`, `score`, `build`, `check`. Every stage reads only cached raw files and interim JSON, so each one can run and be tested alone. Three modules are adapted from serbiaciv: cached downloads, the RZS database client and transliteration.

**Tech Stack:** Python 3.11 or later with uv, `openpyxl`, `pdftotext` from poppler-utils, the standard library for HTTP and JSON, `unittest`.

## Global Constraints

- The design is `docs/superpowers/specs/2026-12-18-serbiajobs-design.md`. Read it first.
- Python 3.11 or later. The only dependency is `openpyxl`; HTTP, JSON and the rest come from the standard library. `pdftotext` is a system dependency.
- Tests use `unittest` and run with `uv run python -m unittest discover -s tests -b` from the repository root. The `-b` is unittest's own buffer: the stages print their progress on stdout and unittest reports on stderr, so a passing run prints nothing but the report, and a failing test shows the output of its stage.
- Docstrings and comments are in English. Text that the site shows is authored in Serbian Latin; Cyrillic is generated with `pipeline.core.srtext`.
- Nothing is copied from karpathy/jobs: it has no licence. The scoring rubric in Task 4 is written from scratch.
- Requests to the RZS dissemination database (data.stat.gov.rs) go out at most one every 1.1 seconds, with the user agent `serbiajobs/0.1 (open data pipeline)`; that server answers 403 to curl's default agent. The two PDFs from publikacije.stat.gov.rs are ordinary downloads.
- Downloads are cached under `data/raw/<source_id>/` with a manifest of provenance. `data/raw/` and `data/interim/` are never committed.
- The 427 occupations are exactly the codes of the ILO spreadsheet. No occupation gets a headcount.
- The label of a number follows from its field: `employed` and `wage_*` are **RZS**, `ilo.*` is **ILO**, `llm.*` is **model**.
- The limits of `check`: at most 8 occupations without a Serbian name, at most 21 without a model score, a sub-major sum within 500 persons of its group, a major group within 50 persons of the RZS export.
- **Task 1 runs alone and is merged first. Tasks 2, 3, 4 and 5 then run in parallel, each in its own worktree.** A task creates and modifies only the files listed under its **Files**. `pipeline/__main__.py`, `pipeline/config.py`, the three `pipeline/core` modules of Task 1 and `pipeline/core/pdf.py` of Task 1b belong to the skeleton and are never touched again: the command line imports each stage's module only when that stage runs, so it is complete from Task 1 on.

## Contracts

Shapes every task hands to the next. The interim files are written with `ensure_ascii=False` and `indent=1`; `site/data.json` is written compact, with `ensure_ascii=False`, because the browser downloads it.

**`data/interim/occupations.json`** (Task 2 writes; Tasks 4 and 5 read)

```
{
  "ilo": {"repository", "commit", "file", "paper"},
  "occupations": [
    {"code": "1111", "title_en": "Legislators",
     "ilo": {"score": 0.31, "sd": 0.04, "category": "Not Exposed", "tasks": ["…", …]},
     "name": {"lat", "cyr"}, "synonyms": {"lat": […], "cyr": […]},
     "name_source": "rzs" | "isco-en"}
  ],
  "names": {"1": {"lat", "cyr"}, "11": {"lat", "cyr"}, …}   # the 10 major and the 43 sub-major groups
}
```

**`data/interim/lfs.json`** (Task 3 writes; Task 5 reads)

```
{
  "year": 2025,
  "eurostat": {"dataset": "lfsa_egai2d", "geo": "RS", "sex": "T", "age": "Y_GE15"},
  "groups":    [{"code": "1", "employed": 114500, "reliability": "ok"} …],   # config.ISCO_MAJORS order
  "submajors": [{"code": "11", "employed": 9700, "reliability": "low"} …],   # config.ISCO_SUBMAJORS order
  "rzs": {"dataset": "240003020206", "year": 2025,
          "groups": [{"code": "1", "employed": 114500} …]}                    # config.ISCO_MAJORS order
}
```

**`data/interim/wages.json`** (Task 3 writes; Task 5 reads)

```
{"source": "RZS, Bilten „Istraživanje o strukturi zarada, 2022“", "table": "2.1.4", "year": 2022,
 "total_mean": 1366633,
 "wages": {"1": {"mean": 2269852, "median": 1662195, "reliability": "ok"}, …, "0": null}}
```

**`data/interim/llm_scores.json`** (Task 4 writes; Task 5 reads)

```
{"model": "glm-5.3-flash", "base_url": "https://…", "scored": "2026-12-18T12:00:00+00:00",
 "scores": {"1111": {"score": 3, "rationale": "…"}, …}}
```

**`site/data.json`** (Task 5 writes; the site reads) is the shape of the spec's section 5, with one addition: `occupations[].ilo.category_sr` is `{"lat", "cyr"}`, the Serbian sentence for the ILO category, so that the site and the static pages need no table of their own.

---

### Task 1: Skeleton, config, core modules and the command line

**Files:**
- Create: `pipeline/__init__.py`, `pipeline/__main__.py`, `pipeline/config.py`
- Create: `pipeline/core/__init__.py`, `pipeline/core/fetch.py`, `pipeline/core/srtext.py`, `pipeline/core/rzs.py`
- Create: `pipeline/sources/__init__.py`, `pipeline/sources/fetcher.py`
- Create: `tests/__init__.py`, `tests/test_fetch.py`, `tests/test_srtext.py`, `tests/test_rzs.py`, `tests/test_cli.py`
- Create: `tests/fixtures/rzs_240003020206_page.html` (generated in step 14 from the real page)
- Commit: `uv.lock`, which `uv run` writes the first time it runs: it pins the one dependency and what it needs

**Interfaces:**
- Consumes: nothing.
- Produces: `pipeline.config` (the constants of section "Global Constraints" and the ISCO code lists), `pipeline.core.fetch.download(source_id, url, rel_path, *, force=False, timeout=120, headers=None, html=False, expect_binary=False, validate=None) -> Path`, `fetch.post(source_id, url, form, rel_path, *, …) -> Path`, `fetch.read_manifest(source_id) -> dict`, `fetch.OFFLINE`; `pipeline.core.srtext.to_cyrillic(text)`, `to_latin(text)`, `search_key(text)`, `sentence_case(latin)`; `pipeline.core.rzs.load_dataset(subarea, *, force=False) -> Dataset`, `rzs.export(ds, selection, rel_path, *, force=False) -> list[dict]`, `rzs.value(record) -> float | None`, `rzs.SOURCE_ID`; `pipeline.sources.fetcher.run(*, force=False)`; the command `uv run python -m pipeline <stage>`.

- [ ] **Step 1: Create the repository skeleton and sync**

```bash
cd ~/Documents/github/serbiajobs
git checkout -b task/01-skeleton
mkdir -p pipeline/core pipeline/sources tests/fixtures
touch pipeline/__init__.py pipeline/core/__init__.py pipeline/sources/__init__.py tests/__init__.py
uv sync
```

Expected: `uv sync` prints `Resolved: … packages` and `Installed: … packages`; `.venv/` exists.

- [ ] **Step 2: Write config.py**

Create `pipeline/config.py`:

```python
"""Everything the pipeline takes as given: where the sources live, what is taken from them, and the limits of `check`."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RAW = DATA / "raw"  # untouched downloads, one folder per source (git-ignored)
INTERIM = DATA / "interim"  # one JSON file per stage (git-ignored)
SITE = ROOT / "site"  # what the browser loads; data.json and z/ are generated and committed
DOCS = ROOT / "docs"

USER_AGENT = "serbiajobs/0.1 (open data pipeline)"
RZS_PAUSE = 1.1  # seconds: the office asks for at most one request a second

# ILO exposure scores, CC-BY-4.0, taken over unchanged
ILO_REPOSITORY = "pgmyrek/2025_GenAI_scores_ISCO08"
ILO_COMMIT = "ce5fc25c2a0db2757c5bfa797c4cfc8b408431ea"
ILO_FILE = "Final_Scores_ISCO08_Gmyrek_et_al_2025.xlsx"
ILO_RAW = f"https://raw.githubusercontent.com/{ILO_REPOSITORY}/{ILO_COMMIT}/{ILO_FILE}"
ILO_LICENSE = f"https://raw.githubusercontent.com/{ILO_REPOSITORY}/{ILO_COMMIT}/LICENSE"
ILO_PAPER = ("Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K., "
             "Troszyński, M. 2025. Generative AI and Jobs: A Refined Global Index of Occupational Exposure. "
             "ILO Working Paper 140. Geneva: International Labour Office. © ILO. https://doi.org/10.54394/HETP0387")

# Republički zavod za statistiku
CLASSIFICATION_PDF = "https://publikacije.stat.gov.rs/G2011/Pdf/G201121007.pdf"
BULLETIN_PDF = "https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf"
BULLETIN = "RZS, Bilten „Istraživanje o strukturi zarada, 2022“"
BULLETIN_TABLE = "2.1.4"
BULLETIN_YEAR = 2022
RZS_RESULT_URL = "https://data.stat.gov.rs/Home/Result/{subarea}?languageCode=sr-Latn"
RZS_EXPORT_URL = "https://data.stat.gov.rs/Home/DisplayResult"
RZS_LFS_DATASET = "240003020206"  # Zaposleni prema zanimanju, polu i regionu, godišnje
RZS_LFS_INDICATOR = "240003020206IND01"

# Eurostat, Labour Force Survey, two-digit occupation, Serbia
EUROSTAT_DATASET = "lfsa_egai2d"
EUROSTAT_URL = f"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{EUROSTAT_DATASET}"
EUROSTAT_PARAMS = {"format": "JSON", "lang": "EN", "geo": "RS", "sex": "T", "age": "Y_GE15"}

# ISCO-08 as this project uses it
ISCO_MAJORS = ("1", "2", "3", "4", "5", "6", "7", "8", "9", "0")
ISCO_SUBMAJORS = ("11", "12", "13", "14", "21", "22", "23", "24", "25", "26", "31", "32", "33", "34", "35",
                  "41", "42", "43", "44", "51", "52", "53", "54", "61", "62", "63", "71", "72", "73", "74", "75",
                  "81", "82", "83", "91", "92", "93", "94", "95", "96", "01", "02", "03")

# The limits of `check`
MAX_MISSING_NAMES = 8  # occupations without a Serbian name, just under 2% of 427
MAX_MISSING_SCORES = 21  # occupations without a model score, 5% of 427
SUBMAJOR_SUM_TOLERANCE = 500  # persons: the unpublished remainder between a group and its sub-major groups
RZS_CROSSCHECK_TOLERANCE = 50  # persons: the rounding of the office's thousands
```

- [ ] **Step 3: Write the failing tests for cached downloads**

Create `tests/test_fetch.py`:

```python
import hashlib
import io
import json
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from pipeline.core import fetch


class _Response(io.BytesIO):
    """What urllib returns: a body with headers."""

    def __init__(self, body: bytes, ctype: str):
        super().__init__(body)
        self.headers = {"Content-Type": ctype}


def _json(path: Path) -> None:
    with open(path, encoding="utf-8") as f:
        json.load(f)


class FetchTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raw = Path(tmp.name)
        for patch in (mock.patch.object(fetch, "RAW", self.raw), mock.patch.object(fetch.time, "sleep")):
            patch.start()
            self.addCleanup(patch.stop)

    def test_download_caches_the_file_and_its_provenance(self):
        url = "https://example.org/a.pdf"
        with mock.patch("urllib.request.urlopen", return_value=_Response(b"abc", "application/pdf")):
            path = fetch.download("src", url, "a.pdf", expect_binary=True)
        with mock.patch("urllib.request.urlopen") as again:
            same = fetch.download("src", url, "a.pdf", expect_binary=True)
        self.assertEqual((path.read_bytes(), same), (b"abc", path))
        again.assert_not_called()
        entry = fetch.read_manifest("src")["a.pdf"]
        self.assertEqual((entry["url"], entry["bytes"]), (url, 3))
        self.assertEqual(entry["sha256"], hashlib.sha256(b"abc").hexdigest())

    def test_an_html_page_is_not_a_data_file(self):
        page = _Response(b"<html>", "text/html; charset=utf-8")
        with mock.patch("urllib.request.urlopen", return_value=page):
            with self.assertRaises(fetch.UnexpectedContentError):
                fetch.download("src", "https://example.org/a.pdf", "a.pdf", expect_binary=True)
        self.assertFalse((self.raw / "src" / "a.pdf").exists())

    def test_an_html_page_can_be_asked_for(self):
        page = _Response(b"<html>", "text/html")
        with mock.patch("urllib.request.urlopen", return_value=page):
            path = fetch.download("rzs_db", "https://example.org/p", "pages/p.html", html=True)
        self.assertEqual(path.read_bytes(), b"<html>")

    def test_offline_uses_only_the_cache(self):
        with mock.patch("urllib.request.urlopen", return_value=_Response(b"abc", "application/pdf")):
            fetch.download("src", "https://example.org/a.pdf", "a.pdf", expect_binary=True)
        with mock.patch.object(fetch, "OFFLINE", True), mock.patch("urllib.request.urlopen") as net:
            fetch.download("src", "https://example.org/a.pdf", "a.pdf", expect_binary=True)
            with self.assertRaises(fetch.OfflineError):
                fetch.download("src", "https://example.org/b.pdf", "b.pdf", expect_binary=True)
        net.assert_not_called()

    def test_a_server_error_is_retried(self):
        error = urllib.error.HTTPError("https://example.org/a.pdf", 500, "boom", {}, None)
        answers = [error, _Response(b"abc", "application/pdf")]
        with mock.patch("urllib.request.urlopen", side_effect=answers):
            path = fetch.download("src", "https://example.org/a.pdf", "a.pdf", expect_binary=True)
        self.assertEqual(path.read_bytes(), b"abc")

    def test_post_sends_the_form_and_caches_the_body(self):
        seen = {}

        def urlopen(request, timeout=None):
            seen["data"] = request.data
            return _Response(b"[{}]", "application/json")

        with mock.patch("urllib.request.urlopen", urlopen):
            path = fetch.post("src", "https://example.org/q", {"a": "1", "b": "x,y"}, "q.json")
        self.assertEqual(seen["data"], b"a=1&b=x%2Cy")
        self.assertEqual(json.loads(path.read_text(encoding="utf-8")), [{}])

    def test_validate_rejects_a_body_that_is_not_what_was_expected(self):
        page = _Response(b"<html>", "application/json")
        with mock.patch("urllib.request.urlopen", return_value=page):
            with self.assertRaises(ValueError):
                fetch.download("src", "https://example.org/t.json", "t.json", validate=_json)
        self.assertFalse((self.raw / "src" / "t.json").exists())


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 4: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_fetch -v`
Expected: `ImportError: cannot import name 'fetch' from 'pipeline.core'`.

- [ ] **Step 5: Write fetch.py**

Create `pipeline/core/fetch.py`:

```python
"""Cached downloads with a manifest of provenance.

Every file a source downloads lands in data/raw/<source_id>/ and is recorded in that folder's manifest.json
(url, sha256, bytes, retrieval time). Downloads are retried on network errors and HTTP 5xx; a failed attempt
never leaves a partial file behind. --offline (see the CLI) means "use only what is cached".

Adapted from serbiaciv (MIT).
"""

from __future__ import annotations

import hashlib
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Callable
from pathlib import Path

from pipeline.config import RAW, USER_AGENT

OFFLINE = False  # set by the CLI's --offline flag
RETRIES = 3  # total attempts per download
BACKOFF = 2.0  # seconds before the 2nd attempt; doubles each time


class OfflineError(RuntimeError):
    """A network request was needed while running with --offline."""


class UnexpectedContentError(RuntimeError):
    """The server answered 200 but with something other than the file that was asked for."""


def _request(url: str, data: bytes | None, headers: dict | None) -> urllib.request.Request:
    return urllib.request.Request(url, data=data, headers={"User-Agent": USER_AGENT, **(headers or {})})


def _retryable(exc: BaseException) -> bool:
    """True for transient failures: HTTP 5xx, connection problems and timeouts (not 4xx)."""
    if isinstance(exc, urllib.error.HTTPError):
        return exc.code >= 500
    return isinstance(exc, (urllib.error.URLError, TimeoutError, ConnectionError))


def _once(url: str, tmp: Path, data: bytes | None, headers: dict | None, timeout: int, html: bool,
          expect_binary: bool) -> tuple[str, int]:
    """One attempt: write the body to `tmp`, return (sha256 hex, size)."""
    digest, size = hashlib.sha256(), 0
    with urllib.request.urlopen(_request(url, data, headers), timeout=timeout) as resp:
        ctype = (resp.headers.get("Content-Type") or "").lower()
        if expect_binary and not html and ctype.startswith("text/html"):
            raise UnexpectedContentError(f"{url} answered with an HTML page, not a data file")
        with open(tmp, "wb") as out:
            while chunk := resp.read(1 << 20):
                out.write(chunk)
                digest.update(chunk)
                size += len(chunk)
    return digest.hexdigest(), size


def _save(source_id: str, url: str, rel_path: str, attempt: Callable[[Path], tuple[str, int]], force: bool) -> Path:
    """The cache check, the --offline rule, the retries, the atomic replace and the manifest entry."""
    dest = RAW / source_id / rel_path
    if dest.exists() and not force:
        return dest
    if OFFLINE:
        raise OfflineError(f"--offline: {source_id}/{rel_path} is not cached ({url})")
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(dest.name + ".part")
    print(f"    ↓ {url}")
    for n in range(1, RETRIES + 1):
        try:
            sha, size = attempt(tmp)
            break
        except BaseException as exc:
            tmp.unlink(missing_ok=True)
            if isinstance(exc, urllib.error.HTTPError):
                exc.close()  # the error keeps the server's answer open: release it before the next attempt
            if n == RETRIES or not _retryable(exc):
                raise
            wait = BACKOFF * 2 ** (n - 1)
            print(f"      attempt {n} failed ({exc}); retrying in {wait:g}s")
            time.sleep(wait)
    os.replace(tmp, dest)
    manifest = read_manifest(source_id)
    manifest[rel_path] = {"url": url, "sha256": sha, "bytes": size,
                          "retrieved": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    path = manifest_path(source_id)
    part = path.with_name(path.name + ".part")
    part.write_text(json.dumps(manifest, indent=2, sort_keys=True), encoding="utf-8")
    os.replace(part, path)
    print(f"      {size / 1e6:.1f} MB")
    return dest


def download(source_id: str, url: str, rel_path: str, *, force: bool = False, timeout: int = 120,
             headers: dict | None = None, html: bool = False, expect_binary: bool = False,
             validate: Callable[[Path], None] | None = None) -> Path:
    """Download `url` to data/raw/<source_id>/<rel_path> unless it is already cached.

    A page is expected when `html` is true; with `expect_binary` an HTML answer is an error (some servers answer a
    missing file with a 200 page). `validate` is called on the finished body before it replaces the cache.
    """
    def attempt(tmp: Path) -> tuple[str, int]:
        sha, size = _once(url, tmp, None, headers, timeout, html, expect_binary)
        if validate is not None:
            validate(tmp)
        return sha, size

    return _save(source_id, url, rel_path, attempt, force)


def post(source_id: str, url: str, form: dict, rel_path: str, *, force: bool = False, timeout: int = 120,
         headers: dict | None = None, validate: Callable[[Path], None] | None = None) -> Path:
    """POST `form` (url-encoded) and cache the body at data/raw/<source_id>/<rel_path>, otherwise like download()."""
    data = urllib.parse.urlencode(form).encode()

    def attempt(tmp: Path) -> tuple[str, int]:
        sha, size = _once(url, tmp, data, headers, timeout, False, True)
        if validate is not None:
            validate(tmp)
        return sha, size

    return _save(source_id, url, rel_path, attempt, force)


def manifest_path(source_id: str) -> Path:
    return RAW / source_id / "manifest.json"


def read_manifest(source_id: str) -> dict:
    path = manifest_path(source_id)
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def discard(source_id: str, rel_path: str) -> None:
    """Delete a bad cached download and its manifest entry, so that the next fetch asks again."""
    (RAW / source_id / rel_path).unlink(missing_ok=True)
    manifest = read_manifest(source_id)
    if manifest.pop(rel_path, None) is not None:
        manifest_path(source_id).write_text(json.dumps(manifest, indent=2, sort_keys=True), encoding="utf-8")
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `uv run python -m unittest tests.test_fetch -v`
Expected: `Ran 7 tests … OK`.

- [ ] **Step 7: Commit**

```bash
git add pipeline/__init__.py pipeline/config.py pipeline/core/__init__.py pipeline/core/fetch.py tests/__init__.py tests/test_fetch.py
git commit -m "Add config and cached downloads with a manifest"
```

- [ ] **Step 8: Create srtext.py**

Adapted from serbiaciv (MIT). The two transliteration tables were copied from that repository when this plan was written and are reproduced below, never retyped, so that the task does not depend on the state of another checkout.
Create `pipeline/core/srtext.py`:

```python
"""Serbian script helpers: Latin ↔ Cyrillic transliteration and a search key.

Serbian is written in both scripts with one letter for each sound, so the conversion is mechanical. Everything in
this project is authored in Serbian Latin; Cyrillic is generated from it. site/js/script.js mirrors the two tables,
the protected names and the search key; the Python and the JavaScript tests hold the same cases.

Adapted from serbiaciv (MIT).
"""

from __future__ import annotations

import re

# Latin → Cyrillic. Digraphs first, so "lj", "nj" and "dž" never split into two letters.
_L2C_DIGRAPHS = (("DŽ", "Џ"), ("Dž", "Џ"), ("dž", "џ"), ("LJ", "Љ"), ("Lj", "Љ"), ("lj", "љ"), ("NJ", "Њ"), ("Nj", "Њ"), ("nj", "њ"))
_L2C = str.maketrans({
    "a": "а", "b": "б", "c": "ц", "č": "ч", "ć": "ћ", "d": "д", "đ": "ђ", "e": "е", "f": "ф", "g": "г", "h": "х",
    "i": "и", "j": "ј", "k": "к", "l": "л", "m": "м", "n": "н", "o": "о", "p": "п", "r": "р", "s": "с", "š": "ш",
    "t": "т", "u": "у", "v": "в", "z": "з", "ž": "ж",
    "A": "А", "B": "Б", "C": "Ц", "Č": "Ч", "Ć": "Ћ", "D": "Д", "Đ": "Ђ", "E": "Е", "F": "Ф", "G": "Г", "H": "Х",
    "I": "И", "J": "Ј", "K": "К", "L": "Л", "M": "М", "N": "Н", "O": "О", "P": "П", "R": "Р", "S": "С", "Š": "Ш",
    "T": "Т", "U": "У", "V": "В", "Z": "З", "Ž": "Ж",
})

# Cyrillic → Latin, one letter at a time. The three Cyrillic digraph letters are handled per word (see to_latin).
_C2L = str.maketrans({
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ђ": "đ", "е": "e", "ж": "ž", "з": "z", "и": "i", "ј": "j",
    "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "ћ": "ć", "у": "u",
    "ф": "f", "х": "h", "ц": "c", "ч": "č", "ш": "š",
    "А": "A", "Б": "B", "В": "V", "Г": "G", "Д": "D", "Ђ": "Đ", "Е": "E", "Ж": "Ž", "З": "Z", "И": "I", "Ј": "J",
    "К": "K", "Л": "L", "М": "M", "Н": "N", "О": "O", "П": "P", "Р": "R", "С": "S", "Т": "T", "Ћ": "Ć", "У": "U",
    "Ф": "F", "Х": "H", "Ц": "C", "Ч": "Č", "Ш": "Š",
})
# lower-case letter → Latin digraph; upper-case letter → (mixed-case, all-caps) digraph
_C2L_DIGRAPHS: dict[str, object] = {"љ": "lj", "њ": "nj", "џ": "dž", "Љ": ("Lj", "LJ"), "Њ": ("Nj", "NJ"), "Џ": ("Dž", "DŽ")}
_WORD = re.compile(r"[^\W\d_]+", re.UNICODE)  # a run of letters, any script

# Names written in Latin in both scripts: foreign publishers, products, licenses and acronyms. Matched as whole words.
PROTECTED = (
    "AI", "CC BY 4.0", "Eurostat", "GitHub Pages", "GitHub", "GLM", "ILO", "ISCO-08", "ISCO", "MIT", "Viber",
    "WhatsApp", "Z.AI", "d3",
)
# Identifiers are Latin by nature and stay as written in both scripts. A file or domain name comes first, so
# "serbiaciv-source.zip" is never cut into the project's name and a transliterated "source".
_IDENTIFIER = (
    r"(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]{2,}(?:\.[A-Za-z0-9_-]+)*\.[A-Za-z]{2,}"  # a file or domain name: airports.csv, naciscdn.org
    r"|[A-Za-z]*[QWXYqwxy][A-Za-z]*"  # a word with a letter Serbian has no Cyrillic for (q, w, x, y): a unit or a foreign name — MW, GWh
    r"|[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+"  # a code with underscores: nama_10r_3gdp
    r"|[A-Za-z]+[0-9][A-Za-z0-9]*|[0-9]+[A-Za-z][A-Za-z0-9]*"  # letters and digits in one word: RS110, age65, 10m
)
_PROTECT_RE = re.compile(
    r"(?<![A-Za-z0-9_])(" + _IDENTIFIER + "|"
    + "|".join(re.escape(t) for t in sorted(PROTECTED, key=len, reverse=True)) + r")(?![A-Za-z0-9_])"
)


def to_cyrillic(text: str) -> str:
    """Serbian Latin → Cyrillic. Protected names and identifiers stay Latin. Other scripts pass through untouched."""
    if not text:
        return text
    out = []
    for k, part in enumerate(_PROTECT_RE.split(str(text))):
        if k % 2:
            out.append(part)
            continue
        for latin, cyrillic in _L2C_DIGRAPHS:
            part = part.replace(latin, cyrillic)
        out.append(part.translate(_L2C))
    return "".join(out)


def to_latin(text: str) -> str:
    """Serbian Cyrillic → Latin. A word set entirely in capitals gets capital digraphs (ЉУБАВ → LJUBAV)."""
    if not text:
        return text
    text = str(text)
    out, pos = [], 0
    for m in _WORD.finditer(text):
        out.append(text[pos:m.start()])
        word = m.group(0)
        if any(ch in _C2L_DIGRAPHS or ord(ch) in _C2L for ch in word):
            caps = word.isupper() and len(word) > 1
            out.append("".join(
                (_C2L_DIGRAPHS[ch][caps] if isinstance(_C2L_DIGRAPHS[ch], tuple) else _C2L_DIGRAPHS[ch])
                if ch in _C2L_DIGRAPHS else ch.translate(_C2L) for ch in word))
        else:
            out.append(word)
        pos = m.end()
    out.append(text[pos:])
    return "".join(out)


_SEARCH_DIGRAPHS = (("DŽ", "DZ"), ("Dž", "Dz"), ("dž", "dz"), ("Đ", "Dj"), ("đ", "dj"))
_SEARCH_LETTERS = str.maketrans({"č": "c", "ć": "c", "š": "s", "ž": "z", "Č": "C", "Ć": "C", "Š": "S", "Ž": "Z"})


def search_key(text) -> str:
    """One key for a query in either script, typed with or without diacritics: lowercase ASCII letters and digits."""
    if text is None:
        return ""
    key = to_latin(str(text))
    for latin, plain in _SEARCH_DIGRAPHS:
        key = key.replace(latin, plain)
    key = key.translate(_SEARCH_LETTERS).lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", key).split())


def sentence_case(latin: str) -> str:
    """"RUKOVODIOCI (DIREKTORI), FUNKCIONERI" → "Rukovodioci (direktori), funkcioneri": a title printed in capitals
    gets ordinary case. A title that is not all capitals is returned as it is."""
    letters = [ch for ch in latin if ch.isalpha()]
    return latin.capitalize() if letters and all(ch.isupper() for ch in letters) else latin
```

```bash
grep -n "def \|^PROTECTED" pipeline/core/srtext.py
```

Expected: the `grep` lists `to_cyrillic`, `to_latin`, `search_key`, `sentence_case` and `PROTECTED = (`. There is no `fold_key` and no `okrug_name`.

- [ ] **Step 9: Write the tests for transliteration and the search key**

Create `tests/test_srtext.py`:

```python
import unittest

from pipeline.core import srtext

LATIN = ("Nosioci izvršnih i zakonodavnih funkcija", "Inženjeri, stručni saradnici i tehničari",
         "Rukovaoci mašinama i postrojenjima, monteri i vozači", "Ljubav, njiva, džungla, Đorđe")


class SrtextTests(unittest.TestCase):
    def test_latin_to_cyrillic_and_back(self):
        for latin in LATIN:
            with self.subTest(latin=latin):
                self.assertEqual(srtext.to_latin(srtext.to_cyrillic(latin)), latin)

    def test_capitals_give_capital_digraphs(self):
        self.assertEqual(srtext.to_cyrillic("LJUBAV"), "ЉУБАВ")
        self.assertEqual(srtext.to_latin("ЉУБАВ"), "LJUBAV")
        self.assertEqual(srtext.to_latin("Љубав"), "Ljubav")

    def test_protected_names_stay_latin(self):
        self.assertEqual(srtext.to_cyrillic("Izvor: ILO, Eurostat i RZS"), "Извор: ILO, Eurostat и РЗС")
        self.assertEqual(srtext.to_cyrillic("GitHub Pages"), "GitHub Pages")

    def test_search_key(self):
        cases = {"Метеоролози": "meteorolozi", "Programeri": "programeri", "Đorđe": "djordje", "džungla": "dzungla",
                 "Čistaci i pomoćno osoblje": "cistaci i pomocno osoblje",
                 "Inženjeri  (elektrotehnika)": "inzenjeri elektrotehnika", "": "", None: ""}
        for text, key in cases.items():
            with self.subTest(text=text):
                self.assertEqual(srtext.search_key(text), key)

    def test_sentence_case(self):
        self.assertEqual(srtext.sentence_case("RUKOVODIOCI (DIREKTORI), FUNKCIONERI I ZAKONODAVCI"),
                         "Rukovodioci (direktori), funkcioneri i zakonodavci")


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 10: Run the tests**

Run: `uv run python -m unittest tests.test_srtext -v`
Expected: `Ran 5 tests … OK`.

- [ ] **Step 11: Commit**

```bash
git add pipeline/core/srtext.py tests/test_srtext.py
git commit -m "Bring over Serbian transliteration with a search key"
```

- [ ] **Step 12: Create rzs.py**

Adapted from serbiaciv (MIT): the same client for the office's database, with the imports of this package and the result page asked for as HTML.
Create `pipeline/core/rzs.py`:

```python
"""The client for the Statistical Office's dissemination database (data.stat.gov.rs).

The office publishes a dataset as a "result page": an HTML page that embeds the dataset's dimensions (territory,
period, occupation…) as jsTree nodes and its indicators as checkboxes. The table asked for is a POST to
Home/DisplayResult with the selected node ids in `uriQuery`, the indicator among them; the answer is a JSON list of
flat records, one per cell:

    {"IDIndikator": "240003020206IND01", "nPol": "Ukupno", "nZanimanje": "Stručnjaci i umetnici",
     "God+Mes": "202500", "IDTer": "RS", "Vrednost": "539.5", "IDStatusPodatka": "A", "IDJedinicaMere": "THS", …}

    ds = rzs.load_dataset("240003020206")   # the result page, parsed; cached under pages/
    records = rzs.export(ds, {"indicators": ds.indicators, "agg-100": ["2"], …}, "export.json")

Ids and values arrive as the office writes them: "Vrednost" a string. Every request that is not served from the
cache waits PAUSE seconds first: the office asks for at most one request a second.

Adapted from serbiaciv (MIT).
"""

from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass

from pipeline import config
from pipeline.core import fetch

SOURCE_ID = "rzs_db"  # pages and exports are cached in data/raw/rzs_db/, the rzs_db source's folder
PAUSE = 1.1  # seconds

_TREE = re.compile(r"\$\('#(agg-\d+)'\)\.jstree\(\{\s*'core':\s*\{\s*'data'\s*:\s*(\[.*?\])\s*,\s*'check_callback'", re.S)
# the <label> of a checkbox: its control id ("cbAggT-102" for a dimension's box, "…IND01" for an indicator)
_LABEL = re.compile(r'<label\b[^>]*\bfor="([^"]+)"[^>]*>(.*?)</label>', re.S)
_TAG = re.compile(r"<[^>]+>")
_INDICATOR_ID = re.compile(r"\d+IND\d+$")


@dataclass(frozen=True)
class Node:
    """A node of a dimension tree: an id to select, the text the page shows, and its parent (None for a root)."""

    id: str
    text: str
    parent: str | None


@dataclass(frozen=True)
class Dataset:
    """One dataset of the database, as its result page describes it.

    dims:        "agg-102" → every node of that dimension's tree, parents before children
    labels:      "agg-102" → the title of the dimension's box on the page ("Teritorija - NSTJ")
    indicators:  the ids of the dataset's indicators ("18030302IND01")
    """

    subarea: str
    dims: dict[str, tuple[Node, ...]]
    labels: dict[str, str]
    indicators: tuple[str, ...]

    def find(self, dim: str, text: str) -> list[str]:
        """Ids of the nodes of dimension `dim` whose text contains `text`, case-insensitive; LookupError when none."""
        wanted = text.casefold()
        hits = [n.id for n in self.dims[dim] if wanted in n.text.casefold()]
        if not hits:
            raise LookupError(f"{self.subarea} {dim} ({self.labels.get(dim, '?')}) has no node containing {text!r}")
        return hits

    def children(self, dim: str, parent: str | None) -> list[str]:
        """Ids of the nodes of dimension `dim` directly under `parent` (None: the roots), in tree order."""
        return [n.id for n in self.dims[dim] if n.parent == parent]

    def leaves(self, dim: str) -> list[str]:
        """Ids of the nodes of dimension `dim` that have no children, in tree order."""
        parents = {n.parent for n in self.dims[dim]}
        return [n.id for n in self.dims[dim] if n.id not in parents]


def parse_dataset(html: str, subarea: str) -> Dataset:
    """The dimension trees, their titles and the indicators that the result page `html` of dataset `subarea` embeds."""
    dims = {}
    for m in _TREE.finditer(html):
        dims[m.group(1)] = tuple(_parents_first([_node(n) for n in json.loads(m.group(2))]))
    labels: dict[str, str] = {}
    indicators: list[str] = []
    for m in _LABEL.finditer(html):
        control, text = m.group(1), " ".join(_TAG.sub(" ", m.group(2)).split())
        if control.startswith("cbAggT-"):
            labels[f"agg-{control[len('cbAggT-'):]}"] = text
        elif _INDICATOR_ID.fullmatch(control):
            indicators.append(control)
    return Dataset(subarea, dims, labels, tuple(indicators))


def _node(rec: dict) -> Node:
    parent = rec.get("parent")
    return Node(str(rec["id"]), str(rec.get("text") or "").strip(), None if parent in ("#", "", None) else str(parent))


def _parents_first(nodes: list[Node]) -> list[Node]:
    """`nodes` in the page's order, except that a node listed before its parent comes after it."""
    ids = {n.id for n in nodes}
    out: list[Node] = []
    placed: set[str] = set()
    waiting = list(nodes)
    while waiting:
        moved = False
        rest = []
        for n in waiting:
            if n.parent in ids and n.parent not in placed:
                rest.append(n)  # its parent is still waiting: this node goes after it
            else:
                out.append(n)
                placed.add(n.id)
                moved = True
        if not moved:
            break  # a cycle: keep the page's order for what is left
        waiting = rest
    return out + waiting


def query(selection: dict[str, list[str]]) -> str:
    """The `uriQuery` of an export: the selected ids as `key=id,id&key=id`, keys in the order given."""
    return "&".join(f"{key}={','.join(ids)}" for key, ids in selection.items())


def value(rec: dict) -> float | None:
    """The record's Vrednost as a number; None when the office has none ("…", "-", empty, missing)."""
    raw = rec.get("Vrednost")
    if isinstance(raw, (int, float)):
        return float(raw)
    try:
        return float(str(raw).replace(" ", "").replace("\N{NO-BREAK SPACE}", ""))
    except ValueError:
        return None


def unit_id(rec: dict) -> str:
    """The record's territory id without the padding the office adds ("70017 " → "70017")."""
    return str(rec.get("IDTer", "")).strip()


def _pause(rel_path: str, force: bool) -> None:
    """Wait before a request that will really go out: the office asks for at most one a second."""
    if not fetch.OFFLINE and (force or not (fetch.RAW / SOURCE_ID / rel_path).exists()):
        time.sleep(PAUSE)


def load_dataset(subarea: str, *, force: bool = False) -> Dataset:
    """Dataset `subarea` of the database. Its result page is cached at data/raw/rzs_db/pages/<subarea>.html."""
    rel_path = f"pages/{subarea}.html"
    _pause(rel_path, force)
    page = fetch.download(SOURCE_ID, config.RZS_RESULT_URL.format(subarea=subarea), rel_path, force=force, html=True)
    return parse_dataset(page.read_text(encoding="utf-8", errors="replace"), subarea)


def export(ds: Dataset, selection: dict[str, list[str]], rel_path: str, *, force: bool = False) -> list[dict]:
    """The records the office answers to `selection` in dataset `ds`, cached at data/raw/rzs_db/<rel_path>.

    A body that is not a JSON list (an error page, an empty answer) raises UnexpectedContentError
    and is discarded, so that the next run asks again.
    """
    def read_records(path):
        try:
            records = json.loads(path.read_text(encoding="utf-8"))
        except (ValueError, UnicodeError) as exc:
            raise fetch.UnexpectedContentError(f"{ds.subarea} → {rel_path}: the office's answer is not JSON ({exc})") from exc
        if not isinstance(records, list):
            raise fetch.UnexpectedContentError(
                f"{ds.subarea} → {rel_path}: the office's answer is not a list of records but {type(records).__name__}")
        return records

    _pause(rel_path, force)
    path = fetch.post(
        SOURCE_ID,
        config.RZS_EXPORT_URL,
        {
            "languageCode": "sr-Latn",
            "displayMode": "exportJSON",
            "subAreaId": ds.subarea,
            "resultDisplayType": "Title",
            "uriQuery": query(selection),
        },
        rel_path,
        headers={"X-Requested-With": "XMLHttpRequest", "Referer": config.RZS_RESULT_URL.format(subarea=ds.subarea)},
        force=force,
        validate=read_records,
    )
    try:
        return read_records(path)
    except fetch.UnexpectedContentError:
        # Only an already-cached file can reach here: new responses are validated before replacement.
        fetch.discard(SOURCE_ID, rel_path)
        raise
```

```bash
grep -n "html=True\|^from pipeline\|^PAUSE\|^SOURCE_ID" pipeline/core/rzs.py
```

Expected: `grep` shows `from pipeline import config`, `from pipeline.core import fetch`, `PAUSE = 1.1`, `SOURCE_ID = "rzs_db"` and the line with `html=True`.

- [ ] **Step 13: Write the tests for the RZS client**

Create `tests/test_rzs.py`:

```python
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline.core import rzs

FIXTURE = Path(__file__).parent / "fixtures" / "rzs_240003020206_page.html"
SUBAREA = "240003020206"


class RzsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ds = rzs.parse_dataset(FIXTURE.read_text(encoding="utf-8"), SUBAREA)

    def test_the_dimensions_of_the_page(self):
        self.assertEqual(self.ds.find("agg-100", "Stručnjaci"), ["2"])
        # the tree's root is the "Ukupno" box, whose id is a blank; the ten groups hang beside it
        self.assertEqual([node.id for node in self.ds.dims["agg-100"] if node.id.strip()],
                         ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"])
        self.assertIn("202500", [node.id for node in self.ds.dims["agg-2"]])
        self.assertEqual(self.ds.indicators, ("240003020206IND01",))

    def test_query(self):
        selection = {"indicators": ["240003020206IND01"], "agg-23": ["0"], "agg-2": ["202500", "202400"]}
        self.assertEqual(rzs.query(selection), "indicators=240003020206IND01&agg-23=0&agg-2=202500,202400")

    def test_value(self):
        self.assertEqual(rzs.value({"Vrednost": "539.5"}), 539.5)
        self.assertIsNone(rzs.value({"Vrednost": "-"}))
        self.assertIsNone(rzs.value({}))

    def test_load_dataset_reads_the_cached_page(self):
        with mock.patch.object(rzs.fetch, "download", return_value=FIXTURE) as download, \
                mock.patch.object(rzs.time, "sleep"):  # the pause before a request is not waited for
            ds = rzs.load_dataset(SUBAREA)
        self.assertEqual(ds.indicators, ("240003020206IND01",))
        self.assertEqual(download.call_args.args, (rzs.SOURCE_ID, rzs.config.RZS_RESULT_URL.format(subarea=SUBAREA),
                                                   f"pages/{SUBAREA}.html"))

    def test_export_posts_the_selection_and_reads_the_records(self):
        seen = {}

        def fake_post(source_id, url, form, rel_path, **kwargs):
            seen.update(form)
            path = self.raw / source_id / rel_path
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps([{"Vrednost": "539.5"}]), encoding="utf-8")
            return path

        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raw = Path(tmp.name)
        selection = {"indicators": list(self.ds.indicators), "agg-100": ["2"], "agg-23": ["0"], "agg-102": ["RS"],
                     "agg-2": ["202500"]}
        with mock.patch.object(rzs.fetch, "RAW", self.raw), mock.patch.object(rzs.fetch, "post", fake_post), \
                mock.patch.object(rzs.time, "sleep"):
            records = rzs.export(self.ds, selection, "export.json")
        self.assertEqual(records, [{"Vrednost": "539.5"}])
        self.assertEqual(seen["subAreaId"], SUBAREA)
        self.assertTrue(seen["uriQuery"].startswith("indicators=240003020206IND01&agg-100=2&"))


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 14: Make the fixture from the real page**

The fixture is the real result page reduced to what the parser reads: its four jsTree blocks and its labels.

```bash
uv run python - <<'EOF'
from pathlib import Path
from pipeline import config
from pipeline.core import fetch, rzs

page = fetch.download(rzs.SOURCE_ID, config.RZS_RESULT_URL.format(subarea=config.RZS_LFS_DATASET),
                      f"pages/{config.RZS_LFS_DATASET}.html", html=True)
html = page.read_text(encoding="utf-8", errors="replace")
trees = [m.group(0) for m in rzs._TREE.finditer(html)]
labels = [m.group(0) for m in rzs._LABEL.finditer(html)]
body = "\n".join(labels) + "\n<script>\n" + "\n".join(f"$(function() {{ {tree} }});" for tree in trees) + "\n</script>\n"
Path("tests/fixtures/rzs_240003020206_page.html").write_text(f"<!doctype html>\n<html><body>\n{body}</body></html>\n",
                                                             encoding="utf-8")
print(len(trees), "trees,", len(labels), "labels")
EOF
```

Expected: `4 trees, 9 labels`.

- [ ] **Step 15: Run the tests, then commit**

Run: `uv run python -m unittest tests.test_rzs -v`
Expected: `Ran 5 tests … OK`.

```bash
git add pipeline/core/rzs.py tests/test_rzs.py tests/fixtures/rzs_240003020206_page.html
git commit -m "Bring over the RZS database client"
```

- [ ] **Step 16: Write the fetch stage and the command line**

Create `pipeline/sources/fetcher.py`:

```python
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
```

Create `pipeline/__main__.py`:

```python
"""The command line: uv run python -m pipeline <stage>.

Stages: fetch, occupations, lfs, wages, score, build, check, all, serve.
`all` is fetch, occupations, lfs, wages, build and check; scoring is its own stage because it needs a key.
Every stage's module is imported when that stage runs, so this file is complete from the first task on.
"""

from __future__ import annotations

import argparse
import http.server
import sys
from functools import partial

from pipeline import config
from pipeline.core import fetch

STAGES = ("fetch", "occupations", "lfs", "wages", "score", "build", "check", "all", "serve")


def serve(port: int) -> None:
    """Serve site/ on http://127.0.0.1:<port> until interrupted."""
    handler = partial(http.server.SimpleHTTPRequestHandler, directory=config.SITE)
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"serving {config.SITE} on http://127.0.0.1:{port}/ — Ctrl+C to stop")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="pipeline", description="Build the data of serbiajobs.")
    parser.add_argument("stage", choices=STAGES)
    parser.add_argument("--force", action="store_true", help="download again, score again")
    parser.add_argument("--offline", action="store_true", help="use only cached downloads")
    parser.add_argument("--data-only", action="store_true", help="check: do not require model scores")
    parser.add_argument("--limit", type=int, default=None, help="score: only the first N unscored occupations")
    parser.add_argument("--port", type=int, default=8765, help="serve: the port (default 8765)")
    args = parser.parse_args(argv)
    if args.offline:
        fetch.OFFLINE = True

    if args.stage in ("fetch", "all"):
        from pipeline.sources import fetcher
        fetcher.run(force=args.force)
    if args.stage in ("occupations", "all"):
        from pipeline.sources import occupations
        occupations.run()
    if args.stage in ("lfs", "all"):
        from pipeline.sources import lfs
        lfs.run()
    if args.stage in ("wages", "all"):
        from pipeline.sources import wages
        wages.run()
    if args.stage == "score":
        from pipeline.sources import llm
        llm.run(limit=args.limit, force=args.force)
    if args.stage in ("build", "all"):
        from pipeline import build
        build.run()
    if args.stage in ("check", "all"):
        from pipeline import check
        return 0 if check.run(data_only=args.data_only) else 1
    if args.stage == "serve":
        serve(args.port)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

Create `tests/test_cli.py`:

```python
import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline import __main__ as cli


class CliTests(unittest.TestCase):
    def test_help_names_every_stage(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            with self.assertRaises(SystemExit) as stop:
                cli.main(["--help"])
        self.assertEqual(stop.exception.code, 0)
        for stage in cli.STAGES:
            self.assertIn(stage, out.getvalue())

    def test_an_unknown_stage_is_rejected(self):
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as stop:
            cli.main(["dance"])
        self.assertEqual(stop.exception.code, 2)

    def test_offline_refuses_to_download(self):
        self.addCleanup(setattr, cli.fetch, "OFFLINE", False)
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(cli.fetch, "RAW", Path(tmp)), \
                contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(cli.fetch.OfflineError):
                cli.main(["--offline", "fetch"])
        self.assertTrue(cli.fetch.OFFLINE)


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 17: Run every test**

Run: `uv run python -m unittest discover -s tests -b`
Expected: `Ran 20 tests … OK`.

- [ ] **Step 18: Commit**

```bash
git add pipeline/__main__.py pipeline/sources/__init__.py pipeline/sources/fetcher.py uv.lock tests/test_cli.py
git commit -m "Add the fetch stage and the command line"
```

- [ ] **Step 19: Fetch the real sources once**

Run: `uv run python -m pipeline fetch`
Expected: six `↓` lines (the ILO spreadsheet, its licence, the classification PDF, the bulletin PDF, the Eurostat table and the export of the RZS table — step 14 has already cached the RZS result page), none of them retried; `ls data/raw` lists `eurostat  ilo  rzs  rzs_db`, and `data/raw/rzs_db/export.json` holds a JSON list of 50 records (10 occupation nodes × 5 years).

- [ ] **Step 20: Report**

Run `git status --short` and `git log --oneline main..HEAD`. Report the commit list and the test count. Do not merge; the orchestrator merges `task/01-skeleton` into `main` before Tasks 2 to 5 start.

---

### Task 1b: The PDF helper

A function of three lines that two stages share, the occupations stage and the wages stage. It lives in the core, so that Task 2 and Task 3 do not depend on each other.

**Branch:** `task/01b-pdf`, from `main` after Task 1 is merged.

**Files:**
- Create: `pipeline/core/pdf.py`, `tests/test_pdf.py`

- [ ] **Step 1: Write the failing test**

Create `tests/test_pdf.py`:

```python
import subprocess
import unittest
from unittest import mock

from pipeline.core import pdf


class PdfTextTests(unittest.TestCase):
    def test_the_lines_as_pdftotext_prints_them(self):
        run = mock.Mock(return_value=mock.Mock(stdout=b"first line\n second \n"))
        with mock.patch.object(subprocess, "run", run):
            self.assertEqual(pdf.pdf_text("a.pdf"), ["first line", " second ", ""])
        run.assert_called_once_with(["pdftotext", "-layout", "a.pdf", "-"], check=True, capture_output=True)


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run the test and see it fail**

Run: `uv run python -m unittest discover -s tests -b`
Expected: one error, `ImportError: cannot import name 'pdf' from 'pipeline.core'`.

- [ ] **Step 3: Write the helper**

Create `pipeline/core/pdf.py`:

```python
"""The lines of a PDF, as `pdftotext -layout` prints them: what the classification and the wages bulletin share."""

from __future__ import annotations

import subprocess
from pathlib import Path


def pdf_text(pdf: Path) -> list[str]:
    """The lines of the PDF, in the order of the page, with the layout kept."""
    result = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], check=True, capture_output=True)
    return result.stdout.decode("utf-8", errors="replace").split("\n")
```

- [ ] **Step 4: Run every test**

Run: `uv run python -m unittest discover -s tests -b`
Expected: `Ran 21 tests … OK`.

- [ ] **Step 5: Commit and report**

```bash
git add pipeline/core/pdf.py tests/test_pdf.py
git commit -m "Read a PDF with pdftotext, in one place"
```

Run `git status --short` and `git log --oneline main..HEAD`. Report the commit list and the test count. Do not merge.

---

### Task 2: Occupations — the ILO spreadsheet and Serbian names from the classification

Work in a worktree on the branch `task/02-occupations`, created from `main` after Task 1 is merged. The raw files are already cached under `data/raw/` on `main`; a new worktree has none, so copy them: `mkdir -p data && cp -r ~/Documents/github/serbiajobs/data/raw data/` before step 8.

**Files:**
- Create: `pipeline/sources/ilo.py`, `pipeline/sources/classification.py`, `pipeline/sources/occupations.py`
- Create: `tests/test_ilo.py`, `tests/test_classification.py`, `tests/test_occupations.py`

**Interfaces:**
- Consumes: `pipeline.config` (`ISCO_MAJORS`, `ISCO_SUBMAJORS`, `ILO_FILE`, `ILO_REPOSITORY`, `ILO_COMMIT`, `ILO_PAPER`, `RAW`, `INTERIM`); `pipeline.core.pdf.pdf_text`; `pipeline.core.srtext.to_latin`, `to_cyrillic`, `sentence_case`.
- Produces: `ilo.read_ilo(path: Path) -> list[dict]`; `classification.clean(raw: str) -> str`, `classification.parse(lines: list[str]) -> dict[str, dict]`; `occupations.bilingual(cyrillic: str | None, fallback: str) -> dict`, `occupations.build(records: list[dict], parsed: dict) -> dict`, `occupations.run() -> dict` (writes `data/interim/occupations.json`).

- [ ] **Step 1: Write the failing tests for the spreadsheet reader**

Create `tests/test_ilo.py`:

```python
import tempfile
import unittest
from pathlib import Path

import openpyxl

from pipeline.sources import ilo

HEADER = ("ISCO_08", "Title", "Task_ISCO", "mean_score_2025", "SD_2025", "potential25")


def make_sheet(path: Path, rows) -> None:
    book = openpyxl.Workbook()
    sheet = book.active
    sheet.append(list(HEADER))
    for row in rows:
        sheet.append(list(row))
    book.save(path)


def row(code, title, task, mean, sd, category):
    return (code, title, task, mean, sd, category)


class IloTests(unittest.TestCase):
    def read(self, rows) -> list[dict]:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "ilo.xlsx"
            make_sheet(path, rows)
            return ilo.read_ilo(path)

    def test_one_record_per_occupation_with_its_tasks(self):
        records = self.read([
            row("1111", "Legislators", "Presiding", 0.31, 0.04, "Not Exposed"),
            row("1111", "Legislators", "Determining", 0.31, 0.04, "Not Exposed"),
            row("1112", "Senior officials", "Advising", 0.45, 0.10, "Minimal Exposure"),
        ])
        self.assertEqual([r["code"] for r in records], ["1111", "1112"])
        self.assertEqual(records[0]["tasks"], ["Presiding", "Determining"])
        self.assertEqual(records[0]["title_en"], "Legislators")
        self.assertEqual((records[1]["score"], records[1]["sd"], records[1]["category"]),
                         (0.45, 0.10, "Minimal Exposure"))

    def test_a_score_outside_the_interval_is_rejected(self):
        with self.assertRaises(ValueError):
            self.read([row("1111", "Legislators", "Presiding", 1.2, 0.04, "Not Exposed")])

    def test_task_rows_that_disagree_are_rejected(self):
        with self.assertRaises(ValueError):
            self.read([row("1111", "Legislators", "Presiding", 0.31, 0.04, "Not Exposed"),
                       row("1111", "Legislators", "Determining", 0.35, 0.04, "Not Exposed")])

    def test_a_code_that_is_not_four_digits_is_rejected(self):
        with self.assertRaises(ValueError):
            self.read([row("111", "Head", "Presiding", 0.31, 0.04, "Not Exposed")])


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_ilo -v`
Expected: `ImportError: cannot import name 'ilo' from 'pipeline.sources'`.

- [ ] **Step 3: Write the reader**

Create `pipeline/sources/ilo.py`:

```python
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
    sheet = openpyxl.load_workbook(path, read_only=True).worksheets[0]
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
    return list(out.values())
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `uv run python -m unittest tests.test_ilo -v`
Expected: `Ran 4 tests … OK`.

- [ ] **Step 5: Commit**

```bash
git add pipeline/sources/ilo.py tests/test_ilo.py
git commit -m "Read the ILO exposure scores, one record per occupation"
```

- [ ] **Step 6: Write the failing tests for the classification parser**

Create `tests/test_classification.py`:

```python
import unittest

from pipeline.sources import classification

# Three pages of the systematic list as pdftotext -layout prints them, with a wrapped name and both kinds of footer.
PAGE = [
    "Систематски списак назива занимања",
    "\x0c                                                                                            Прилог 2.5.12",
    "Класификација занимања - Систематски списак назива занимања",
    "",
    "        1 РУКОВОДИОЦИ (ДИРЕКТОРИ), ФУНКЦИОНЕРИ И ЗАКОНОДАВЦИ",
    "       11 Генерални директори, виши функционери и чланови извршних и законодавних тела",
    "      111 Носиоци извршних и законодавних функција",
    "     1111 Носиоци извршних и законодавних функција",
    "     1111 Градоначелник",
    "     1111 Државни секретар",
    "",
    " 2120 Статистичар осигуравајућег завода",
    "",
    "",
    "24                                                                  Републички завод за статистику",
    "\x0c                                                                                            Прилог 2.5.12",
    "",
    "Попис становништва, домаћинстава и станова 2011. године",
    "",
    "   2120   Статистичар у области здравства",
    "",
    " 2153 Инжењери телекомуникација",
    " 2153 Инжењер телекомуникација (за радаре/радио-везе/телефонију/телеграфе/ТВ/сигналне",
    "системе)",
    " 2153 Инспектор за телекомуникације",
    "",
    "",
    "",
    "Републички завод за статистику                                                                   27",
    "",
    "Структура класификације занимања",
    "",
    "        1 Руководиоци (директори), функционери и законодавци",
]


class ClassificationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.parsed = classification.parse(PAGE)

    def test_a_title_and_its_synonyms(self):
        self.assertEqual(self.parsed["1111"], {"title": "Носиоци извршних и законодавних функција",
                                               "synonyms": ["Градоначелник", "Државни секретар"]})

    def test_a_block_that_runs_over_a_page_break(self):
        self.assertEqual(self.parsed["2120"], {"title": "Статистичар осигуравајућег завода",
                                               "synonyms": ["Статистичар у области здравства"]})

    def test_a_name_that_wraps_is_joined(self):
        self.assertEqual(self.parsed["2153"]["synonyms"], [
            "Инжењер телекомуникација (за радаре/радио-везе/телефонију/телеграфе/ТВ/сигналне системе)",
            "Инспектор за телекомуникације"])

    def test_titles_at_one_two_and_three_digits(self):
        self.assertEqual(self.parsed["1"]["title"], "РУКОВОДИОЦИ (ДИРЕКТОРИ), ФУНКЦИОНЕРИ И ЗАКОНОДАВЦИ")
        self.assertTrue(self.parsed["11"]["title"].startswith("Генерални директори"))
        self.assertTrue(self.parsed["111"]["title"].startswith("Носиоци извршних"))

    def test_page_numbers_and_footers_are_not_codes(self):
        for noise in ("24", "27", "2"):
            self.assertNotIn(noise, self.parsed)
        self.assertNotIn("Републички завод", str(self.parsed))

    def test_nothing_after_the_list_is_read(self):
        self.assertEqual(len([c for c in self.parsed if len(c) == 1]), 1)


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 7: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_classification -v`
Expected: `ImportError: cannot import name 'classification' from 'pipeline.sources'`.

- [ ] **Step 8: Write the parser**

Create `pipeline/sources/classification.py`:

```python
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
    start = next(i for i, line in enumerate(lines) if line.strip() == START)
    end = next(i for i in range(start + 1, len(lines)) if lines[i].strip() == END)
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
```

- [ ] **Step 9: Run the tests to see them pass**

Run: `uv run python -m unittest tests.test_classification -v`
Expected: `Ran 6 tests … OK`.

- [ ] **Step 10: Commit**

```bash
git add pipeline/sources/classification.py tests/test_classification.py
git commit -m "Parse the RZS classification of occupations"
```

- [ ] **Step 11: Write the failing tests for the occupations stage**

Create `tests/test_occupations.py`:

```python
import unittest

from pipeline import config
from pipeline.sources import occupations

PARSED = {
    "1": {"title": "РУКОВОДИОЦИ (ДИРЕКТОРИ), ФУНКЦИОНЕРИ И ЗАКОНОДАВЦИ", "synonyms": []},
    "11": {"title": "Генерални директори, виши функционери и чланови извршних и законодавних тела", "synonyms": []},
    "1111": {"title": "Носиоци извршних и законодавних функција", "synonyms": ["Градоначелник", "Државни секретар"]},
}
RECORDS = [
    {"code": "1111", "title_en": "Legislators", "score": 0.31, "sd": 0.04, "category": "Not Exposed",
     "tasks": ["Presiding", "Formulating"]},
    {"code": "1112", "title_en": "Senior government officials", "score": 0.40, "sd": 0.10, "category": "Not Exposed",
     "tasks": ["Advising"]},
]


def every_code() -> dict:
    """PARSED, completed with a title for every ISCO group the project names."""
    full = dict(PARSED)
    for code in (*config.ISCO_MAJORS, *config.ISCO_SUBMAJORS):
        full.setdefault(code, {"title": f"Група {code}", "synonyms": []})
    return full


class OccupationsTests(unittest.TestCase):
    def test_an_occupation_with_a_serbian_title(self):
        first = occupations.build(RECORDS, every_code())["occupations"][0]
        self.assertEqual(first["name"], {"lat": "Nosioci izvršnih i zakonodavnih funkcija",
                                         "cyr": "Носиоци извршних и законодавних функција"})
        self.assertEqual(first["synonyms"], {"lat": ["Gradonačelnik", "Državni sekretar"],
                                             "cyr": ["Градоначелник", "Државни секретар"]})
        self.assertEqual(first["name_source"], "rzs")
        self.assertEqual(first["ilo"]["tasks"], ["Presiding", "Formulating"])

    def test_an_occupation_without_one_keeps_the_english_title(self):
        second = occupations.build(RECORDS, every_code())["occupations"][1]
        self.assertEqual(second["name"], {"lat": "Senior government officials", "cyr": "Senior government officials"})
        self.assertEqual((second["synonyms"], second["name_source"]), ({"lat": [], "cyr": []}, "isco-en"))

    def test_group_names_are_ordinary_case_in_both_scripts(self):
        names = occupations.build(RECORDS, every_code())["names"]
        self.assertEqual(names["1"], {"lat": "Rukovodioci (direktori), funkcioneri i zakonodavci",
                                     "cyr": "Руководиоци (директори), функционери и законодавци"})
        self.assertEqual(len(names), 53)

    def test_a_group_without_a_title_is_an_error(self):
        with self.assertRaises(ValueError):
            occupations.build(RECORDS, {code: entry for code, entry in every_code().items() if code != "11"})


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 12: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_occupations -v`
Expected: `ImportError: cannot import name 'occupations' from 'pipeline.sources'`.

- [ ] **Step 13: Write the stage**

Create `pipeline/sources/occupations.py`:

```python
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
```

- [ ] **Step 14: Run the tests to see them pass**

Run: `uv run python -m unittest tests.test_occupations -v`
Expected: `Ran 4 tests … OK`.

- [ ] **Step 15: Run the stage on the real sources**

```bash
uv sync
uv run python -m unittest discover -s tests -b
uv run python -m pipeline occupations
python3 -c "import json; d = json.load(open('data/interim/occupations.json')); o = d['occupations'][0]; print(o['code'], o['name'], len(d['names']))"
```

Expected: `Ran 35 tests … OK`; then `occupations: 427, 425 with a Serbian name, without: ['1113', '2240']`; then `1111 {'lat': 'Nosioci izvršnih i zakonodavnih funkcija', 'cyr': 'Носиоци извршних и законодавних функција'} 53`.

- [ ] **Step 16: Commit and report**

```bash
git add pipeline/sources/occupations.py tests/test_occupations.py
git commit -m "Name the occupations in Serbian from the classification"
git status --short
git log --oneline main..HEAD
```

Report the commit list, the test count and the line the stage printed. Do not merge.

---

### Task 3: The Labour Force Survey and the wages bulletin

Work in a worktree on the branch `task/03-lfs-wages`, created from `main` after Task 1 is merged. Copy the cache first: `mkdir -p data && cp -r ~/Documents/github/serbiajobs/data/raw data/`.

**Files:**
- Create: `pipeline/sources/lfs.py`, `pipeline/sources/wages.py`
- Create: `tests/test_lfs.py`, `tests/test_wages.py`

**Interfaces:**
- Consumes: `pipeline.config` (`ISCO_MAJORS`, `ISCO_SUBMAJORS`, `EUROSTAT_DATASET`, `EUROSTAT_PARAMS`, `RZS_LFS_DATASET`, `BULLETIN`, `BULLETIN_TABLE`, `BULLETIN_YEAR`, `RAW`, `INTERIM`); `pipeline.core.rzs.value(record)`, `rzs.SOURCE_ID`, `rzs.load_dataset(subarea)`, `rzs.Dataset`, `rzs.Node`; `pipeline.core.pdf.pdf_text(pdf)`.
- Produces: `lfs.read_eurostat(table: dict) -> dict[int, dict]`, `lfs.labels_from(dataset: rzs.Dataset) -> dict[str, str]`, `lfs.read_rzs(records: list[dict], year: int, labels: dict[str, str]) -> dict[str, int]`, `lfs.build(table: dict, records: list[dict], labels: dict[str, str]) -> dict`, `lfs.run() -> dict` (writes `data/interim/lfs.json`); `wages.rows(lines: list[str]) -> list[tuple[str, list[str]]]`, `wages.parse(lines: list[str]) -> dict`, `wages.run() -> dict` (writes `data/interim/wages.json`).

- [ ] **Step 1: Write the failing tests for the Labour Force Survey**

Create `tests/test_lfs.py`:

```python
import unittest

from pipeline import config
from pipeline.core import rzs
from pipeline.sources import lfs


def make_table(cells: dict) -> dict:
    """A JSON-stat table with the dimensions isco08 and time. cells maps (category, year) to a value or to
    (value, status)."""
    categories = sorted({category for category, _ in cells})
    years = sorted({str(year) for _, year in cells})
    value, status = {}, {}
    for (category, year), cell in cells.items():
        flat = str(categories.index(category) * len(years) + years.index(str(year)))
        if isinstance(cell, tuple):
            value[flat], status[flat] = cell
        elif cell is not None:
            value[flat] = cell
    return {
        "id": ["isco08", "time"], "size": [len(categories), len(years)],
        "dimension": {"isco08": {"category": {"index": {c: i for i, c in enumerate(categories)}}},
                      "time": {"category": {"index": {y: i for i, y in enumerate(years)}}}},
        "value": value, "status": status,
    }


CELLS = {("TOTAL", 2024): 2897.5, ("TOTAL", 2025): 2869.5, ("OC1", 2025): 114.5, ("OC11", 2025): 9.7, ("OC12", 2024): (20.5, "bu"), ("OC13", 2024): (48.0, "b"),
         ("OC12", 2025): 20.1, ("OC13", 2025): 48.6, ("OC14", 2025): 36.1, ("OC1-5", 2025): 958.6,
         ("OC0", 2025): 20.3, ("OC01", 2025): (3.4, "u"), ("OC02", 2025): (3.1, "u"), ("OC03", 2025): 13.8,
         ("OC6", 2025): 300.0, ("OC61", 2025): 295.5, ("OC62", 2025): 4.5, ("OC63", 2025): None, ("NRP", 2025): None}

RECORDS = [
    {"nZanimanje": "Strucnjaci i umetnici", "nPol": "Ukupno", "God+Mes": "202500", "IDTer": "RS ", "Vrednost": "539.5",
     "IDStatusPodatka": "A", "IDJedinicaMere": "THS"},
    {"nZanimanje": "Strucnjaci i umetnici", "nPol": "Muško", "God+Mes": "202500", "IDTer": "RS ", "Vrednost": "300.0",
     "IDStatusPodatka": "A", "IDJedinicaMere": "THS"},
    {"nZanimanje": "Strucnjaci i umetnici", "nPol": "Ukupno", "God+Mes": "202400", "IDTer": "RS ", "Vrednost": "511.8",
     "IDStatusPodatka": "A", "IDJedinicaMere": "THS"},
    {"nZanimanje": "Vojna zanimanja", "nPol": "Ukupno", "God+Mes": "202500", "IDTer": "RS ", "Vrednost": "-",
     "IDStatusPodatka": "M", "IDJedinicaMere": "THS"},
]
LABELS = {"Rukovodoci": "1", "Strucnjaci i umetnici": "2", "Vojna zanimanja": "0"}


def every_code() -> dict:
    """CELLS for a table that has every group: ten thousand in each major group, one thousand in each sub-major."""
    cells = {("TOTAL", 2024): 100.0, ("TOTAL", 2025): 100.0}
    cells.update({("OC" + code, 2025): 10.0 for code in config.ISCO_MAJORS})
    cells.update({("OC" + code, 2025): 1.0 for code in config.ISCO_SUBMAJORS})
    return cells


class LfsTests(unittest.TestCase):
    def test_thousands_become_persons(self):
        cells = lfs.read_eurostat(make_table(CELLS))[2025]
        self.assertEqual(cells["1"], {"employed": 114500, "reliability": "ok"})
        self.assertEqual(cells["11"], {"employed": 9700, "reliability": "ok"})

    def test_a_flagged_cell_is_low_and_a_missing_one_is_null(self):
        cells = lfs.read_eurostat(make_table(CELLS))[2025]
        self.assertEqual(cells["01"], {"employed": 3400, "reliability": "low"})
        self.assertEqual(cells["63"], {"employed": None, "reliability": "ok"})
        flagged = lfs.read_eurostat(make_table(CELLS))[2024]
        self.assertEqual(flagged["12"], {"employed": 20500, "reliability": "low"})  # a break in the series as well
        self.assertEqual(flagged["13"], {"employed": 48000, "reliability": "low"})  # a break on its own as well

    def test_a_table_with_more_than_one_category_of_another_dimension_is_an_error(self):
        table = make_table(CELLS)
        table["id"].insert(0, "sex")
        table["size"].insert(0, 2)
        table["dimension"]["sex"] = {"category": {"index": {"T": 0, "F": 1}}}
        with self.assertRaises(ValueError):
            lfs.read_eurostat(table)

    def test_the_total_the_aggregates_and_the_non_response_are_not_codes(self):
        cells = lfs.read_eurostat(make_table(CELLS))[2025]
        for not_a_code in ("TOTAL", "NRP", "1-5", ""):
            self.assertNotIn(not_a_code, cells)

    def test_every_year_is_read(self):
        self.assertEqual(sorted(lfs.read_eurostat(make_table(CELLS))), [2024, 2025])

    def test_the_office_figures_for_one_year(self):
        self.assertEqual(lfs.read_rzs(RECORDS, 2025, LABELS), {"2": 539500})

    def test_the_labels_come_from_the_dataset_page(self):
        nodes = (rzs.Node(" ", "Ukupno", None), rzs.Node("1", "Rukovodoci, funkcioneri i zakonodavci", None),
                 rzs.Node("4", "Administrativni sluzbenici", None))
        dataset = rzs.Dataset("240003020206", {"agg-100": nodes}, {}, ("240003020206IND01",))
        self.assertEqual(lfs.labels_from(dataset),
                         {"Rukovodoci, funkcioneri i zakonodavci": "1", "Administrativni sluzbenici": "4"})

    def test_build_takes_the_latest_year_and_the_project_s_order(self):
        data = lfs.build(make_table(every_code()), RECORDS, LABELS)
        self.assertEqual(data["year"], 2025)
        self.assertEqual([group["code"] for group in data["groups"]], list(config.ISCO_MAJORS))
        self.assertEqual((len(data["submajors"]), data["submajors"][0]),
                         (43, {"code": "11", "employed": 1000, "reliability": "ok"}))
        self.assertEqual(data["rzs"]["groups"][1], {"code": "2", "employed": 539500})
        self.assertEqual(data["eurostat"], {"dataset": "lfsa_egai2d", "geo": "RS", "sex": "T", "age": "Y_GE15"})

    def test_a_code_the_table_does_not_have_is_an_error(self):
        with self.assertRaises(ValueError):
            lfs.build(make_table(CELLS), RECORDS, LABELS)


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_lfs -v`
Expected: `ImportError: cannot import name 'lfs' from 'pipeline.sources'`.

- [ ] **Step 3: Write lfs.py**

Create `pipeline/sources/lfs.py`:

```python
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
```

- [ ] **Step 4: Run the tests to see them pass, then commit**

Run: `uv run python -m unittest tests.test_lfs -v`
Expected: `Ran 8 tests … OK`.

```bash
git add pipeline/sources/lfs.py tests/test_lfs.py
git commit -m "Read the Labour Force Survey by major and sub-major group"
```

- [ ] **Step 5: Write the failing tests for the wages bulletin**

Create `tests/test_wages.py`:

```python
import unittest

from pipeline.sources import wages

# Table 2.1.4 of the bulletin down to the first row of the block "Мушкарци", with the spaces run together.
BLOCK = """2.1.4. Просечна годишња зарада и просечан број дана годишњег одмора према групама занимања и
полу, 2022.
 Просечна годишња зарада, РСД
 Групе занимања1) по запосленом
Укупно
Свега 1366633 33145 31910 0,95 1108667 0,88 26
Руководиоци (директори), функционери и законодавци 2269852 110165 27287 2,53 1662195 2,29 25
Стручњаци и уметници 2009371 (44979) 36218 2,45 1457807 2,92 29
Инжењери, стручни сарадници и техничари 1527707 31304 36808 1,08 1301238 1,05 28
Административни службеници 1232331 32250 31345 1,09 1074873 1,14 26
Услужна и трговачка занимања 910168 16453 27030 2,14 783841 2,39 22
Пољопривредници, шумари, рибари и сродни 1052973 / 34844 8,83 (1051233) 17,62 26
Занатлије и сродни 1111831 26719 30315 1,63 963999 2,17 24
Руковаоци машинама и постројењима, монтери и возачи 1073386 19315 30445 1,30 962332 1,36 23
Једноставна занимања 879025 13943 30974 1,42 750044 2,06 25
Мушкарци
Свега 1464841 40826 31589 1,14 1142114 1,12 25
Руководиоци (директори), функционери и законодавци 2406978 129293 26195 3,17 1681938 2,74 25
""".split("\n")


class WageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = wages.parse(BLOCK)

    def test_the_nine_groups_and_the_total(self):
        self.assertEqual(self.data["total_mean"], 1366633)
        self.assertEqual(set(self.data["wages"]), set("1234567890"))
        self.assertEqual(self.data["wages"]["1"], {"mean": 2269852, "median": 1662195, "reliability": "ok"})
        self.assertEqual(self.data["wages"]["9"], {"mean": 879025, "median": 750044, "reliability": "ok"})
        self.assertIsNone(self.data["wages"]["0"])

    def test_parentheses_and_a_slash(self):
        self.assertEqual(self.data["wages"]["6"], {"mean": 1052973, "median": 1051233, "reliability": "low"})

    def test_only_the_block_for_both_sexes_is_read(self):
        self.assertEqual(self.data["wages"]["1"]["mean"], 2269852)

    def test_a_name_that_wraps_onto_its_own_line(self):
        lines = list(BLOCK)
        at = lines.index("Занатлије и сродни 1111831 26719 30315 1,63 963999 2,17 24")
        lines[at:at + 1] = ["Занатлије", "и сродни", "1111831 26719 30315 1,63 963999 2,17 24"]
        self.assertEqual(wages.parse(lines)["wages"]["7"], self.data["wages"]["7"])

    def test_the_national_mean_of_an_earlier_table_is_skipped(self):
        # the same "Свега" row opens the tables by sector, by ownership and by size; none is followed by a major group
        lines = ["Укупно", "Свега 1366633 33145 31910 0,95 1108667 0,88 26",
                 "Рударство 1500000 1 2 3 1400000 4 25", "Мушкарци"] + BLOCK
        self.assertEqual(wages.parse(lines)["wages"]["1"]["mean"], 2269852)

    def test_a_national_mean_that_no_major_group_follows_is_an_error(self):
        with self.assertRaises(ValueError):
            wages.parse(["Укупно", "Свега 1366633 33145 31910 0,95 1108667 0,88 26", "Мушкарци"])

    def test_a_missing_major_group_is_an_error(self):
        lines = [line for line in BLOCK if not line.startswith("Занатлије")]
        with self.assertRaises(ValueError):
            wages.parse(lines)

    def test_rows(self):
        self.assertEqual(wages.rows(["Свега 1366633 33145 31910 0,95 1108667 0,88 26"]),
                         [("Свега", ["1366633", "33145", "31910", "0,95", "1108667", "0,88", "26"])])


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 6: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_wages -v`
Expected: `ImportError: cannot import name 'wages' from 'pipeline.sources'`.

- [ ] **Step 7: Write wages.py**

Create `pipeline/sources/wages.py`:

```python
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
```

- [ ] **Step 8: Run the tests to see them pass, then commit**

Run: `uv run python -m unittest tests.test_wages -v`
Expected: `Ran 7 tests … OK`.

```bash
git add pipeline/sources/wages.py tests/test_wages.py
git commit -m "Read mean wages by major group from the RZS bulletin"
```

- [ ] **Step 9: Run both stages on the real sources**

```bash
uv sync
uv run python -m unittest discover -s tests -b
uv run python -m pipeline lfs
uv run python -m pipeline wages
```

Expected: `Ran 38 tests … OK`; then `lfs 2025: 2,869,500 employed in 10 groups and 43 sub-major groups; not published: ['63', '95']`; then `wages 2022, mean annual by major group: 1 2269852, 2 2009371, 3 1527707, 4 1232331, 5 910168, 6 1052973, 7 1111831, 8 1073386, 9 879025, 0 -`.

- [ ] **Step 10: Report**

Run `git status --short` and `git log --oneline main..HEAD`. Report the commit list, the test count and the two lines the stages printed. Do not merge.

---

### Task 4: The score stage — a language model scores every occupation

Work in a worktree on the branch `task/04-score`, created from `main` after Task 1 is merged. This task makes no network call: the endpoint is tested through a stand-in, and the first real calls are made in the ship plan.

**Files:**
- Create: `pipeline/sources/llm.py`, `tests/test_llm.py`, `.env.example`

**Interfaces:**
- Consumes: `pipeline.config` (`ROOT`, `INTERIM`, `USER_AGENT`); `data/interim/occupations.json` (the contract above).
- Produces: `llm.SYSTEM` (the rubric, a string), `llm.user_prompt(occupation: dict) -> str`, `llm.parse_answer(content: str) -> dict`, `llm.Endpoint(base_url: str, api_key: str, model: str)`, callable as `endpoint(messages: list[dict]) -> str`, `llm.score_one(answer, occupation: dict, *, attempts=3, sleep=time.sleep, backoff=2.0) -> dict | None`, `llm.load_env(path: Path) -> dict`, `llm.settings() -> tuple[str, str, str]`, `llm.run(*, limit=None, force=False, workers=4) -> dict` (writes `data/interim/llm_scores.json`).

- [ ] **Step 1: Write the failing tests**

Create `tests/test_llm.py`:

```python
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline.sources import llm

OCCUPATION = {"code": "1111", "title_en": "Legislators",
              "name": {"lat": "Nosioci izvršnih i zakonodavnih funkcija"},
              "ilo": {"tasks": ["Presiding", "Formulating"]}}
RATIONALE = "Gotovo čitav posao se obavlja za računarom i AI brzo napreduje u toj oblasti."
GOOD = '{"ocena": 8, "obrazlozenje": "' + RATIONALE + '"}'
CODES = ("1111", "1112", "1113")
FENCE = "`" * 3


class ParseAnswerTests(unittest.TestCase):
    def test_plain_json(self):
        self.assertEqual(llm.parse_answer(GOOD), {"score": 8, "rationale": RATIONALE})

    def test_code_fences_and_a_whole_number_written_as_a_float(self):
        fenced = FENCE + "json\n" + GOOD.replace("8,", "8.0,") + "\n" + FENCE
        self.assertEqual(llm.parse_answer(fenced), {"score": 8, "rationale": RATIONALE})

    def test_answers_that_do_not_follow_the_prompt_are_rejected(self):
        bad = ["Ne mogu da pomognem.", '{"ocena": 11, "obrazlozenje": "' + RATIONALE + '"}',
               '{"ocena": 5}', '{"ocena": 5, "obrazlozenje": "Сви задаци су физички и веома тешки за сваког радника."}',
               '{"ocena": 5, "obrazlozenje": "Prekratko."}']
        for answer in bad:
            with self.subTest(answer=answer), self.assertRaises(ValueError):
                llm.parse_answer(answer)


class ScoreOneTests(unittest.TestCase):
    def test_the_prompt_holds_the_name_the_code_and_the_tasks(self):
        seen = {}

        def answer(messages):
            seen.update(user=messages[1]["content"], system=messages[0]["content"])
            return GOOD

        llm.score_one(answer, OCCUPATION, sleep=lambda seconds: None)
        self.assertIn("Šifra ISCO-08: 1111", seen["user"])
        self.assertIn("2. Formulating", seen["user"])
        self.assertIn("Odgovori SAMO JSON", seen["system"])

    def test_a_bad_answer_is_asked_again_after_a_wait(self):
        waits = []
        answers = iter(["nope", FENCE + "json\n" + GOOD + "\n" + FENCE])
        result = llm.score_one(lambda messages: next(answers), OCCUPATION, sleep=waits.append)
        self.assertEqual((result["score"], waits), (8, [2.0]))

    def test_giving_up_after_the_last_attempt(self):
        answers = iter(["nope"] * 5)
        self.assertIsNone(llm.score_one(lambda messages: next(answers), OCCUPATION, sleep=lambda seconds: None))


class SettingsTests(unittest.TestCase):
    def test_env_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / ".env"
            path.write_text('# comment\nA=1\nB="two words"\n\n', encoding="utf-8")
            self.assertEqual(llm.load_env(path), {"A": "1", "B": "two words"})
            self.assertEqual(llm.load_env(Path(tmp) / "none"), {})

    def test_the_environment_wins_over_the_file_and_nothing_may_be_missing(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / ".env"
            path.write_text("SERBIAJOBS_API_BASE=https://example.org/v1\nSERBIAJOBS_API_KEY=k\n", encoding="utf-8")
            with mock.patch.object(llm.config, "ROOT", Path(tmp)), \
                    mock.patch.dict(llm.os.environ, {"SERBIAJOBS_MODEL": "m", "SERBIAJOBS_API_KEY": "env"}, clear=True):
                self.assertEqual(llm.settings(), ("https://example.org/v1", "env", "m"))
            with mock.patch.object(llm.config, "ROOT", Path(tmp)), mock.patch.dict(llm.os.environ, {}, clear=True):
                with self.assertRaises(SystemExit):
                    llm.settings()


class RunTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.interim = Path(tmp.name)
        occupations = [dict(OCCUPATION, code=code) for code in CODES]
        (self.interim / "occupations.json").write_text(json.dumps({"occupations": occupations}), encoding="utf-8")
        for patch in (mock.patch.object(llm.config, "INTERIM", self.interim),
                      mock.patch.object(llm, "settings", return_value=("https://example.org/v1", "k", "m"))):
            patch.start()
            self.addCleanup(patch.stop)

    def test_every_occupation_is_scored_and_saved(self):
        with mock.patch.object(llm, "Endpoint", lambda *args, **kwargs: (lambda messages: GOOD)):
            result = llm.run()
        self.assertEqual(sorted(result["scores"]), list(CODES))
        saved = json.loads((self.interim / "llm_scores.json").read_text(encoding="utf-8"))
        self.assertEqual((saved["model"], saved["base_url"], sorted(saved["scores"]),
                          saved["scores"]["1111"]["score"]), ("m", "https://example.org/v1", list(CODES), 8))

    def test_a_rerun_asks_only_for_what_is_missing(self):
        path = self.interim / "llm_scores.json"
        path.write_text(json.dumps({"model": "m", "scores": {"1111": {"score": 3, "rationale": RATIONALE}}}),
                        encoding="utf-8")
        asked = []

        def endpoint(*args, **kwargs):
            def answer(messages):
                asked.append(1)
                return GOOD
            return answer

        with mock.patch.object(llm, "Endpoint", endpoint), contextlib.redirect_stdout(io.StringIO()):
            llm.run(limit=1)
        self.assertEqual(len(asked), 1)
        self.assertEqual(sorted(json.loads(path.read_text(encoding="utf-8"))["scores"]), ["1111", "1112"])


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_llm -v`
Expected: `ImportError: cannot import name 'llm' from 'pipeline.sources'`.

- [ ] **Step 3: Write the stage**

Create `pipeline/sources/llm.py`:

```python
"""The score stage: a language model scores every occupation from 0 to 10 and explains why in Serbian.

The model sees the Serbian name, the English title, the code and the occupation's official task list, and answers
with JSON only. The settings come from a git-ignored .env (see .env.example): SERBIAJOBS_API_BASE is any
OpenAI-compatible chat endpoint, SERBIAJOBS_API_KEY its key, SERBIAJOBS_MODEL the model's name. An answer is saved
as soon as it arrives, so an interrupted run resumes where it stopped.
"""

from __future__ import annotations

import concurrent.futures
import json
import os
import re
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

from pipeline import config

SYSTEM = """Ti si analitičar koji procenjuje koliko je neko zanimanje izloženo veštačkoj inteligenciji (AI). Dobijaš naziv zanimanja i zvaničan spisak zadataka koje to zanimanje obavlja.

Oceni ukupnu izloženost zanimanja AI na skali od 0 do 10. Izloženost znači: koliko će AI preoblikovati ovaj posao? Računaj i direktne efekte (AI obavlja zadatke koje danas rade ljudi) i indirektne (AI čini radnika toliko produktivnim da ga treba manje). Značajan znak je da li je proizvod rada digitalan: ako se posao može obaviti za računarom (pisanje, programiranje, analiza, komuniciranje), izloženost je visoka, jer AI u digitalnim oblastima brzo napreduje. Posao koji traži fizičko prisustvo, ručnu veštinu ili neposredan kontakt licem u lice ima prirodnu granicu.

Ravnaj se po ovim orijentirima:
0-1: posao je gotovo isključivo fizički, u okruženju koje se ne može predvideti; AI praktično ne utiče na svakodnevni rad.
2-3: pretežno fizički ili licem u lice; AI pomaže oko sporednih poslova (raspored, papiri), a ne dira suštinu posla.
4-5: mešavina; AI značajno pomaže u delu koji se svodi na obradu informacija, ali veliki deo posla traži prisustvo čoveka.
6-7: pretežno rad sa znanjem u kom ipak treba ljudski sud, odnosi ili prisustvo; AI alatke su već korisne i radnik sa njima može biti znatno produktivniji.
8-9: gotovo ceo posao je za računarom; glavni zadaci su u oblastima u kojima AI brzo napreduje.
10: rutinska obrada informacija, bez fizičkog dela; AI danas može da obavi veći deo posla.

Pravila:
- Sudi samo sa spiska zadataka. Ne izmišljaj podatke, brojeve ni tvrdnje o Srbiji.
- Piši obrazloženje u dve do tri kratke rečenice, običnim srpskim jezikom u latinici, bez liste i bez naslova.
- Odgovori SAMO JSON objektom, bez ičega drugog: {"ocena": <ceo broj od 0 do 10>, "obrazlozenje": "<tekst>"}"""

CYRILLIC = re.compile(r"[А-ШЁа-шё]")
FENCE = "`" * 3  # the model sometimes wraps its JSON in a code fence
MINIMUM_WORDS = 8  # two short sentences


def user_prompt(occupation: dict) -> str:
    """What the model is asked about one occupation of data/interim/occupations.json."""
    tasks = "\n".join(f"{n}. {task}" for n, task in enumerate(occupation["ilo"]["tasks"], 1))
    return (f"Zanimanje: {occupation['name']['lat']}\nEngleski naziv: {occupation['title_en']}\n"
            f"Šifra ISCO-08: {occupation['code']}\nZadaci:\n{tasks}")


def parse_answer(content: str) -> dict:
    """{"score": int, "rationale": str} from the model's answer. Code fences are tolerated; an answer that is not
    what the prompt asked for is a ValueError."""
    text = content.strip()
    if text.startswith(FENCE):
        text = text.split("\n", 1)[1].rstrip() if "\n" in text else ""
        if text.endswith(FENCE):
            text = text[:-3]
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("the answer holds no JSON object")
    answer = json.loads(text[start:end + 1])
    if not isinstance(answer, dict) or set(answer) != {"ocena", "obrazlozenje"}:
        raise ValueError(f"the answer is not the object the prompt asked for: {answer!r}")
    score, rationale = answer["ocena"], answer["obrazlozenje"]
    if isinstance(score, float) and score.is_integer():
        score = int(score)
    if type(score) is not int or not 0 <= score <= 10:
        raise ValueError(f"ocena is not a whole number from 0 to 10: {score!r}")
    if not isinstance(rationale, str) or len(rationale.split()) < MINIMUM_WORDS:
        raise ValueError("obrazlozenje is missing or too short")
    if CYRILLIC.search(rationale):
        raise ValueError("obrazlozenje is not written in Latin script")
    return {"score": score, "rationale": " ".join(rationale.split())}


class Endpoint:
    """One chat completion per call, through urllib, at any OpenAI-compatible endpoint."""

    def __init__(self, base_url: str, api_key: str, model: str, *, timeout: int = 120) -> None:
        self.url = base_url.rstrip("/") + "/chat/completions"
        self.api_key, self.model, self.timeout = api_key, model, timeout

    def __call__(self, messages: list[dict]) -> str:
        body = json.dumps({"model": self.model, "temperature": 0.2, "messages": messages}).encode()
        request = urllib.request.Request(self.url, data=body, method="POST", headers={
            "Content-Type": "application/json", "Authorization": f"Bearer {self.api_key}",
            "User-Agent": config.USER_AGENT})
        with urllib.request.urlopen(request, timeout=self.timeout) as response:
            answer = json.loads(response.read().decode("utf-8"))
        return answer["choices"][0]["message"]["content"]


def score_one(answer: Callable[[list[dict]], str], occupation: dict, *, attempts: int = 3, sleep=time.sleep,
              backoff: float = 2.0) -> dict | None:
    """The score of one occupation, or None when every attempt fails. The wait before attempt n is backoff × 2ⁿ⁻¹
    seconds, which also carries the stage past a rate limit."""
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user_prompt(occupation)}]
    for n in range(1, attempts + 1):
        try:
            return parse_answer(answer(messages))
        except Exception as exc:  # a network error, a rate limit, or an answer that does not parse
            if n == attempts:
                print(f"  {occupation['code']}: no score ({exc})")
                return None
            sleep(backoff * 2 ** (n - 1))


def load_env(path: Path) -> dict:
    """The KEY=VALUE lines of a .env file; blank lines and # comments are skipped; quotes are removed."""
    if not path.exists():
        return {}
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip("\"'")
    return values


def settings() -> tuple[str, str, str]:
    """(base_url, api_key, model): the .env file first, the environment on top of it."""
    env = {**load_env(config.ROOT / ".env"), **os.environ}
    missing = [name for name in ("SERBIAJOBS_API_BASE", "SERBIAJOBS_API_KEY", "SERBIAJOBS_MODEL") if not env.get(name)]
    if missing:
        raise SystemExit(f"score: {', '.join(missing)} is not set; see .env.example")
    return env["SERBIAJOBS_API_BASE"], env["SERBIAJOBS_API_KEY"], env["SERBIAJOBS_MODEL"]


def _save(path: Path, model: str, base_url: str, scores: dict) -> None:
    payload = {"model": model, "base_url": base_url,
               "scored": datetime.now(timezone.utc).isoformat(timespec="seconds"), "scores": scores}
    part = path.with_name(path.name + ".part")
    part.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(part, path)


def run(*, limit: int | None = None, force: bool = False, workers: int = 4) -> dict:
    """Score every occupation that has no score yet, or the first `limit` of them, keeping the file up to date."""
    occupations = json.loads((config.INTERIM / "occupations.json").read_text(encoding="utf-8"))["occupations"]
    base_url, api_key, model = settings()
    path = config.INTERIM / "llm_scores.json"
    saved = {} if force or not path.exists() else json.loads(path.read_text(encoding="utf-8")).get("scores", {})
    scores: dict = dict(saved)
    todo = [occupation for occupation in occupations if occupation["code"] not in scores]
    if limit is not None:
        todo = todo[:limit]
    print(f"scoring {len(todo)} occupations with {model}; {len(scores)} already saved")
    answer = Endpoint(base_url, api_key, model)
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(score_one, answer, occupation): occupation for occupation in todo}
        for future in concurrent.futures.as_completed(futures):
            occupation = futures[future]
            result = future.result()
            if result is not None:
                scores[occupation["code"]] = result
                _save(path, model, base_url, scores)
                print(f"  {occupation['code']} {occupation['name']['lat'][:48]}: {result['score']}")
    missing = [occupation["code"] for occupation in occupations if occupation["code"] not in scores]
    print(f"scored {len(occupations) - len(missing)} of {len(occupations)}; without a score: {missing}")
    return {"model": model, "base_url": base_url, "scores": scores}
```

Create `.env.example`:

```
# The score stage: any OpenAI-compatible chat endpoint. Copy this file to .env and fill in the key.
SERBIAJOBS_API_BASE=https://api.z.ai/api/coding/paas/v4
SERBIAJOBS_API_KEY=
SERBIAJOBS_MODEL=glm-5.3-flash
```

- [ ] **Step 4: Run the tests to see them pass, then commit**

Run: `uv run python -m unittest discover -s tests -b`
Expected: `Ran 31 tests … OK`.

```bash
git add pipeline/sources/llm.py tests/test_llm.py .env.example
git commit -m "Score every occupation with a language model"
```

- [ ] **Step 5: Report**

Run `git status --short` and `git log --oneline main..HEAD`. Report the commit list and the test count. Do not merge.

---

### Task 5: The build and check stages

Work in a worktree on the branch `task/05-build-check`, created from `main` after Task 1 is merged. The stage is tested on a synthetic input that lives in `tests/`; the first real build is in the ship plan.

**Files:**
- Create: `pipeline/build.py`, `pipeline/check.py`
- Create: `tests/sample_data.py`, `tests/test_build.py`, `tests/test_check.py`

**Interfaces:**
- Consumes: `pipeline.config`; `pipeline.core.srtext.to_cyrillic`; `pipeline.core.fetch.read_manifest(source_id) -> dict`; the four interim files (the contracts above).
- Produces: `build.bilingual(latin: str) -> dict`, `build.build(occupations: dict, lfs: dict, wages: dict, scores: dict | None) -> dict`, `build.describe(occupation: dict) -> str`, `build.page_html(data: dict, occupation: dict) -> str`, `build.write_pages(data: dict) -> list[Path]`, `build.report_markdown(data: dict) -> str`, `build.run() -> dict`; `check.Failure`, `check.counts`, `names`, `scores`, `ilo_scores`, `submajor_sums`, `rzs_crosscheck`, `wages`, `labels` (each `(data: dict)` or `(data: dict, lfs: dict | None)`, raising `Failure`), `check.run(*, data_only=False) -> bool`.

- [ ] **Step 1: Write the synthetic input**

Create `tests/sample_data.py`:

```python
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
```

- [ ] **Step 2: Write the failing tests for the build stage**

Create `tests/test_build.py`:

```python
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline import build
from tests import sample_data


def built(scores=None):
    files = sample_data.interim()
    return build.build(files["occupations.json"], files["lfs.json"], files["wages.json"], scores)


class BuildTests(unittest.TestCase):
    def test_the_shape_of_site_data(self):
        data = built()
        self.assertEqual((len(data["groups"]), len(data["submajors"]), len(data["occupations"])), (10, 43, 427))
        self.assertEqual(data["meta"]["counts"], {"occupations": 427, "submajors": 43, "groups": 10})
        group = data["groups"][0]
        self.assertEqual((group["code"], group["employed"], group["wage_annual_mean"], group["wage_reliability"]),
                         ("1", 10000, 101000, "ok"))
        self.assertIsNone(data["groups"][9]["wage_annual_mean"])
        self.assertEqual(data["groups"][9]["wage_reliability"], "none")
        submajor = data["submajors"][0]
        self.assertEqual((submajor["code"], submajor["group"], submajor["employed"]), ("11", "1", 1000))
        occupation = data["occupations"][0]
        self.assertEqual((occupation["code"], occupation["submajor"], occupation["group"], occupation["llm"]),
                         ("1110", "11", "1", None))
        self.assertEqual(occupation["ilo"]["category_sr"]["lat"][:14], "Nije izloženo:")
        self.assertTrue(occupation["ilo"]["category_sr"]["cyr"].startswith("Није изложено"))

    def test_scores_are_taken_in_with_cyrillic(self):
        data = built(sample_data.scores())
        first = data["occupations"][0]
        self.assertEqual(first["llm"]["score"], 5)
        self.assertEqual(first["llm"]["rationale"]["cyr"],
                         "Половина задатака је за рачунаром, а половина тражи присуство човека.")
        self.assertEqual(data["meta"]["llm"], {"model": "m", "scored": "2026-01-01T00:00:00+00:00"})

    def test_a_static_page(self):
        data = built(sample_data.scores())
        page = build.page_html(data, data["occupations"][0])
        self.assertIn("<title>Name 1110 — AI i zanimanja u Srbiji</title>", page)
        self.assertIn('href="../index.html#/1110"', page)
        self.assertIn("Izloženost po ILO-u: 50 od 100. Ocena modela: 5 od 10.", page)
        self.assertIn('<meta property="og:title" content="Name 1110 — AI i zanimanja u Srbiji">', page)
        self.assertIn("Ocena izloženosti nije predviđanje nestanka posla.", page)
        without = built()  # no score file: every occupation is unscored
        self.assertIn("Ocena modela: nije data.", build.describe(without["occupations"][0]))

    def test_the_report_lists_what_is_missing(self):
        files = sample_data.interim()
        for occupation in files["occupations.json"]["occupations"][:9]:
            occupation["name_source"] = "isco-en"
        data = build.build(files["occupations.json"], files["lfs.json"], files["wages.json"], None)
        report = build.report_markdown(data)
        without_name = report.split("## Occupations without a Serbian name")[1].split("##")[0]
        self.assertEqual(without_name.count("\n- "), 9)
        # three counts, the nine names, the 427 missing scores and the wage that group 0 does not have
        self.assertEqual(report.count("\n- "), 3 + 9 + 427 + 1)

    def test_run_writes_the_site_and_the_report(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, payload in sample_data.interim().items():
                (root / "interim").mkdir(exist_ok=True)
                (root / "interim" / name).write_text(json.dumps(payload), encoding="utf-8")
            with mock.patch.object(build.config, "INTERIM", root / "interim"), \
                    mock.patch.object(build.config, "SITE", root / "site"), \
                    mock.patch.object(build.config, "DOCS", root / "docs"), \
                    mock.patch.object(build.fetch, "read_manifest", return_value={}), \
                    contextlib.redirect_stdout(io.StringIO()):
                data = build.run()
            self.assertEqual(len(list((root / "site" / "z").glob("*.html"))), 427)
            saved = json.loads((root / "site" / "data.json").read_text(encoding="utf-8"))
            self.assertEqual(saved["meta"]["counts"], data["meta"]["counts"])
            self.assertIsNone(saved["meta"]["lfs"]["retrieved"])
            self.assertTrue((root / "docs" / "build-report.md").exists())


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_build -v`
Expected: `ImportError: cannot import name 'build' from 'pipeline'`.

- [ ] **Step 4: Write build.py**

Create `pipeline/build.py`:

```python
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
<div><b>{wage}</b><span class="label">Prosečna godišnja zarada u grupi, RSD<br><b>RZS</b></span></div>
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
```

- [ ] **Step 5: Run the tests to see them pass, then commit**

Run: `uv run python -m unittest tests.test_build -v`
Expected: `Ran 5 tests … OK`.

```bash
git add pipeline/build.py tests/sample_data.py tests/test_build.py
git commit -m "Build site data, static pages and the build report"
```

- [ ] **Step 6: Write the failing tests for the check stage**

Create `tests/test_check.py`:

```python
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline import build, check
from tests import sample_data


def full():
    """(site data built from the synthetic input with every score, the synthetic lfs.json)."""
    files = sample_data.interim()
    data = build.build(files["occupations.json"], files["lfs.json"], files["wages.json"], sample_data.scores())
    return data, files["lfs.json"]


class CheckTests(unittest.TestCase):
    def test_everything_that_is_right_passes(self):
        data, lfs = full()
        for invariant in (check.counts, check.names, check.scores, check.ilo_scores, check.submajor_sums,
                          check.wages, check.labels):
            invariant(data)
        check.rzs_crosscheck(data, lfs)
        del data["occupations"][0]["llm"]
        for invariant in (check.counts, check.names, check.ilo_scores, check.submajor_sums, check.wages, check.labels):
            invariant(data)

    def test_counts(self):
        data, _ = full()
        del data["occupations"][0]
        with self.assertRaises(check.Failure):
            check.counts(data)
        data, _ = full()
        data["occupations"][0]["group"] = "9"
        with self.assertRaises(check.Failure):
            check.counts(data)

    def test_names_eight_are_allowed_and_nine_are_not(self):
        data, _ = full()
        for occupation in data["occupations"][:8]:
            occupation["name_source"] = "isco-en"
        check.names(data)
        data["occupations"][8]["name_source"] = "isco-en"
        with self.assertRaises(check.Failure):
            check.names(data)

    def test_scores(self):
        data, _ = full()
        for occupation in data["occupations"][:21]:
            occupation["llm"] = None
        check.scores(data)
        data["occupations"][21]["llm"] = None
        with self.assertRaises(check.Failure):
            check.scores(data)
        data, _ = full()
        data["occupations"][0]["llm"]["score"] = 11
        with self.assertRaises(check.Failure):
            check.scores(data)

    def test_ilo_scores(self):
        data, _ = full()
        data["occupations"][0]["ilo"]["score"] = 1.5
        with self.assertRaises(check.Failure):
            check.ilo_scores(data)

    def test_submajor_sums(self):
        data, _ = full()
        data["groups"][0]["employed"] += 501
        with self.assertRaises(check.Failure):
            check.submajor_sums(data)

    def test_the_cross_check_with_the_office(self):
        data, lfs = full()
        with self.assertRaises(check.Failure):
            check.rzs_crosscheck(data, None)
        lfs["rzs"]["groups"][1]["employed"] += 51
        with self.assertRaises(check.Failure):
            check.rzs_crosscheck(data, lfs)
        data, lfs = full()
        data["groups"][3]["employed"] = None  # not published on our side: a failure, not a crash
        with self.assertRaises(check.Failure):
            check.rzs_crosscheck(data, lfs)

    def test_wages(self):
        data, _ = full()
        data["groups"][2]["wage_annual_mean"] = None
        with self.assertRaises(check.Failure):
            check.wages(data)
        data, _ = full()
        data["groups"][2]["wage_annual_mean"] = -1
        with self.assertRaises(check.Failure):
            check.wages(data)

    def test_numbers_outside_labelled_fields(self):
        data, _ = full()
        data["groups"][0]["surprise"] = 1
        with self.assertRaises(check.Failure):
            check.labels(data)

    def test_run(self):
        data, lfs = full()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "site").mkdir()
            (root / "interim").mkdir()
            (root / "site" / "data.json").write_text(json.dumps(data), encoding="utf-8")
            (root / "interim" / "lfs.json").write_text(json.dumps(lfs), encoding="utf-8")
            with mock.patch.object(check.config, "SITE", root / "site"), \
                    mock.patch.object(check.config, "INTERIM", root / "interim"):
                with contextlib.redirect_stdout(io.StringIO()) as out:
                    self.assertTrue(check.run())
                self.assertEqual(out.getvalue().count("PASS"), 8)
                self.assertNotIn("FAIL", out.getvalue())
                for occupation in data["occupations"][:22]:  # one more than the limit of 21
                    occupation["llm"] = None
                (root / "site" / "data.json").write_text(json.dumps(data), encoding="utf-8")
                with contextlib.redirect_stdout(io.StringIO()) as out:
                    self.assertFalse(check.run())
                self.assertEqual(out.getvalue().count("FAIL"), 1)
                with contextlib.redirect_stdout(io.StringIO()) as out:
                    self.assertTrue(check.run(data_only=True))
                self.assertEqual(out.getvalue().count("PASS"), 7)
                del data["occupations"][0]["llm"]  # a broken shape fails its invariant, and the rest is reported
                (root / "site" / "data.json").write_text(json.dumps(data), encoding="utf-8")
                with contextlib.redirect_stdout(io.StringIO()) as out:
                    self.assertFalse(check.run())
                self.assertIn("FAIL 3 model scores: 'llm'", out.getvalue())
                self.assertEqual(out.getvalue().count("PASS"), 7)


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 7: Run the tests to see them fail**

Run: `uv run python -m unittest tests.test_check -v`
Expected: `ImportError: cannot import name 'check' from 'pipeline'`.

- [ ] **Step 8: Write check.py**

Create `pipeline/check.py`:

```python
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
```

- [ ] **Step 9: Run every test, then commit**

Run: `uv run python -m unittest discover -s tests -b`
Expected: `Ran 36 tests … OK`.

```bash
git add pipeline/check.py tests/test_check.py
git commit -m "Check the invariants of the built site data"
```

- [ ] **Step 10: Report**

Run `git status --short` and `git log --oneline main..HEAD`. Report the commit list and the test count. Do not merge.

---

## What happens after this plan

The orchestrator merges the five branches into `main`, runs `all`, the score stage and `check` on the real sources, and follows `docs/superpowers/plans/2026-12-18-serbiajobs-ship.md`.


---

## Note after the final review (2026-12-18)

The whole-branch review followed the tasks above. Its fixes are on `main` (the commit "Mark a flagged wage wherever it is shown; say where the numbers come from"). The code on `main` is the reference; this is what differs from the text of the tasks:

- `pipeline/build.py`: the static page marks a wage the bulletin printed in parentheses with "manje pouzdano". `site/data.json` has carried `wage_reliability` from the first build on; nothing showed it.
- `pipeline/sources/llm.py`: the stage says when the saved answers come from another model (they are kept; `--force` scores again) and lists at most twelve codes without a score.
- `pipeline/sources/ilo.py`: the workbook is closed after it is read.
- `pipeline/sources/classification.py`: a text without the systematic list is a `ValueError` that names it, not a bare `StopIteration`.
- `tests/`: four tests more; the whole suite is 81.
