import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline import __main__ as cli


class CliTests(unittest.TestCase):
    def test_help_names_every_stage(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            with self.assertRaises(SystemExit) as stop:
                cli.main(["--help"])
        self.assertEqual(stop.exception.code, 0)
        for stage in cli.STAGES:
            self.assertIn(stage, out.getvalue())

    def test_an_unknown_stage_is_rejected(self):
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as stop:
            cli.main(["dance"])
        self.assertEqual(stop.exception.code, 2)

    def test_offline_refuses_to_download(self):
        self.addCleanup(setattr, cli.fetch, "OFFLINE", False)
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(cli.fetch, "RAW", Path(tmp)), \
                contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(cli.fetch.OfflineError):
                cli.main(["--offline", "fetch"])
        self.assertTrue(cli.fetch.OFFLINE)


if __name__ == "__main__":
    unittest.main()
