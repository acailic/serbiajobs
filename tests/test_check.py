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
