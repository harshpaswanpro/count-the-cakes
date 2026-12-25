"""Compare the plans and write reports/, assets/ and web/data.json."""
import json
from multiprocessing import Pool
from pathlib import Path

import matplotlib
import yaml

from .model import average, learn

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[2]
C = yaml.safe_load((ROOT / "config.yml").read_text())
SEEDS = range(1, 21)
TRAIN = [900]


def job(a):
    name, change, plan, w = a
    return name, plan, average({**C, **change}, plan, SEEDS, w)


def main():
    w, bad = learn(C, TRAIN), learn(C, TRAIN, naive=True)
    jobs = [(f"visits_{v}", {"visits": v}, p, w if p == "score" else None) for v in range(1, 6) for p in ("turn", "cancel", "score")]
    jobs.append(("visits_2", {}, "naive", bad))
    jobs += [("three_years_of_training", {}, "score", learn(C, [900, 901, 902]))]
    # the score is trained again for each change below
    for name, ch in {"weaker_signs": {"cancel_wrong": 1.5, "waste_wrong": 0.75, "round_wrong": 0.28}, "problems_twice_as_common": {"start": 0.0333}, "problems_half_as_common": {"start": 0.0083}, "more_alike_kitchens": {"cancel_spread": 0.1, "waste_spread": 0.05}}.items():
        v = learn({**C, **ch}, TRAIN)
        jobs += [(name, ch, p, v if p == "score" else None) for p in ("turn", "cancel", "score")]
    out = {}
    with Pool() as pool:
        for name, plan, r in pool.imap(job, jobs):
            out.setdefault(name, {})[plan] = r
    (ROOT / "reports/results.json").write_text(json.dumps({"weights": w, "naive_weights": bad, "results": out}, indent=1))
    (ROOT / "web/data.json").write_text(json.dumps({"config": C, "weights": w, "table": {v: {p: {k: round(x, 2) for k, x in out[f"visits_{v}"][p].items()} for p in ("turn", "cancel", "score")} for v in range(1, 6)}}))
    fig, ax = plt.subplots(figsize=(8, 3.6), dpi=150)
    for p, col, name in (("cancel", "#8a5a44", "Go where most orders are cancelled"), ("turn", "#5b6b70", "Take turns"), ("score", "#b3265e", "Use the score")):
        ax.plot(range(1, 6), [out[f"visits_{v}"][p]["wrong"] for v in range(1, 6)], color=col, lw=2.4, marker="o", ms=5, label=name)
    ax.set(ylim=(0, None), xticks=range(1, 6), xlabel="Kitchens checked in a day", ylabel="Kitchens with wrong\nnumbers, out of 45")
    ax.legend(frameon=False)
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(ROOT / "assets/visits.png")
    print(w, bad, sep="\n")
    for name, d in out.items():
        for p, r in d.items():
            print(name, p, {k: round(v, 1) for k, v in r.items()})


if __name__ == "__main__":
    main()
