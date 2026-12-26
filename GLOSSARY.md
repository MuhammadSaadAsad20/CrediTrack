# CrediTrack

CrediTrack helps Pakistani borrowers see their credit standing, track every loan they owe, avoid unlicensed lenders and judge whether another loan is safe.

## Credit standing

**Credit Health**:
CrediTrack's own 0–100 measure of a **Borrower**'s credit standing, shown in four bands (Weak, Fair, Good, Strong). It is never presented as an **Official Score**.
_Avoid_: Credit score, CrediTrack score, rating

**Official Score**:
The credit score issued by a licensed credit bureau (such as Tasdeeq or DataCheck) for a **Borrower**.
_Avoid_: Bureau rating, real score

**Debt Cycle**:
A pattern where a **Borrower** takes a new **Loan** to repay an existing one.
_Avoid_: Loan stacking, rollover

**Missed-payment Risk**:
The AI-predicted likelihood that a **Borrower** will miss an upcoming **Repayment**.
_Avoid_: Default risk, risk score

**New-loan Check**:
An assessment of whether taking one more proposed **Loan** is safe for the **Borrower**, rated Low, Moderate or High.
_Avoid_: Loan eligibility, approval check

## Loans and lenders

**Borrower**:
A person using CrediTrack to watch their own credit and **Loans**.
_Avoid_: Customer, client, user (in domain text)

**Loan**:
Money a **Borrower** owes to a **Lender**, repaid through scheduled **Repayments**.
_Avoid_: Facility, credit line, debt

**Credit Report**:
The document a credit bureau or the State Bank issues to a **Borrower** about their own borrowing. The **Borrower** obtains it themselves and gives it to CrediTrack; CrediTrack never collects it on their behalf.
_Avoid_: Bureau file, statement, CIR

**Bureau Loan**:
A **Loan** that CrediTrack reads from the **Borrower**'s own **Credit Report**, labelled "From your report"; the **Borrower** cannot edit it.
_Avoid_: Official loan, synced loan

**Self-added Loan**:
A **Loan** the **Borrower** types into CrediTrack, labelled "Added by you", because they have no **Credit Report** yet or no credit bureau reports it, such as a buy-now-pay-later plan or an unlicensed app loan.
_Avoid_: Manual loan, custom loan

**Repayment**:
One scheduled payment on a **Loan**, with a due date and an amount.
_Avoid_: Instalment, EMI, bill

**Lender**:
An app or institution that lends money to **Borrowers**.
_Avoid_: Loan app, provider

**Licensed Lender**:
A **Lender** that appears on SECP's whitelist of approved digital lending apps or its register of lending NBFCs.
_Avoid_: Verified lender, legal app

**Lender Check**:
Looking up a **Lender** by name to see whether it is a **Licensed Lender** and which risky phone permissions it requests.
_Avoid_: Lender verification, app scan

**Due Reminder**:
A notification about an upcoming or overdue **Repayment**, sent 3, 2 and 1 days before the due date, on the day, and while overdue, until the **Repayment** is recorded as paid.
_Avoid_: Alert, notification (when the reminder is meant)

## Access

**PIN Lock**:
The state where the app is hidden behind the **Borrower**'s PIN or fingerprint after short inactivity or after leaving the app.
_Avoid_: Screen lock, soft lock

**Session Expiry**:
The end of a signed-in session after longer inactivity, after which the **Borrower** must sign in again with an OTP.
_Avoid_: Logout, timeout
