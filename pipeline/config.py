"""Everything the pipeline takes as given: where the sources live, what is taken from them, and the limits of `check`."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RAW = DATA / "raw"  # untouched downloads, one folder per source (git-ignored)
INTERIM = DATA / "interim"  # one JSON file per stage (git-ignored)
SITE = ROOT / "site"  # what the browser loads; data.json and z/ are generated and committed
DOCS = ROOT / "docs"

USER_AGENT = "serbiajobs/0.1 (open data pipeline)"
RZS_PAUSE = 1.1  # seconds: the office asks for at most one request a second

# ILO exposure scores, CC-BY-4.0, taken over unchanged
ILO_REPOSITORY = "pgmyrek/2025_GenAI_scores_ISCO08"
ILO_COMMIT = "ce5fc25c2a0db2757c5bfa797c4cfc8b408431ea"
ILO_FILE = "Final_Scores_ISCO08_Gmyrek_et_al_2025.xlsx"
ILO_RAW = f"https://raw.githubusercontent.com/{ILO_REPOSITORY}/{ILO_COMMIT}/{ILO_FILE}"
ILO_LICENSE = f"https://raw.githubusercontent.com/{ILO_REPOSITORY}/{ILO_COMMIT}/LICENSE"
ILO_PAPER = ("Gmyrek, P., Berg, J., Kamiński, K., Konopczyński, F., Ładna, A., Nafradi, B., Rosłaniec, K., "
             "Troszyński, M. 2025. Generative AI and Jobs: A Refined Global Index of Occupational Exposure. "
             "ILO Working Paper 140. Geneva: International Labour Office. © ILO. https://doi.org/10.54394/HETP0387")

# Republički zavod za statistiku
CLASSIFICATION_PDF = "https://publikacije.stat.gov.rs/G2011/Pdf/G201121007.pdf"
BULLETIN_PDF = "https://publikacije.stat.gov.rs/G2024/Pdf/G20245712.pdf"
BULLETIN = "RZS, Bilten „Istraživanje o strukturi zarada, 2022“"
BULLETIN_TABLE = "2.1.4"
BULLETIN_YEAR = 2022
RZS_RESULT_URL = "https://data.stat.gov.rs/Home/Result/{subarea}?languageCode=sr-Latn"
RZS_EXPORT_URL = "https://data.stat.gov.rs/Home/DisplayResult"
RZS_LFS_DATASET = "240003020206"  # Zaposleni prema zanimanju, polu i regionu, godišnje
RZS_LFS_INDICATOR = "240003020206IND01"

# Eurostat, Labour Force Survey, two-digit occupation, Serbia
EUROSTAT_DATASET = "lfsa_egai2d"
EUROSTAT_URL = f"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{EUROSTAT_DATASET}"
EUROSTAT_PARAMS = {"format": "JSON", "lang": "EN", "geo": "RS", "sex": "T", "age": "Y_GE15"}

# ISCO-08 as this project uses it
ISCO_MAJORS = ("1", "2", "3", "4", "5", "6", "7", "8", "9", "0")
ISCO_SUBMAJORS = ("11", "12", "13", "14", "21", "22", "23", "24", "25", "26", "31", "32", "33", "34", "35",
                  "41", "42", "43", "44", "51", "52", "53", "54", "61", "62", "63", "71", "72", "73", "74", "75",
                  "81", "82", "83", "91", "92", "93", "94", "95", "96", "01", "02", "03")

# The limits of `check`
MAX_MISSING_NAMES = 8  # occupations without a Serbian name, just under 2% of 427
MAX_MISSING_SCORES = 21  # occupations without a model score, 5% of 427
SUBMAJOR_SUM_TOLERANCE = 500  # persons: the unpublished remainder between a group and its sub-major groups
RZS_CROSSCHECK_TOLERANCE = 50  # persons: the rounding of the office's thousands
