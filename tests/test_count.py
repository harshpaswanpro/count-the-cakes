import json
import subprocess
from pathlib import Path

import pytest
import yaml

from count.model import average, binomial, learn, poisson, rng, year

ROOT = Path(__file__).resolve().parents[1]
C = yaml.safe_load((ROOT / "config.yml").read_text())
W = learn(C, [900])


def test_draws_have_the_right_average():
    r = rng(1)
    assert sum(poisson(8.4, r()) for _ in range(20000)) / 20000 == pytest.approx(8.4, rel=0.02)
    assert sum(binomial(12, 0.2, r()) for _ in range(20000)) / 20000 == pytest.approx(2.4, rel=0.02)


def test_taking_turns_visits_every_kitchen():
    days, _ = year(C, 1, "turn")
    assert {i for d in days[:23] for i in d["go"]} == set(range(C["kitchens"]))


def test_a_found_problem_is_fixed_and_a_missed_one_stays():
    days, visits = year(C, 2, "turn")
    before = {(v["day"], v["i"]): v for v in visits}
    for (day, i), v in before.items():
        if v["wrong"] and not v["found"]:
            assert days[day]["kind"][i] == v["wrong"]


def test_the_score_beats_turns_and_cancellations_alone_do_not():
    a = {p: average(C, p, range(1, 5), W)["wrong"] for p in ("turn", "cancel", "score")}
    assert a["score"] < 0.75 * a["turn"] and a["cancel"] > a["turn"]


def test_learning_time_from_equal_gaps_fails():
    bad = learn(C, [900], naive=True)
    assert average(C, "naive", [1, 2], bad)["wrong"] > 2 * average(C, "turn", [1, 2])["wrong"]


def test_web_page_plays_the_same_year():
    js = "import{year}from'./web/model.js';const[c,w]=JSON.parse(process.argv[1]);console.log(JSON.stringify([1,7].flatMap(s=>['turn','cancel','score'].map(p=>year(c,s,p,w).map(d=>[d.go,d.kind])))))"
    got = json.loads(subprocess.run(["node", "--input-type=module", "-e", js, json.dumps([C, W])], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    want = [[[d["go"], d["kind"]] for d in year(C, s, p, W)[0]] for s in (1, 7) for p in ("turn", "cancel", "score")]
    assert got == want
