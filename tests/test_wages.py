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
