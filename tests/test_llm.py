import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipeline.sources import llm

OCCUPATION = {"code": "1111", "title_en": "Legislators",
              "name": {"lat": "Nosioci izvršnih i zakonodavnih funkcija"},
              "ilo": {"tasks": ["Presiding", "Formulating"]}}
RATIONALE = "Gotovo čitav posao se obavlja za računarom i AI brzo napreduje u toj oblasti."
GOOD = '{"ocena": 8, "obrazlozenje": "' + RATIONALE + '"}'
CODES = ("1111", "1112", "1113")
FENCE = "`" * 3


class ParseAnswerTests(unittest.TestCase):
    def test_plain_json(self):
        self.assertEqual(llm.parse_answer(GOOD), {"score": 8, "rationale": RATIONALE})

    def test_code_fences_and_a_whole_number_written_as_a_float(self):
        fenced = FENCE + "json\n" + GOOD.replace("8,", "8.0,") + "\n" + FENCE
        self.assertEqual(llm.parse_answer(fenced), {"score": 8, "rationale": RATIONALE})

    def test_answers_that_do_not_follow_the_prompt_are_rejected(self):
        bad = ["Ne mogu da pomognem.", '{"ocena": 11, "obrazlozenje": "' + RATIONALE + '"}',
               '{"ocena": 5}', '{"ocena": 5, "obrazlozenje": "Сви задаци су физички и веома тешки за сваког радника."}',
               '{"ocena": 5, "obrazlozenje": "Prekratko."}']
        for answer in bad:
            with self.subTest(answer=answer), self.assertRaises(ValueError):
                llm.parse_answer(answer)


class ScoreOneTests(unittest.TestCase):
    def test_the_prompt_holds_the_name_the_code_and_the_tasks(self):
        seen = {}

        def answer(messages):
            seen.update(user=messages[1]["content"], system=messages[0]["content"])
            return GOOD

        llm.score_one(answer, OCCUPATION, sleep=lambda seconds: None)
        self.assertIn("Šifra ISCO-08: 1111", seen["user"])
        self.assertIn("2. Formulating", seen["user"])
        self.assertIn("Odgovori SAMO JSON", seen["system"])

    def test_a_bad_answer_is_asked_again_after_a_wait(self):
        waits = []
        answers = iter(["nope", FENCE + "json\n" + GOOD + "\n" + FENCE])
        result = llm.score_one(lambda messages: next(answers), OCCUPATION, sleep=waits.append)
        self.assertEqual((result["score"], waits), (8, [2.0]))

    def test_giving_up_after_the_last_attempt(self):
        answers = iter(["nope"] * 5)
        self.assertIsNone(llm.score_one(lambda messages: next(answers), OCCUPATION, sleep=lambda seconds: None))


class SettingsTests(unittest.TestCase):
    def test_env_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / ".env"
            path.write_text('# comment\nA=1\nB="two words"\n\n', encoding="utf-8")
            self.assertEqual(llm.load_env(path), {"A": "1", "B": "two words"})
            self.assertEqual(llm.load_env(Path(tmp) / "none"), {})

    def test_the_environment_wins_over_the_file_and_nothing_may_be_missing(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / ".env"
            path.write_text("SERBIAJOBS_API_BASE=https://example.org/v1\nSERBIAJOBS_API_KEY=k\n", encoding="utf-8")
            with mock.patch.object(llm.config, "ROOT", Path(tmp)), \
                    mock.patch.dict(llm.os.environ, {"SERBIAJOBS_MODEL": "m", "SERBIAJOBS_API_KEY": "env"}, clear=True):
                self.assertEqual(llm.settings(), ("https://example.org/v1", "env", "m"))
            with mock.patch.object(llm.config, "ROOT", Path(tmp)), mock.patch.dict(llm.os.environ, {}, clear=True):
                with self.assertRaises(SystemExit):
                    llm.settings()


class RunTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.interim = Path(tmp.name)
        occupations = [dict(OCCUPATION, code=code) for code in CODES]
        (self.interim / "occupations.json").write_text(json.dumps({"occupations": occupations}), encoding="utf-8")
        for patch in (mock.patch.object(llm.config, "INTERIM", self.interim),
                      mock.patch.object(llm, "settings", return_value=("https://example.org/v1", "k", "m"))):
            patch.start()
            self.addCleanup(patch.stop)

    def test_every_occupation_is_scored_and_saved(self):
        with mock.patch.object(llm, "Endpoint", lambda *args, **kwargs: (lambda messages: GOOD)):
            result = llm.run()
        self.assertEqual(sorted(result["scores"]), list(CODES))
        saved = json.loads((self.interim / "llm_scores.json").read_text(encoding="utf-8"))
        self.assertEqual((saved["model"], saved["base_url"], sorted(saved["scores"]),
                          saved["scores"]["1111"]["score"]), ("m", "https://example.org/v1", list(CODES), 8))

    def test_a_rerun_asks_only_for_what_is_missing(self):
        path = self.interim / "llm_scores.json"
        path.write_text(json.dumps({"model": "m", "scores": {"1111": {"score": 3, "rationale": RATIONALE}}}),
                        encoding="utf-8")
        asked = []

        def endpoint(*args, **kwargs):
            def answer(messages):
                asked.append(1)
                return GOOD
            return answer

        with mock.patch.object(llm, "Endpoint", endpoint), contextlib.redirect_stdout(io.StringIO()):
            llm.run(limit=1)
        self.assertEqual(len(asked), 1)
        self.assertEqual(sorted(json.loads(path.read_text(encoding="utf-8"))["scores"]), ["1111", "1112"])

    def test_the_answers_of_another_model_are_kept_and_said(self):
        path = self.interim / "llm_scores.json"
        path.write_text(json.dumps({"model": "old", "scores": {"1111": {"score": 3, "rationale": RATIONALE}}}),
                        encoding="utf-8")
        out = io.StringIO()
        with mock.patch.object(llm, "Endpoint", lambda *args, **kwargs: (lambda messages: GOOD)), \
                contextlib.redirect_stdout(out):
            llm.run()
        self.assertIn("warning: the saved answers come from old, not from m", out.getvalue())
        self.assertEqual(json.loads(path.read_text(encoding="utf-8"))["scores"]["1111"]["score"], 3)

    def test_the_codes_without_a_score_are_listed_up_to_a_dozen(self):
        many = [dict(OCCUPATION, code=f"11{n:02d}") for n in range(15)]
        (self.interim / "occupations.json").write_text(json.dumps({"occupations": many}), encoding="utf-8")
        with mock.patch.object(llm, "score_one", return_value=None), \
                contextlib.redirect_stdout(io.StringIO()) as out:
            llm.run()
        last = out.getvalue().strip().splitlines()[-1]
        self.assertTrue(last.startswith("scored 0 of 15; without a score: 15 [1100, 1101,"), last)
        self.assertTrue(last.endswith("1111, …]"), last)


if __name__ == "__main__":
    unittest.main()
