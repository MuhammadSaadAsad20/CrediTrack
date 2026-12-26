# Missed-payment Risk model: evaluation

**Trained and tested on simulated borrowers only.** These numbers show how well the model learned the simulation. They do not show how well it would do on real borrowers in Pakistan. The Home Credit dataset named in the proposal has not been used yet.

20,000 borrowers for training, 4,000 for choosing the model, 5,000 for the test below. 25.6% of test borrowers missed a payment.

A borrower is flagged at a predicted risk of 20% or more (Moderate or High).

| Model | AUC | Recall | Precision | Accuracy | Brier (lower is better) |
|---|---|---|---|---|---|
| Logistic regression | 0.862 | 74.1% | 63.0% | 82.2% | 0.112 |
| Random forest | 0.878 | 77.0% | 63.3% | 82.6% | 0.096 |
| XGBoost | 0.876 | 76.1% | 64.6% | 83.2% | 0.096 |
| Rule: late right now | 0.780 | 57.6% | 92.4% | 87.9% | 0.121 |

We use XGBoost. Random forest scores about the same, but XGBoost lets us force each fact to push the risk in one direction only, and its file is small enough to run inside the server.

The simple rule has higher accuracy because it flags few people. It misses far more of the borrowers who go on to miss a payment (see Recall), and those are the ones CrediTrack is for.

## Do the percentages mean what they say?

| Level | Test borrowers | Average predicted risk | Actually missed |
|---|---|---|---|
| Low | 3,490 | 7.6% | 8.8% |
| Moderate | 622 | 32.7% | 30.5% |
| High | 888 | 89.4% | 88.4% |

## What the model relies on

Average effect on the predicted risk, in percentage points.

| Fact | Effect |
|---|---|
| `late_days` | 19.6 |
| `due_30_share` | 6.4 |
| `app_owed_share` | 2.0 |
| `on_time_share` | 1.4 |
| `new_loans_60` | 1.3 |
| `lenders_open` | 1.1 |
| `debt_cycle` | 0.8 |
| `history_months` | 0.1 |
| `payments_made` | 0.0 |

## Checks made when this file was written

- The ONNX file gives the same answers as XGBoost (largest gap 2.5e-07).
- Our Shapley values match the `shap` library's exact method (largest gap 1.5e-08).
- Each feature can only push the risk one way, so paying on time never raises it.
