import re
import unittest
from pathlib import Path

SITE = Path(__file__).resolve().parents[1] / "site"
CSS = (SITE / "fonts.css").read_text(encoding="utf-8")


class FontsTest(unittest.TestCase):
    def test_every_face_the_stylesheet_declares_is_a_file_on_the_site(self):
        sources = re.findall(r"url\(\"(fonts/[^\"]+\.woff2)\"\)", CSS)
        self.assertGreaterEqual(len(sources), 10)
        for source in sources:
            self.assertTrue((SITE / source).is_file(), source)
        self.assertNotIn("http", CSS)  # nothing is loaded from another host

    def test_both_families_and_the_italic_are_declared(self):
        for declaration in ('font-family: "PT Serif";', 'font-family: "PT Sans Narrow";'):
            self.assertIn(declaration, CSS)
        self.assertEqual(CSS.count("font-style: italic;"), 2)

    def test_the_licence_travels_with_the_files(self):
        self.assertTrue((SITE / "fonts" / "OFL-PTSerif.txt").is_file())
        self.assertTrue((SITE / "fonts" / "OFL-PTSansNarrow.txt").is_file())

    def test_the_licence_files_carry_no_byte_order_mark(self):
        for name in ("OFL-PTSerif.txt", "OFL-PTSansNarrow.txt"):
            self.assertFalse((SITE / "fonts" / name).read_bytes().startswith(b"\xef\xbb\xbf"), name)
