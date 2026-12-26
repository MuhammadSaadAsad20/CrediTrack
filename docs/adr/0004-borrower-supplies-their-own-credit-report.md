# The Borrower supplies their own Credit Report

We cannot get direct access to State Bank or bureau data, so the **Borrower** downloads their own **Credit Report** (from Tasdeeq or the State Bank's eCIB) and uploads it. CrediTrack reads the **Bureau Loans** and **Official Score** from it, and reminds the **Borrower** each month to upload a fresh one. A **Borrower** without a report can start with **Self-added Loans**. This replaces the earlier plan of fetching bureau data automatically through an API.

## Considered Options

- **Bureau or State Bank API**: always current, but needs a licence or a partnership we do not have.
- **Signing in to the bureau's app for the Borrower**: automatic, but means holding their password for another service and likely breaks that service's terms.

## Consequences

- Credit data is only as fresh as the last upload, so every figure from a report shows its report date.
- Each report layout needs its own reader, and a layout change can break it.
- The approved GUI images and the explainer video still say bureau loans arrive automatically and must be corrected.
