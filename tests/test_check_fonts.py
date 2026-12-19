"""The font coverage check script: a file it cannot inspect is reported, never raised.

The script reads fonts with fontTools, which lives in the project's `fonts` dependency group and is
not part of a plain checkout: without it this module is skipped, so the test command of the README
passes everywhere. With the group (`uv run --group fonts …`) the test runs."""

import contextlib
import io
import struct
import tempfile
import unittest
from pathlib import Path

try:
    from scripts import check_fonts
except ModuleNotFoundError as error:
    if error.name != "fontTools":
        raise
    check_fonts = None  # the `fonts` group is not installed in this environment

SITE = Path(__file__).resolve().parents[1] / "site"


def sfnt_whose_table_lies_past_the_end() -> bytes:
    """A raw sfnt: the header and the one table record parse, the table's bytes do not exist."""
    header = struct.pack(">IHHHH", 0x00010000, 1, 16, 0, 0)
    record = struct.pack(">4sIII", b"maxp", 0, 1_000_000, 32)
    return header + record


@unittest.skipUnless(check_fonts, "needs the fonts group: uv run --group fonts python -m unittest tests.test_check_fonts")
class CheckFontsTest(unittest.TestCase):
    def test_a_font_that_opens_but_cannot_be_inspected_is_reported_and_the_run_carries_on(self):
        """The message of the script claims the file is unreadable, yet the try used to wrap only
        TTFont(): a file that opens and breaks on its tables crashed the whole run (F7). The whole
        inspection sits in the try now, so such a file reports and the run goes on."""
        with tempfile.TemporaryDirectory() as folder:
            broken = Path(folder) / "broken.ttf"
            broken.write_bytes(sfnt_whose_table_lies_past_the_end())
            out, err = io.StringIO(), io.StringIO()
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
                ok = check_fonts.check_file(broken, {"latin": set()})
            self.assertFalse(ok)
            self.assertIn("UNREADABLE", err.getvalue())
