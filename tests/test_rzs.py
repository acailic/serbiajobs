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
