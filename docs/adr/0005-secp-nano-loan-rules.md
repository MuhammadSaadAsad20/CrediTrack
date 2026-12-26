# SECP's nano-loan rules, taken from press reports

The proposal used SECP's August 2023 limits: Rs 25,000 from one app and Rs 75,000 from all of them. The rules have changed since, so the **New-loan Check** and the model now use the newer ones:

| Rule | Value | Reported |
| --- | --- | --- |
| Largest nano loan | Rs 50,000 | June 2024, and again with Circular 26 of November 2026 |
| All nano loans together | Rs 100,000 | June 2024 |
| Longest loan | 90 days | June 2024 and November 2026 |
| Highest yearly charge, all fees included | 90%, or 70% for a repeat borrower | Circular 26 of 2026, November 2026 |

A repeat borrower has fully repaid their latest loan from the same **Lender** within its original period.

We have not read the circulars themselves: SECP's website refuses automated reading. **Someone on the team must compare these numbers with SECP's own text before anyone relies on them.** The Rs 100,000 total is the least certain, because most of the 2026 reports do not repeat it.

## Considered Options

- **Keep the 2023 limits until the circulars are read**: they are known to be out of date, and they say nothing about a loan that costs 219% a year.
- **Leave the limits out**: safe, but the proposal promises them and they are the clearest warning in the app.

## Consequences

- The calculator says the rules are as reported in November 2026.
- One newspaper also reports that a **Lender** may not give a second nano loan while the first is unpaid. With a single source, the app gives this as advice ("Finish that loan first") and raises the result to Moderate, not High.
- A **Lender** listed for another kind of loan, such as buy now, pay later, is not measured against these rules.
- The numbers are in `server/src/logic.rs`, `ml/features.py` and `ml/simulate.py`. After changing them, train the model again and rerun the tests.
