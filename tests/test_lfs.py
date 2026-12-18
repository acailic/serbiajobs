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
