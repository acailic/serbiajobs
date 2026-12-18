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

    def test_a_text_without_the_list_is_an_error_that_names_it(self):
        for lines in ([], ["Something else"], [classification.START]):
            with self.subTest(lines=lines), self.assertRaisesRegex(ValueError, "systematic list"):
                classification.parse(lines)

    def test_nothing_after_the_list_is_read(self):
        self.assertEqual(len([c for c in self.parsed if len(c) == 1]), 1)


if __name__ == "__main__":
    unittest.main()
