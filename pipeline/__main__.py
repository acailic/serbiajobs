"""The command line: uv run python -m pipeline <stage>.

Stages: fetch, occupations, lfs, wages, score, build, check, all, serve.
`all` is fetch, occupations, lfs, wages, build and check; scoring is its own stage because it needs a key.
Every stage's module is imported when that stage runs, so this file is complete from the first task on.
"""

from __future__ import annotations

import argparse
import http.server
import sys
from functools import partial

from pipeline import config
from pipeline.core import fetch

STAGES = ("fetch", "occupations", "lfs", "wages", "score", "build", "check", "all", "serve")


def serve(port: int) -> None:
    """Serve site/ on http://127.0.0.1:<port> until interrupted."""
    handler = partial(http.server.SimpleHTTPRequestHandler, directory=config.SITE)
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"serving {config.SITE} on http://127.0.0.1:{port}/ — Ctrl+C to stop")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="pipeline", description="Build the data of serbiajobs.")
    parser.add_argument("stage", choices=STAGES)
    parser.add_argument("--force", action="store_true", help="download again, score again")
    parser.add_argument("--offline", action="store_true", help="use only cached downloads")
    parser.add_argument("--data-only", action="store_true", help="check: do not require model scores")
    parser.add_argument("--limit", type=int, default=None, help="score: only the first N unscored occupations")
    parser.add_argument("--port", type=int, default=8765, help="serve: the port (default 8765)")
    args = parser.parse_args(argv)
    if args.offline:
        fetch.OFFLINE = True

    if args.stage in ("fetch", "all"):
        from pipeline.sources import fetcher
        fetcher.run(force=args.force)
    if args.stage in ("occupations", "all"):
        from pipeline.sources import occupations
        occupations.run()
    if args.stage in ("lfs", "all"):
        from pipeline.sources import lfs
        lfs.run()
    if args.stage in ("wages", "all"):
        from pipeline.sources import wages
        wages.run()
    if args.stage == "score":
        from pipeline.sources import llm
        llm.run(limit=args.limit, force=args.force)
    if args.stage in ("build", "all"):
        from pipeline import build
        build.run()
    if args.stage in ("check", "all"):
        from pipeline import check
        return 0 if check.run(data_only=args.data_only) else 1
    if args.stage == "serve":
        serve(args.port)
    return 0


if __name__ == "__main__":
    sys.exit(main())
