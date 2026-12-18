"""The lines of a PDF, as `pdftotext -layout` prints them: what the classification and the wages bulletin share."""

from __future__ import annotations

import subprocess
from pathlib import Path


def pdf_text(pdf: Path) -> list[str]:
    """The lines of the PDF, in the order of the page, with the layout kept."""
    result = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], check=True, capture_output=True)
    return result.stdout.decode("utf-8", errors="replace").split("\n")
