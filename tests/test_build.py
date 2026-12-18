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

    def test_a_wage_printed_in_parentheses_is_marked_on_the_page(self):
        files = sample_data.interim()
        files["wages.json"]["wages"]["6"]["reliability"] = "low"
        data = build.build(files["occupations.json"], files["lfs.json"], files["wages.json"], None)
        in_sixth = next(o for o in data["occupations"] if o["group"] == "6")
        self.assertIn("<b>RZS</b><br>manje pouzdano</span>", build.page_html(data, in_sixth))
        in_seventh = next(o for o in data["occupations"] if o["group"] == "7")
        self.assertNotIn("manje pouzdano", build.page_html(data, in_seventh))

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
