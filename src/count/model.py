"""One person checks kitchens whose reported numbers may be wrong. All data is simulated."""
from math import exp, log

M = 0xFFFFFFFF
KINDS = ("stock", "waste", "guess")  # system stock wrong, waste not written down, counts guessed
PLANS = ("turn", "cancel", "score", "naive")


def rng(a):
    a &= M

    def r():
        nonlocal a
        a = (a + 0x6D2B79F5) & M
        t = ((a ^ (a >> 15)) * (a | 1)) & M
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & M)) & M
        return ((t ^ (t >> 14)) & M) / 4294967296
    return r


def poisson(m, u):
    p = s = exp(-m)
    k = 0
    while u > s and k < 200:
        k += 1
        p *= m / k
        s += p
    return k


def binomial(n, q, u):
    p = s = (1 - q) ** n
    k = 0
    while u > s and k < n:
        k += 1
        p *= (n - k + 1) / k * q / (1 - q)
        s += p
    return k


def kitchens(c, seed):
    r = rng(seed * 7919 + 5)
    side = lambda s: 1 + s * (2 * r() - 1)
    return [{"sold": c["sold"] * side(c["size_spread"]), "cancel": c["cancel"] * side(c["cancel_spread"]), "waste": c["waste"] * side(c["waste_spread"])} for _ in range(c["kitchens"])]


def report(c, k, kind, u):
    """What a kitchen writes down for one day: pieces sold, orders cancelled, waste, and round counts."""
    sold = poisson(k["sold"], u[0])
    return (sold,
            poisson(k["cancel"] * (c["cancel_wrong"] if kind == "stock" else 1), u[1]),
            poisson(k["waste"] * sold * (c["waste_wrong"] if kind == "waste" else 1), u[2]),
            binomial(c["items"], c["round_wrong"] if kind == "guess" else c["round"], u[3]))


def signs(c, past):
    """The three signs in the last days since a visit, pulled towards the usual value when there are few days."""
    d, n = past[-c["look"]:], min(len(past), c["look"])
    s = [sum(x[j] for x in d) for j in range(4)]
    b = 2  # usual days added
    return [(s[1] + b * c["cancel"]) / (n + b),
            100 * (s[2] + b * c["waste"] * c["sold"]) / (s[0] + b * c["sold"]),
            100 * (s[3] + b * c["round"] * c["items"]) / (c["items"] * (n + b))]


def since_odds(w, since):
    """Log odds that something went wrong since the last visit, if problems start at a steady rate."""
    q = exp(-w["rate"] * since)
    return log((1 - q) / q)


def points(w, x, since):
    """Higher means more likely to be wrong. 'naive' weights also learned the effect of time from past visits."""
    s = w["base"] + sum(a * b for a, b in zip(w["signs"], x))
    return s + (w["time"] * log(1 + since) if "time" in w else since_odds(w, since))


def year(c, seed, plan, w=None):
    """Play a year. Returns what each day looked like and every visit with the signs seen before it."""
    n, K = c["kitchens"], kitchens(c, seed)
    r = rng(seed * 1000003 + 77)
    kind, began = [None] * n, [0] * n
    past, last = [[] for _ in range(n)], [-(i % 23) - 1 for i in range(n)]
    days, visits = [], []
    for day in range(c["days"]):
        u = [[r() for _ in range(7)] for _ in range(n)]
        x = [signs(c, past[i]) for i in range(n)]
        key = {"turn": lambda i: day - last[i], "cancel": lambda i: x[i][0], "score": lambda i: points(w, x[i], day - last[i])}["score" if plan == "naive" else plan]
        go = sorted(range(n), key=lambda i: (-key(i), i))[: c["visits"]]
        for i in go:
            found = kind[i] is not None and u[i][6] < c["find"]
            visits.append({"day": day, "i": i, "since": day - last[i], "signs": x[i], "wrong": kind[i], "found": found, "after": day - began[i] if kind[i] else None})
            if found:
                kind[i] = None
            past[i], last[i] = [], day
        for i in range(n):
            if kind[i] is None and u[i][4] < c["start"]:
                kind[i], began[i] = KINDS[min(2, int(u[i][5] * 3))], day
            past[i].append(report(c, K[i], kind[i], u[i]))
        days.append({"go": go, "kind": kind[:]})
    return days, visits


def score(days, visits, skip=30):
    """Average after the first month: kitchens with wrong numbers, by kind, days to find one, and useful visits."""
    d, v = days[skip:], [x for x in visits if x["day"] >= skip]
    f = [x["after"] for x in v if x["found"]]
    out = {"wrong": sum(sum(k is not None for k in x["kind"]) for x in d) / len(d), "days": sum(f) / max(1, len(f)), "useful": 100 * len(f) / len(v)}
    for q in KINDS:
        out[q] = sum(x["kind"].count(q) for x in d) / len(d)
    return out


def average(c, plan, seeds, w=None):
    r = [score(*year(c, s, plan, w)) for s in seeds]
    return {k: sum(x[k] for x in r) / len(r) for k in r[0]}


def learn(c, seeds, naive=False, rounds=30):
    """Logistic regression (Newton's method) on what earlier visits, made in turn, really found.

    Visits in turn are always about 22 days apart, so they cannot teach the effect of time. The naive
    version tries to learn it anyway. The other version assumes that problems start at a steady rate."""
    import numpy as np
    v = [x for s in seeds for x in year(c, s, "turn")[1]]
    y = np.array([x["found"] for x in v], float)
    w = {"rate": -log(1 - float(y.mean())) / (sum(x["since"] for x in v) / len(v))}
    fixed = np.array([0.0 if naive else since_odds(w, x["since"]) for x in v])
    X = np.array([[1, *x["signs"], *([log(1 + x["since"])] if naive else [])] for x in v])
    b = np.zeros(X.shape[1])
    for _ in range(rounds):
        p = 1 / (1 + np.exp(-X @ b - fixed))
        b += np.linalg.solve((X.T * (p * (1 - p))) @ X + 0.01 * np.eye(len(b)), X.T @ (y - p) - 0.01 * b)
    b = [float(a) for a in b]
    return {"base": b[0], "signs": b[1:4], **({"time": b[4]} if naive else {"rate": w["rate"]}), "visits": len(v)}
