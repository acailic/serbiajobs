import hashlib
import io
import json
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from pipeline.core import fetch


class _Response(io.BytesIO):
    """What urllib returns: a body with headers."""

    def __init__(self, body: bytes, ctype: str):
        super().__init__(body)
        self.headers = {"Content-Type": ctype}


def _json(path: Path) -> None:
    with open(path, encoding="utf-8") as f:
        json.load(f)


class FetchTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raw = Path(tmp.name)
        for patch in (mock.patch.object(fetch, "RAW", self.raw), mock.patch.object(fetch.time, "sleep")):
            patch.start()
            self.addCleanup(patch.stop)

    def test_download_caches_the_file_and_its_provenance(self):
        url = "https://example.org/a.pdf"
        with mock.patch("urllib.request.urlopen", return_value=_Response(b"abc", "application/pdf")):
            path = fetch.download("src", url, "a.pdf", expect_binary=True)
        with mock.patch("urllib.request.urlopen") as again:
            same = fetch.download("src", url, "a.pdf", expect_binary=True)
        self.assertEqual((path.read_bytes(), same), (b"abc", path))
        again.assert_not_called()
        entry = fetch.read_manifest("src")["a.pdf"]
        self.assertEqual((entry["url"], entry["bytes"]), (url, 3))
        self.assertEqual(entry["sha256"], hashlib.sha256(b"abc").hexdigest())

    def test_an_html_page_is_not_a_data_file(self):
        page = _Response(b"<html>", "text/html; charset=utf-8")
        with mock.patch("urllib.request.urlopen", return_value=page):
            with self.assertRaises(fetch.UnexpectedContentError):
                fetch.download("src", "https://example.org/a.pdf", "a.pdf", expect_binary=True)
        self.assertFalse((self.raw / "src" / "a.pdf").exists())

    def test_an_html_page_can_be_asked_for(self):
        page = _Response(b"<html>", "text/html")
        with mock.patch("urllib.request.urlopen", return_value=page):
            path = fetch.download("rzs_db", "https://example.org/p", "pages/p.html", html=True)
        self.assertEqual(path.read_bytes(), b"<html>")

    def test_offline_uses_only_the_cache(self):
        with mock.patch("urllib.request.urlopen", return_value=_Response(b"abc", "application/pdf")):
            fetch.download("src", "https://example.org/a.pdf", "a.pdf", expect_binary=True)
        with mock.patch.object(fetch, "OFFLINE", True), mock.patch("urllib.request.urlopen") as net:
            fetch.download("src", "https://example.org/a.pdf", "a.pdf", expect_binary=True)
            with self.assertRaises(fetch.OfflineError):
                fetch.download("src", "https://example.org/b.pdf", "b.pdf", expect_binary=True)
        net.assert_not_called()

    def test_a_server_error_is_retried(self):
        error = urllib.error.HTTPError("https://example.org/a.pdf", 500, "boom", {}, None)
        answers = [error, _Response(b"abc", "application/pdf")]
        with mock.patch("urllib.request.urlopen", side_effect=answers):
            path = fetch.download("src", "https://example.org/a.pdf", "a.pdf", expect_binary=True)
        self.assertEqual(path.read_bytes(), b"abc")

    def test_post_sends_the_form_and_caches_the_body(self):
        seen = {}

        def urlopen(request, timeout=None):
            seen["data"] = request.data
            return _Response(b"[{}]", "application/json")

        with mock.patch("urllib.request.urlopen", urlopen):
            path = fetch.post("src", "https://example.org/q", {"a": "1", "b": "x,y"}, "q.json")
        self.assertEqual(seen["data"], b"a=1&b=x%2Cy")
        self.assertEqual(json.loads(path.read_text(encoding="utf-8")), [{}])

    def test_validate_rejects_a_body_that_is_not_what_was_expected(self):
        page = _Response(b"<html>", "application/json")
        with mock.patch("urllib.request.urlopen", return_value=page):
            with self.assertRaises(ValueError):
                fetch.download("src", "https://example.org/t.json", "t.json", validate=_json)
        self.assertFalse((self.raw / "src" / "t.json").exists())


if __name__ == "__main__":
    unittest.main()
