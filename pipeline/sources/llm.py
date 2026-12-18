"""The score stage: a language model scores every occupation from 0 to 10 and explains why in Serbian.

The model sees the Serbian name, the English title, the code and the occupation's official task list, and answers
with JSON only. The settings come from a git-ignored .env (see .env.example): SERBIAJOBS_API_BASE is any
OpenAI-compatible chat endpoint, SERBIAJOBS_API_KEY its key, SERBIAJOBS_MODEL the model's name. An answer is saved
as soon as it arrives, so an interrupted run resumes where it stopped.
"""

from __future__ import annotations

import concurrent.futures
import json
import os
import re
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

from pipeline import config

SYSTEM = """Ti si analitičar koji procenjuje koliko je neko zanimanje izloženo veštačkoj inteligenciji (AI). Dobijaš naziv zanimanja i zvaničan spisak zadataka koje to zanimanje obavlja.

Oceni ukupnu izloženost zanimanja AI na skali od 0 do 10. Izloženost znači: koliko će AI preoblikovati ovaj posao? Računaj i direktne efekte (AI obavlja zadatke koje danas rade ljudi) i indirektne (AI čini radnika toliko produktivnim da ga treba manje). Značajan znak je da li je proizvod rada digitalan: ako se posao može obaviti za računarom (pisanje, programiranje, analiza, komuniciranje), izloženost je visoka, jer AI u digitalnim oblastima brzo napreduje. Posao koji traži fizičko prisustvo, ručnu veštinu ili neposredan kontakt licem u lice ima prirodnu granicu.

Ravnaj se po ovim orijentirima:
0-1: posao je gotovo isključivo fizički, u okruženju koje se ne može predvideti; AI praktično ne utiče na svakodnevni rad.
2-3: pretežno fizički ili licem u lice; AI pomaže oko sporednih poslova (raspored, papiri), a ne dira suštinu posla.
4-5: mešavina; AI značajno pomaže u delu koji se svodi na obradu informacija, ali veliki deo posla traži prisustvo čoveka.
6-7: pretežno rad sa znanjem u kom ipak treba ljudski sud, odnosi ili prisustvo; AI alatke su već korisne i radnik sa njima može biti znatno produktivniji.
8-9: gotovo ceo posao je za računarom; glavni zadaci su u oblastima u kojima AI brzo napreduje.
10: rutinska obrada informacija, bez fizičkog dela; AI danas može da obavi veći deo posla.

Pravila:
- Sudi samo sa spiska zadataka. Ne izmišljaj podatke, brojeve ni tvrdnje o Srbiji.
- Piši obrazloženje u dve do tri kratke rečenice, običnim srpskim jezikom u latinici, bez liste i bez naslova.
- Odgovori SAMO JSON objektom, bez ičega drugog: {"ocena": <ceo broj od 0 do 10>, "obrazlozenje": "<tekst>"}"""

CYRILLIC = re.compile(r"[А-ШЁа-шё]")
FENCE = "`" * 3  # the model sometimes wraps its JSON in a code fence
MINIMUM_WORDS = 8  # two short sentences
SHOWN = 12  # how many codes without a score are listed at the end of the stage


def user_prompt(occupation: dict) -> str:
    """What the model is asked about one occupation of data/interim/occupations.json."""
    tasks = "\n".join(f"{n}. {task}" for n, task in enumerate(occupation["ilo"]["tasks"], 1))
    return (f"Zanimanje: {occupation['name']['lat']}\nEngleski naziv: {occupation['title_en']}\n"
            f"Šifra ISCO-08: {occupation['code']}\nZadaci:\n{tasks}")


def parse_answer(content: str) -> dict:
    """{"score": int, "rationale": str} from the model's answer. Code fences are tolerated; an answer that is not
    what the prompt asked for is a ValueError."""
    text = content.strip()
    if text.startswith(FENCE):
        text = text.split("\n", 1)[1].rstrip() if "\n" in text else ""
        if text.endswith(FENCE):
            text = text[:-3]
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("the answer holds no JSON object")
    answer = json.loads(text[start:end + 1])
    if not isinstance(answer, dict) or set(answer) != {"ocena", "obrazlozenje"}:
        raise ValueError(f"the answer is not the object the prompt asked for: {answer!r}")
    score, rationale = answer["ocena"], answer["obrazlozenje"]
    if isinstance(score, float) and score.is_integer():
        score = int(score)
    if type(score) is not int or not 0 <= score <= 10:
        raise ValueError(f"ocena is not a whole number from 0 to 10: {score!r}")
    if not isinstance(rationale, str) or len(rationale.split()) < MINIMUM_WORDS:
        raise ValueError("obrazlozenje is missing or too short")
    if CYRILLIC.search(rationale):
        raise ValueError("obrazlozenje is not written in Latin script")
    return {"score": score, "rationale": " ".join(rationale.split())}


class Endpoint:
    """One chat completion per call, through urllib, at any OpenAI-compatible endpoint."""

    def __init__(self, base_url: str, api_key: str, model: str, *, timeout: int = 120) -> None:
        self.url = base_url.rstrip("/") + "/chat/completions"
        self.api_key, self.model, self.timeout = api_key, model, timeout

    def __call__(self, messages: list[dict]) -> str:
        body = json.dumps({"model": self.model, "temperature": 0.2, "messages": messages}).encode()
        request = urllib.request.Request(self.url, data=body, method="POST", headers={
            "Content-Type": "application/json", "Authorization": f"Bearer {self.api_key}",
            "User-Agent": config.USER_AGENT})
        with urllib.request.urlopen(request, timeout=self.timeout) as response:
            answer = json.loads(response.read().decode("utf-8"))
        return answer["choices"][0]["message"]["content"]


def score_one(answer: Callable[[list[dict]], str], occupation: dict, *, attempts: int = 3, sleep=time.sleep,
              backoff: float = 2.0) -> dict | None:
    """The score of one occupation, or None when every attempt fails. The wait before attempt n is backoff × 2ⁿ⁻¹
    seconds, which also carries the stage past a rate limit."""
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user_prompt(occupation)}]
    for n in range(1, attempts + 1):
        try:
            return parse_answer(answer(messages))
        except Exception as exc:  # a network error, a rate limit, or an answer that does not parse
            if n == attempts:
                print(f"  {occupation['code']}: no score ({exc})")
                return None
            sleep(backoff * 2 ** (n - 1))


def load_env(path: Path) -> dict:
    """The KEY=VALUE lines of a .env file; blank lines and # comments are skipped; quotes are removed."""
    if not path.exists():
        return {}
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip("\"'")
    return values


def settings() -> tuple[str, str, str]:
    """(base_url, api_key, model): the .env file first, the environment on top of it."""
    env = {**load_env(config.ROOT / ".env"), **os.environ}
    missing = [name for name in ("SERBIAJOBS_API_BASE", "SERBIAJOBS_API_KEY", "SERBIAJOBS_MODEL") if not env.get(name)]
    if missing:
        raise SystemExit(f"score: {', '.join(missing)} is not set; see .env.example")
    return env["SERBIAJOBS_API_BASE"], env["SERBIAJOBS_API_KEY"], env["SERBIAJOBS_MODEL"]


def _save(path: Path, model: str, base_url: str, scores: dict) -> None:
    payload = {"model": model, "base_url": base_url,
               "scored": datetime.now(timezone.utc).isoformat(timespec="seconds"), "scores": scores}
    part = path.with_name(path.name + ".part")
    part.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(part, path)


def run(*, limit: int | None = None, force: bool = False, workers: int = 4) -> dict:
    """Score every occupation that has no score yet, or the first `limit` of them, keeping the file up to date."""
    occupations = json.loads((config.INTERIM / "occupations.json").read_text(encoding="utf-8"))["occupations"]
    base_url, api_key, model = settings()
    path = config.INTERIM / "llm_scores.json"
    previous = {} if force or not path.exists() else json.loads(path.read_text(encoding="utf-8"))
    saved = previous.get("scores", {})
    scores: dict = dict(saved)
    if saved and previous.get("model") != model:  # kept on purpose: --force is the way to score again
        print(f"warning: the saved answers come from {previous.get('model')}, not from {model}; "
              "they are kept, so run again with --force to score everything with this model")
    todo = [occupation for occupation in occupations if occupation["code"] not in scores]
    if limit is not None:
        todo = todo[:limit]
    print(f"scoring {len(todo)} occupations with {model}; {len(scores)} already saved")
    answer = Endpoint(base_url, api_key, model)
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(score_one, answer, occupation): occupation for occupation in todo}
        for future in concurrent.futures.as_completed(futures):
            occupation = futures[future]
            result = future.result()
            if result is not None:
                scores[occupation["code"]] = result
                _save(path, model, base_url, scores)
                print(f"  {occupation['code']} {occupation['name']['lat'][:48]}: {result['score']}")
    missing = [occupation["code"] for occupation in occupations if occupation["code"] not in scores]
    shown = ", ".join(missing[:SHOWN]) + (", …" if len(missing) > SHOWN else "")
    print(f"scored {len(occupations) - len(missing)} of {len(occupations)}; without a score: {len(missing)}"
          + (f" [{shown}]" if missing else ""))
    return {"model": model, "base_url": base_url, "scores": scores}
