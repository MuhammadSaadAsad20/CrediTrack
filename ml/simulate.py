"""Simulated borrowers. Nobody here is real, and no real lending data is used.

Each borrower has an income, a habit of paying on time and a tendency to roll debt over. Months pass: money
comes in, sometimes much less than usual, repayments fall due, and each is paid, forgotten, paid late, or
covered with a new loan. The app would only see the loans and payments, so that is all the model gets.
"""
from datetime import date, timedelta
import numpy as np
from features import HORIZON, features

LENDERS = [f"Lender {i}" for i in range(12)]
GRACE = 3  # days late that still count as paid on time, for the label only


def simulate(rng, end=date(2026, 9, 1)):
    """One borrower: returns (loans, snapshot day) with the true day each repayment was settled in `settled`."""
    income = rng.lognormal(np.log(42_000), 0.5)
    spare = income * rng.beta(4, 7)              # what is left for loans in a normal month
    forgetful = 0.22 * rng.beta(1.2, 6)
    shock = rng.beta(1.3, 12)                    # chance of a bad month
    rollover = rng.beta(1.5, 2.5)                # chance of borrowing to cover a shortfall
    appetite = rng.beta(1.5, 6)                  # chance of a fresh loan in any month
    months = int(rng.integers(1, 31))
    start = end - timedelta(days=30 * months + int(rng.integers(0, 30)))
    snapshot = end - timedelta(days=int(rng.integers(0, 28)))
    loans, arrears = [], []

    def borrow(day, need=None):
        bnpl = need is None and rng.random() < 0.3
        amount = max(1_000, round((need * rng.uniform(1.0, 1.5) if need else spare * rng.lognormal(np.log(0.55), 0.6)) / 500) * 500)
        amount = min(amount, 60_000 if bnpl else 50_000)  # SECP's largest nano loan
        n = int(rng.integers(3, 9)) if bnpl else (1 if need or rng.random() < 0.6 else int(rng.integers(2, 4)))  # an app loan ends within SECP's 90 days
        each = round(amount * (1 + rng.uniform(0, 0.08) if bnpl else 1 + rng.uniform(0.02, 0.3)) / n)
        first = day + timedelta(days=int(rng.integers(14, 31)))
        loans.append({"lender": str(rng.choice(LENDERS)), "kind": "bnpl" if bnpl else "app", "borrowed": int(amount), "taken": day,
                      "repayments": [{"due": first + timedelta(days=30 * i), "amount": int(each), "settled": None} for i in range(n)]})

    borrow(start)
    for m in range(months + 4):
        begin = start + timedelta(days=30 * m)
        bad = rng.random() < shock
        cash = spare * rng.uniform(0.75, 1.25) * (rng.uniform(0.05, 0.5) if bad else 1)
        still = []
        for r in arrears:                        # old debts are paid first, once there is money
            if cash >= r["amount"] or rng.random() < 0.45:   # or family helps out
                cash = max(0, cash - r["amount"])
                r["settled"] = max(begin, r["due"] + timedelta(days=1)) + timedelta(days=int(rng.integers(0, 12)))
            else:
                still.append(r)
        arrears = still
        due = sorted((r for l in list(loans) for r in l["repayments"] if r["settled"] is None and r["due"] < begin + timedelta(days=30)), key=lambda r: r["due"])
        for r in due:
            if any(r is a for a in arrears):
                continue
            if cash >= r["amount"]:
                cash -= r["amount"]
                late = rng.random() < forgetful
                r["settled"] = r["due"] + timedelta(days=int(rng.integers(1, 20))) if late else r["due"] - timedelta(days=int(rng.integers(0, 6)))
            elif rng.random() < rollover:
                borrow(r["due"] - timedelta(days=int(rng.integers(0, 6))), need=r["amount"])
                r["settled"] = r["due"]
            else:
                arrears.append(r)
        if rng.random() < appetite * (0.4 if arrears else 1):
            borrow(begin + timedelta(days=int(rng.integers(0, 30))))
    return loans, snapshot


def as_seen(loans, today):
    """What the app would know on `today`: later loans and later payments do not exist yet."""
    return [{**l, "repayments": [{"due": r["due"], "amount": r["amount"], "paidOn": r["settled"] if r["settled"] and r["settled"] <= today else None} for r in l["repayments"]]}
            for l in loans if l["taken"] <= today]


def missed(loans, today):
    """The label: some repayment due within 30 days, or already overdue, is still unpaid 3 days on."""
    for l in loans:
        if l["taken"] > today:
            continue
        for r in l["repayments"]:
            open_now = r["settled"] is None or r["settled"] > today
            if open_now and (r["due"] - today).days <= HORIZON:
                if r["settled"] is None or r["settled"] > max(r["due"], today) + timedelta(days=GRACE):
                    return 1
    return 0


def dataset(n, seed):
    rng = np.random.default_rng(seed)
    X, y, cases = [], [], []
    while len(X) < n:
        loans, today = simulate(rng)
        seen = as_seen(loans, today)
        f = features(seen, today) if seen else None
        if f:
            X.append(f); y.append(missed(loans, today)); cases.append((seen, today))
    return np.array(X, dtype=np.float32), np.array(y), cases
