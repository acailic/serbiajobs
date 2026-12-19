import contextlib
import io
import json
import re
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline import build
from tests import sample_data


def built(scores=None):
    files = sample_data.interim()
    return build.build(files["occupations.json"], files["lfs.json"], files["wages.json"], scores)


def strings_values(*keys):
    """The values `keys` carry in site/js/strings.js: the sentences the map and the pages share."""
    text = (Path(build.config.SITE) / "js" / "strings.js").read_text(encoding="utf-8")
    pattern = "|".join(re.escape(key) for key in keys)
    found = {}
    for key, value in re.findall(rf"\b({pattern}):\s*\"([^\"]*)\"", text):
        if key in found:
            raise AssertionError(f"site/js/strings.js defines {key} more than once")
        found[key] = value
    missing = sorted(set(keys) - set(found))
    if missing:
        raise AssertionError(f"site/js/strings.js does not define: {missing}")
    return found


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

    def test_the_page_and_the_map_share_their_sentences(self):
        """The static page speaks the map's words: the same keys of strings.js, verbatim."""
        spoken = strings_values(*build.UI, *build.NOTES)
        self.assertEqual({key: spoken[key] for key in build.UI}, build.UI)
        self.assertEqual({key: spoken[key] for key in build.NOTES}, build.NOTES)

    def test_a_static_page(self):
        data = built(sample_data.scores())
        page = build.page_html(data, data["occupations"][0])
        self.assertIn("<title>Name 1110 — AI i zanimanja u Srbiji</title>", page)
        self.assertIn('<meta property="og:title" content="Name 1110 — AI i zanimanja u Srbiji">', page)
        self.assertLess(page.index('<link rel="stylesheet" href="../fonts.css">'),
                        page.index('<link rel="stylesheet" href="../style.css">'))
        self.assertIn("<h1>Name 1110</h1>", page)
        self.assertIn('href="../index.html#/1110"', page)
        # Both scores carry their source as a plain mark: a page without scripts has no button.
        self.assertIn('<span class="fig">50<span class="src">ILO</span></span> od 100', page)
        self.assertIn('<span class="fig">5<span class="src">model</span></span> od 10', page)
        self.assertNotIn("<button", page)
        self.assertNotIn("<style", page)
        self.assertIn("Ocena izloženosti nije predviđanje nestanka posla.", page)
        self.assertIn("Izloženost po ILO-u: 50 od 100. Ocena modela: 5 od 10.", page)
        # The three notes about the sources: the same sentences the map fills.
        self.assertIn('<span class="src">RZS</span> ' + build.NOTES["noteRzs"].format(
            rzs="Republički zavod za statistiku", lfs="2025", wages="2022"), page)
        self.assertIn('<span class="src">ILO</span> ' + build.NOTES["noteIlo"].format(
            ilo="Međunarodna organizacija rada"), page)
        self.assertIn('<span class="src">model</span> ' + build.NOTES["noteModel"].format(
            model="<code>m</code>"), page)
        without = built()  # no score file: every occupation is unscored
        self.assertIn("Ocena modela: nije data.", build.describe(without["occupations"][0]))
        page = build.page_html(without, without["occupations"][0])
        self.assertIn("Model nije dao ocenu za ovo zanimanje.", page)

    def test_a_page_without_a_serbian_name_says_so(self):
        data = built(sample_data.scores())
        data["occupations"][0]["name_source"] = "isco-en"
        self.assertIn("RZS nema srpski naziv za ovo zanimanje; prikazan je naziv na engleskom.",
                      build.page_html(data, data["occupations"][0]))

    def test_the_page_escapes_everything_that_comes_from_the_data(self):
        """Codes and scores are text from the data: hostile values enter markup only escaped."""
        data = built(sample_data.scores())
        occupation = data["occupations"][0]
        occupation.update(code='1<1"0', group="<1", submajor='1"1')
        next(g for g in data["groups"] if g["code"] == "1")["code"] = "<1"
        next(s for s in data["submajors"] if s["code"] == "11")["code"] = '1"1'
        occupation["llm"] = {"score": '5"><', "rationale": {"lat": "rationale", "cyr": "образложење"}}
        page = build.page_html(data, occupation)
        self.assertIn('<span class="fig">5&quot;&gt;&lt;<span class="src">model</span></span> od 10', page)
        self.assertIn('<dt>Šifra</dt><dd>1&lt;1&quot;0</dd>', page)
        self.assertEqual(page.count('href="../index.html#/1&lt;1&quot;0"'), 2)  # the canonical and the back link
        self.assertIn('href="../index.html#/&lt;1"', page)
        self.assertIn('href="../index.html#/1&quot;1"', page)
        # no raw `<` of these values reaches the markup
        self.assertNotIn('1<1"0', page)
        self.assertNotIn('5"><', page)
        self.assertNotIn('<1', page)

    def test_a_wage_that_is_not_published_says_so_on_the_page(self):
        files = sample_data.interim()
        files["wages.json"]["wages"]["6"] = {"mean": None, "median": None, "reliability": "none"}
        data = build.build(files["occupations.json"], files["lfs.json"], files["wages.json"], None)
        in_sixth = next(o for o in data["occupations"] if o["group"] == "6")
        page = build.page_html(data, in_sixth)
        self.assertIn("nije objavljeno", page)
        self.assertNotIn("dinara godišnje", page)

    def test_a_wage_printed_in_parentheses_is_marked_on_the_page(self):
        files = sample_data.interim()
        files["wages.json"]["wages"]["6"]["reliability"] = "low"
        data = build.build(files["occupations.json"], files["lfs.json"], files["wages.json"], None)
        in_sixth = next(o for o in data["occupations"] if o["group"] == "6")
        self.assertIn('dinara godišnje<i class="flag"> · manje pouzdano</i>', build.page_html(data, in_sixth))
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
