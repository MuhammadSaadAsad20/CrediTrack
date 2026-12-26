"""The nine facts the risk model sees. server/src/risk.rs computes the same nine; golden.json proves they agree."""
from datetime import date

NAMES = ["late_days", "lenders_open", "app_owed_share", "due_30_share", "on_time_share", "payments_made", "debt_cycle", "new_loans_60", "history_months"]
# +1: more of it can only raise the risk. -1: can only lower it. Paying a loan can then never look bad.
MONOTONE = [1, 1, 1, 1, -1, -1, 1, 1, -1]
LIMIT_ALL_APPS = 100_000  # the same as in server/src/logic.rs
CYCLE_WINDOW = 5
HORIZON = 30


def has_debt_cycle(loans):
    """A still-open loan, big enough to cover it, taken up to 5 days before a repayment on an older loan."""
    for newer in loans:
        if all(r["paidOn"] for r in newer["repayments"]):
            continue
        for older in loans:
            if older is newer or older["taken"] >= newer["taken"]:
                continue
            for r in older["repayments"]:
                if 0 <= (r["due"] - newer["taken"]).days <= CYCLE_WINDOW and newer["borrowed"] >= r["amount"]:
                    return True
    return False


def features(loans, today: date):
    """Returns the nine numbers, or None when nothing is due in the next 30 days."""
    unpaid = [(l, r) for l in loans for r in l["repayments"] if not r["paidOn"]]
    soon = [r for _, r in unpaid if (r["due"] - today).days <= HORIZON]
    if not soon:
        return None
    paid = [r for l in loans for r in l["repayments"] if r["paidOn"]]
    on_time = sum(r["paidOn"] <= r["due"] for r in paid)
    app_owed = sum(r["amount"] for l, r in unpaid if l["kind"] == "app")
    return [
        float(min(60, max(0, max((today - r["due"]).days for _, r in unpaid)))),
        float(len({l["lender"].lower() for l, _ in unpaid})),
        min(3.0, app_owed / LIMIT_ALL_APPS),
        min(3.0, sum(r["amount"] for r in soon) / LIMIT_ALL_APPS),
        (on_time + 1) / (len(paid) + 2),
        float(min(24, len(paid))),
        float(has_debt_cycle(loans)),
        float(sum((today - l["taken"]).days <= 60 for l in loans)),
        float(min(36, (today - min(l["taken"] for l in loans)).days // 30)),
    ]
