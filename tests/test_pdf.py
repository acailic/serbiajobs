import subprocess
import unittest
from unittest import mock

from pipeline.core import pdf


class PdfTextTests(unittest.TestCase):
    def test_the_lines_as_pdftotext_prints_them(self):
        run = mock.Mock(return_value=mock.Mock(stdout=b"first line\n second \n"))
        with mock.patch.object(subprocess, "run", run):
            self.assertEqual(pdf.pdf_text("a.pdf"), ["first line", " second ", ""])
        run.assert_called_once_with(["pdftotext", "-layout", "a.pdf", "-"], check=True, capture_output=True)


if __name__ == "__main__":
    unittest.main()
