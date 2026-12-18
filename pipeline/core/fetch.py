"""Cached downloads with a manifest of provenance.

Every file a source downloads lands in data/raw/<source_id>/ and is recorded in that folder's manifest.json
(url, sha256, bytes, retrieval time). Downloads are retried on network errors and HTTP 5xx; a failed attempt
never leaves a partial file behind. --offline (see the CLI) means "use only what is cached".

Adapted from serbiaciv (MIT).
"""

from __future__ import annotations

import hashlib
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Callable
from pathlib import Path

from pipeline.config import RAW, USER_AGENT

OFFLINE = False  # set by the CLI's --offline flag
RETRIES = 3  # total attempts per download
BACKOFF = 2.0  # seconds before the 2nd attempt; doubles each time


class OfflineError(RuntimeError):
    """A network request was needed while running with --offline."""


class UnexpectedContentError(RuntimeError):
    """The server answered 200 but with something other than the file that was asked for."""


def _request(url: str, data: bytes | None, headers: dict | None) -> urllib.request.Request:
    return urllib.request.Request(url, data=data, headers={"User-Agent": USER_AGENT, **(headers or {})})


def _retryable(exc: BaseException) -> bool:
    """True for transient failures: HTTP 5xx, connection problems and timeouts (not 4xx)."""
    if isinstance(exc, urllib.error.HTTPError):
        return exc.code >= 500
    return isinstance(exc, (urllib.error.URLError, TimeoutError, ConnectionError))


def _once(url: str, tmp: Path, data: bytes | None, headers: dict | None, timeout: int, html: bool,
          expect_binary: bool) -> tuple[str, int]:
    """One attempt: write the body to `tmp`, return (sha256 hex, size)."""
    digest, size = hashlib.sha256(), 0
    with urllib.request.urlopen(_request(url, data, headers), timeout=timeout) as resp:
        ctype = (resp.headers.get("Content-Type") or "").lower()
        if expect_binary and not html and ctype.startswith("text/html"):
            raise UnexpectedContentError(f"{url} answered with an HTML page, not a data file")
        with open(tmp, "wb") as out:
            while chunk := resp.read(1 << 20):
                out.write(chunk)
                digest.update(chunk)
                size += len(chunk)
    return digest.hexdigest(), size


def _save(source_id: str, url: str, rel_path: str, attempt: Callable[[Path], tuple[str, int]], force: bool) -> Path:
    """The cache check, the --offline rule, the retries, the atomic replace and the manifest entry."""
    dest = RAW / source_id / rel_path
    if dest.exists() and not force:
        return dest
    if OFFLINE:
        raise OfflineError(f"--offline: {source_id}/{rel_path} is not cached ({url})")
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(dest.name + ".part")
    print(f"    ↓ {url}")
    for n in range(1, RETRIES + 1):
        try:
            sha, size = attempt(tmp)
            break
        except BaseException as exc:
            tmp.unlink(missing_ok=True)
            if isinstance(exc, urllib.error.HTTPError):
                exc.close()  # the error keeps the server's answer open: release it before the next attempt
            if n == RETRIES or not _retryable(exc):
                raise
            wait = BACKOFF * 2 ** (n - 1)
            print(f"      attempt {n} failed ({exc}); retrying in {wait:g}s")
            time.sleep(wait)
    os.replace(tmp, dest)
    manifest = read_manifest(source_id)
    manifest[rel_path] = {"url": url, "sha256": sha, "bytes": size,
                          "retrieved": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    path = manifest_path(source_id)
    part = path.with_name(path.name + ".part")
    part.write_text(json.dumps(manifest, indent=2, sort_keys=True), encoding="utf-8")
    os.replace(part, path)
    print(f"      {size / 1e6:.1f} MB")
    return dest


def download(source_id: str, url: str, rel_path: str, *, force: bool = False, timeout: int = 120,
             headers: dict | None = None, html: bool = False, expect_binary: bool = False,
             validate: Callable[[Path], None] | None = None) -> Path:
    """Download `url` to data/raw/<source_id>/<rel_path> unless it is already cached.

    A page is expected when `html` is true; with `expect_binary` an HTML answer is an error (some servers answer a
    missing file with a 200 page). `validate` is called on the finished body before it replaces the cache.
    """
    def attempt(tmp: Path) -> tuple[str, int]:
        sha, size = _once(url, tmp, None, headers, timeout, html, expect_binary)
        if validate is not None:
            validate(tmp)
        return sha, size

    return _save(source_id, url, rel_path, attempt, force)


def post(source_id: str, url: str, form: dict, rel_path: str, *, force: bool = False, timeout: int = 120,
         headers: dict | None = None, validate: Callable[[Path], None] | None = None) -> Path:
    """POST `form` (url-encoded) and cache the body at data/raw/<source_id>/<rel_path>, otherwise like download()."""
    data = urllib.parse.urlencode(form).encode()

    def attempt(tmp: Path) -> tuple[str, int]:
        sha, size = _once(url, tmp, data, headers, timeout, False, True)
        if validate is not None:
            validate(tmp)
        return sha, size

    return _save(source_id, url, rel_path, attempt, force)


def manifest_path(source_id: str) -> Path:
    return RAW / source_id / "manifest.json"


def read_manifest(source_id: str) -> dict:
    path = manifest_path(source_id)
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def discard(source_id: str, rel_path: str) -> None:
    """Delete a bad cached download and its manifest entry, so that the next fetch asks again."""
    (RAW / source_id / rel_path).unlink(missing_ok=True)
    manifest = read_manifest(source_id)
    if manifest.pop(rel_path, None) is not None:
        manifest_path(source_id).write_text(json.dumps(manifest, indent=2, sort_keys=True), encoding="utf-8")
