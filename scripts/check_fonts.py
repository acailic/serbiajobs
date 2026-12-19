"""Report the glyph coverage of font files against the codepoints the site needs.

Usage:
    python -I scripts/check_fonts.py [--sets=latin,cyrillic,punct] FILE [FILE ...]

Every file is opened with fontTools and, for each family (the file's name
table), the script prints the number of glyphs, the layout tables whose
feature list includes the tag ``tnum``, and the required codepoints the file
is missing.  It exits nonzero when any codepoint of the selected sets is
missing.  Run it on the downloaded sources before subsetting and on the
subsets before shipping them.

The codepoints are the letters of Serbian Latin and Serbian Cyrillic, the
digits, the quotation marks and dashes of the ILO citation and the licence
notice, and the arrows of the legend.
"""

import argparse
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

RANGES = {
    "latin": [
        (0x0030, 0x0039),  # digits 0-9
        (0x0041, 0x005A),  # A-Z
        (0x0061, 0x007A),  # a-z
        0x00B7,  # middle dot
        0x00A9,  # copyright sign
        0x00AB,  # left-pointing double angle quotation mark
        0x00BB,  # right-pointing double angle quotation mark
        0x00F3,  # o with acute
        0x0106, 0x0107,  # C with acute
        0x010C, 0x010D,  # C with caron
        0x0110, 0x0111,  # D with stroke
        0x0141, 0x0142,  # L with stroke
        0x0144,  # n with acute
        0x015B,  # s with acute
        0x0160, 0x0161,  # S with caron
        0x017C,  # z with dot above
        0x017D, 0x017E,  # Z with caron
    ],
    "cyrillic": [
        (0x0410, 0x044F),  # the Russian alphabet block used by Serbian
        0x0402, 0x0452,  # Dje
        0x0408, 0x0458,  # Je
        0x0409, 0x0459,  # Lje
        0x040A, 0x045A,  # Nje
        0x040B, 0x045B,  # Tshe
        0x040F, 0x045F,  # Dzhe
        0x2116,  # numero sign
    ],
    "punct": [
        0x2013,  # en dash
        0x2014,  # em dash
        0x2018, 0x2019,  # single quotation marks
        0x201C, 0x201D, 0x201E,  # double quotation marks
        0x2026,  # horizontal ellipsis
        0x2190,  # leftwards arrow
        0x2192,  # rightwards arrow
    ],
}


def required_codepoints(set_names):
    codepoints = set()
    for name in set_names:
        for item in RANGES[name]:
            if isinstance(item, tuple):
                codepoints.update(range(item[0], item[1] + 1))
            else:
                codepoints.add(item)
    return codepoints


def family_name(font):
    for identifier in (16, 1):  # typographic family, then legacy family
        record = font["name"].getDebugName(identifier)
        if record:
            return record
    return "?"


def tnum_tables(font):
    tables = []
    for tag in ("GSUB", "GPOS"):
        if tag not in font:
            continue
        records = getattr(font[tag].table, "FeatureList", None)
        if records is None:
            continue
        if any(record.FeatureTag == "tnum" for record in records.FeatureRecord):
            tables.append(tag)
    return tables


def hex_codepoint(codepoint):
    return f"U+{codepoint:04X}"


def missing_as_ranges(missing):
    """Render missing codepoints collapsed into ranges, e.g. U+0410-044F."""
    ordered = sorted(missing)
    parts = []
    start = previous = None
    for codepoint in ordered:
        if start is None:
            start = previous = codepoint
        elif codepoint == previous + 1:
            previous = codepoint
        else:
            parts.append((start, previous))
            start = previous = codepoint
    if start is not None:
        parts.append((start, previous))
    return ", ".join(
        hex_codepoint(a) if a == b else f"{hex_codepoint(a)}-{hex_codepoint(b)}"
        for a, b in parts
    )


def check_file(path, wanted_per_set):
    # The whole inspection sits in the try (F7): a file that opens but breaks on its tables is as
    # unreadable as one TTFont refuses, and the run reports it and carries on.
    font = None
    try:
        font = TTFont(str(path))
        cmap = font.getBestCmap()
        glyph_count = font["maxp"].numGlyphs
        tnum = tnum_tables(font)
        name = family_name(font)
        covered = set(cmap)

        print(f"{path}")
        print(f"  family: {name}")
        print(f"  glyphs: {glyph_count}")
        print(f"  tnum in: {', '.join(tnum) if tnum else 'none'}")

        failed = False
        for set_name, wanted in wanted_per_set.items():
            missing = wanted - covered
            if missing:
                failed = True
                print(f"  missing {set_name}: {missing_as_ranges(missing)}")
            else:
                print(f"  missing {set_name}: none")
        return not failed
    except Exception as error:  # noqa: BLE001 - report any unreadable file
        print(f"{path}\n  UNREADABLE: {error}", file=sys.stderr)
        return False
    finally:
        if font is not None:
            font.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--sets",
        default="latin,cyrillic,punct",
        help="comma-separated sets whose absence fails the run (default: all)",
    )
    parser.add_argument("fonts", nargs="+", type=Path, help="font files to inspect")
    args = parser.parse_args()

    set_names = [name.strip() for name in args.sets.split(",") if name.strip()]
    unknown = [name for name in set_names if name not in RANGES]
    if unknown:
        parser.error(f"unknown sets: {', '.join(unknown)} (known: {', '.join(RANGES)})")

    wanted_per_set = {name: required_codepoints([name]) for name in set_names}
    ok = True
    for path in args.fonts:
        ok = check_file(path, wanted_per_set) and ok

    if ok:
        print("OK: every codepoint of the selected sets is covered.")
        return 0
    print("FAILED: some required codepoints are missing.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
