"""The two runtimes print a published value the same way: the pipeline's static pages and the
page's own formatter (site/js/format.js) are both tested against tests/fixtures/format.json —
the missing check (2) of the final review. Wages print grouped by a dot, an ILO score is the
scale-rounded whole number; both sides must agree with the fixture, and so with each other."""

import json
import shutil
import subprocess
import unittest
from pathlib import Path

from pipeline import build
from tests import sample_data

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = json.loads((ROOT / "tests" / "fixtures" / "format.json").read_text(encoding="utf-8"))


def format_js_prints():
    """What site/js/format.js prints for the fixture's values, read through node."""
    source = str(ROOT / "site" / "js" / "format.js").replace("\\", "/")
    script = (
        f"import {{ employed, iloScore, wage }} from '{source}';\n"
        f"const fixture = {json.dumps(FIXTURE)};\n"
        "const out = {\n"
        "  wages: fixture.wages.map(([value]) => wage(value)),\n"
        "  ilo: fixture.ilo.map(([value]) => String(iloScore(value))),\n"
        "};\n"
        "console.log(JSON.stringify(out));\n"
    )
    result = subprocess.run([shutil.which("node"), "--input-type=module", "-e", script],
                            capture_output=True, text=True, check=True, timeout=60)
    return json.loads(result.stdout)


def a_page(occupation_score=None, group_wage=None):
    """One static page whose occupation and major group carry the given values."""
    data = build.build(sample_data.interim()["occupations.json"], sample_data.interim()["lfs.json"],
                       sample_data.interim()["wages.json"], sample_data.scores())
    if occupation_score is not None:
        data["occupations"][0]["ilo"]["score"] = occupation_score
    if group_wage is not None:
        group = next(g for g in data["groups"] if g["code"] != "0")  # the armed forces have no wage
        group["wage_annual_mean"] = group_wage
    return build.page_html(data, data["occupations"][0])


class FormatAgreementTests(unittest.TestCase):
    def test_a_static_page_prints_the_fixture_wages_and_ilo_scores(self):
        for value, expected in FIXTURE["wages"]:
            with self.subTest(wage=value):
                self.assertIn(f'>{expected}<span class="src">RZS</span>', a_page(group_wage=value))
        for value, expected in FIXTURE["ilo"]:
            with self.subTest(ilo=value):
                self.assertIn(f'>{expected}<span class="src">ILO</span>', a_page(occupation_score=value))

    @unittest.skipUnless(shutil.which("node"), "node reads what site/js/format.js prints")
    def test_the_page_formatter_prints_the_fixture_alike(self):
        printed = format_js_prints()
        self.assertEqual(printed["wages"], [expected for _, expected in FIXTURE["wages"]])
        self.assertEqual(printed["ilo"], [expected for _, expected in FIXTURE["ilo"]])
