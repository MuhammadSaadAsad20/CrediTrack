# Missed-payment Risk model: evaluation

**Trained and tested on simulated borrowers only.** These numbers show how well the model learned the simulation. They do not show how well it would do on real borrowers in Pakistan. The Home Credit dataset named in the proposal has not been used yet.

20,000 borrowers for training, 4,000 for choosing the model, 5,000 for the test below. 27.9% of test borrowers missed a payment.

A borrower is flagged at a predicted risk of 20% or more (Moderate or High).

| Model | AUC | Recall | Precision | Accuracy | Brier (lower is better) |
|---|---|---|---|---|---|
| Logistic regression | 0.885 | 78.9% | 66.2% | 82.9% | 0.112 |
| Random forest | 0.903 | 84.1% | 65.5% | 83.2% | 0.090 |
| XGBoost | 0.903 | 82.5% | 66.8% | 83.7% | 0.091 |
| Rule: late right now | 0.801 | 61.9% | 92.9% | 88.1% | 0.119 |

We use XGBoost. Random forest scores about the same, but XGBoost lets us force each fact to push the risk in one direction only, and its file is small enough to run inside the server.

The simple rule has higher accuracy because it flags few people. It misses far more of the borrowers who go on to miss a payment (see Recall), and those are the ones CrediTrack is for.

## Do the percentages mean what they say?

| Level | Test borrowers | Average predicted risk | Actually missed |
|---|---|---|---|
| Low | 3,276 | 7.8% | 7.4% |
| Moderate | 677 | 33.0% | 32.8% |
| High | 1,047 | 88.3% | 88.7% |

## What the model relies on

Average effect on the predicted risk, in percentage points.

| Fact | Effect |
|---|---|
| `late_days` | 24.2 |
| `due_30_share` | 7.2 |
| `app_owed_share` | 2.3 |
| `on_time_share` | 1.3 |
| `lenders_open` | 0.8 |
| `debt_cycle` | 0.6 |
| `new_loans_60` | 0.5 |
| `history_months` | 0.1 |
| `payments_made` | 0.0 |

## Checks made when this file was written

- The ONNX file gives the same answers as XGBoost (largest gap 2.7e-07).
- Our Shapley values match the `shap` library's exact method (largest gap 1.2e-08).
- Each feature can only push the risk one way, so paying on time never raises it.
