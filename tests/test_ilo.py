import tempfile
import unittest
from pathlib import Path

import openpyxl

from pipeline.sources import ilo

HEADER = ("ISCO_08", "Title", "Task_ISCO", "mean_score_2025", "SD_2025", "potential25")


def make_sheet(path: Path, rows) -> None:
    book = openpyxl.Workbook()
    sheet = book.active
    sheet.append(list(HEADER))
    for row in rows:
        sheet.append(list(row))
    book.save(path)


def row(code, title, task, mean, sd, category):
    return (code, title, task, mean, sd, category)


class IloTests(unittest.TestCase):
    def read(self, rows) -> list[dict]:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "ilo.xlsx"
            make_sheet(path, rows)
            return ilo.read_ilo(path)

    def test_one_record_per_occupation_with_its_tasks(self):
        records = self.read([
            row("1111", "Legislators", "Presiding", 0.31, 0.04, "Not Exposed"),
            row("1111", "Legislators", "Determining", 0.31, 0.04, "Not Exposed"),
            row("1112", "Senior officials", "Advising", 0.45, 0.10, "Minimal Exposure"),
        ])
        self.assertEqual([r["code"] for r in records], ["1111", "1112"])
        self.assertEqual(records[0]["tasks"], ["Presiding", "Determining"])
        self.assertEqual(records[0]["title_en"], "Legislators")
        self.assertEqual((records[1]["score"], records[1]["sd"], records[1]["category"]),
                         (0.45, 0.10, "Minimal Exposure"))

    def test_a_score_outside_the_interval_is_rejected(self):
        with self.assertRaises(ValueError):
            self.read([row("1111", "Legislators", "Presiding", 1.2, 0.04, "Not Exposed")])

    def test_task_rows_that_disagree_are_rejected(self):
        with self.assertRaises(ValueError):
            self.read([row("1111", "Legislators", "Presiding", 0.31, 0.04, "Not Exposed"),
                       row("1111", "Legislators", "Determining", 0.35, 0.04, "Not Exposed")])

    def test_a_code_that_is_not_four_digits_is_rejected(self):
        with self.assertRaises(ValueError):
            self.read([row("111", "Head", "Presiding", 0.31, 0.04, "Not Exposed")])


if __name__ == "__main__":
    unittest.main()
