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
