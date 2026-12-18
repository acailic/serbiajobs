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
