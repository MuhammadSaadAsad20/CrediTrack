"""Trains, compares and exports the Missed-payment Risk model:  python train.py

Writes to ../server/model/: risk.onnx, model.json (background, bands, metrics) and golden.json (cases the Rust
tests replay). Writes report.md here. Simulated data only: the scores say how well the model learned the
simulation, not how well it would do on real borrowers.
"""
from concurrent.futures import ProcessPoolExecutor
from math import comb
from pathlib import Path
import json
import numpy as np
import onnxruntime as ort
import shap
from onnxmltools import convert_xgboost
from onnxmltools.convert.common.data_types import FloatTensorType
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, brier_score_loss, precision_score, recall_score, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier
from features import MONOTONE, NAMES
from simulate import dataset

HERE, OUT = Path(__file__).parent, Path(__file__).parent.parent / "server" / "model"
BANDS = {"moderate": 0.20, "high": 0.50}   # below 20% Low, 20-50% Moderate, 50% and up High
BACKGROUND = 24                            # borrowers that "a typical borrower" is averaged over


def scores(y, p, cut):
    hit = p >= cut
    return {"auc": roc_auc_score(y, p), "recall": recall_score(y, hit), "precision": precision_score(y, hit), "accuracy": accuracy_score(y, hit), "brier": brier_score_loss(y, p)}


def shapley(predict, x, background):
    """Exact Shapley values in probability: every subset of features, averaged over the background. Rust does the same."""
    n, masks = len(x), np.array([[(m >> i) & 1 for i in range(len(x))] for m in range(2 ** len(x))], dtype=bool)
    rows = np.where(masks[:, None, :], x, background[None, :, :]).reshape(-1, n).astype(np.float32)
    v = predict(rows).reshape(len(masks), -1).mean(axis=1)
    size = masks.sum(axis=1)
    phi = np.zeros(n)
    for i in range(n):
        without = np.where(~masks[:, i])[0]
        phi[i] = ((v[without | (1 << i)] - v[without]) / (n * np.array([comb(n - 1, s) for s in size[without]]))).sum()
    return v[0], phi


def fold_base_value(onx):
    """Moves the constant starting value into the first tree's leaves: same sums, and tract (Rust) can read it."""
    node = next(n for n in onx.graph.node if n.op_type == "TreeEnsembleClassifier")
    at = {a.name: a for a in node.attribute}
    base, trees, weights = at["base_values"].floats[0], at["class_treeids"].ints, at["class_weights"].floats
    for i, tree in enumerate(trees):
        if tree == 0:
            weights[i] += base
    node.attribute.remove(at["base_values"])


def main():
    sizes = [(5000, s) for s in (11, 12, 13, 14)] + [(4000, 21), (5000, 31)]
    with ProcessPoolExecutor(6) as pool:
        parts = list(pool.map(dataset, *zip(*sizes)))
    Xtr, ytr = np.vstack([p[0] for p in parts[:4]]), np.concatenate([p[1] for p in parts[:4]])
    (Xva, yva, _), (Xte, yte, cases) = parts[4], parts[5]

    models = {
        "Logistic regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
        "Random forest": RandomForestClassifier(300, min_samples_leaf=20, random_state=0, n_jobs=8),
        "XGBoost": XGBClassifier(n_estimators=600, max_depth=4, learning_rate=0.04, min_child_weight=20, subsample=0.8, colsample_bytree=0.8, reg_lambda=5,
                                 monotone_constraints=tuple(MONOTONE), early_stopping_rounds=30, eval_metric="logloss", random_state=0, n_jobs=8),
    }
    table = {}
    for name, m in models.items():
        m.fit(Xtr, ytr, **({"eval_set": [(Xva, yva)], "verbose": False} if name == "XGBoost" else {}))
        table[name] = {"validation_auc": roc_auc_score(yva, m.predict_proba(Xva)[:, 1]), **scores(yte, m.predict_proba(Xte)[:, 1], BANDS["moderate"])}
    # The simplest useful rule, so the model has something to beat.
    late_now = (Xte[:, 0] > 0).astype(float)
    table["Rule: late right now"] = {"validation_auc": roc_auc_score(yva, Xva[:, 0] > 0), **scores(yte, late_now, 0.5)}

    xgb = models["XGBoost"]
    OUT.mkdir(parents=True, exist_ok=True)
    booster = xgb.get_booster()
    booster.feature_names = [f"f{i}" for i in range(len(NAMES))]
    onx = convert_xgboost(xgb, initial_types=[("x", FloatTensorType([None, len(NAMES)]))], target_opset=15)
    fold_base_value(onx)
    (OUT / "risk.onnx").write_bytes(onx.SerializeToString())
    run = ort.InferenceSession(str(OUT / "risk.onnx"))
    predict = lambda rows: run.run(None, {"x": rows.astype(np.float32)})[1][:, 1]
    pte = xgb.predict_proba(Xte)[:, 1]
    gap = float(np.abs(predict(Xte) - pte).max())
    assert gap < 1e-5, f"ONNX differs from XGBoost by {gap}"

    background = Xtr[np.random.default_rng(5).choice(len(Xtr), BACKGROUND, replace=False)]
    # Cross-check against the shap library's exact method. Its faster TreeExplainer only approximates probabilities.
    explain = shap.explainers.Exact(lambda rows: predict(rows), shap.maskers.Independent(background, max_samples=BACKGROUND))
    ours = np.array([shapley(predict, x, background)[1] for x in Xte[:300]])
    shap_gap = float(np.abs(ours[:20] - explain(Xte[:20]).values).max())
    assert shap_gap < 1e-4, f"Shapley values differ from the shap library by {shap_gap}"
    importance = np.abs(ours).mean(axis=0)

    bands = []
    for label, lo, hi in [("Low", 0, BANDS["moderate"]), ("Moderate", BANDS["moderate"], BANDS["high"]), ("High", BANDS["high"], 1.01)]:
        inside = (pte >= lo) & (pte < hi)
        bands.append({"level": label, "borrowers": int(inside.sum()), "predicted": float(pte[inside].mean()), "missed": float(yte[inside].mean())})

    model = {"name": "XGBoost, 9 features", "trained_on": "simulated", "train_rows": len(ytr), "test_rows": len(yte), "miss_rate": float(yte.mean()), "trees": int(xgb.best_iteration + 1),
             "features": NAMES, "bands": BANDS, "background": background.tolist(), "metrics": table["XGBoost"], "comparison": table, "calibration": bands,
             "importance": dict(sorted(zip(NAMES, map(float, importance)), key=lambda kv: -kv[1]))}
    (OUT / "model.json").write_text(json.dumps(model, indent=1))

    day = lambda d: d.isoformat() if d else None
    golden = []
    for (loans, today), x in list(zip(cases, Xte))[:60]:
        base, phi = shapley(predict, x, background)
        golden.append({"today": day(today), "loans": [{"lender": l["lender"], "kind": l["kind"], "borrowed": l["borrowed"], "taken": day(l["taken"]),
                       "repayments": [{"due": day(r["due"]), "amount": r["amount"], "paidOn": day(r["paidOn"])} for r in l["repayments"]]} for l in loans],
                       "features": x.tolist(), "probability": float(predict(x[None])[0]), "shapley": phi.tolist()})
    (OUT / "golden.json").write_text(json.dumps(golden))

    pct = lambda v: f"{v:.1%}"
    lines = ["# Missed-payment Risk model: evaluation", "",
             "**Trained and tested on simulated borrowers only.** These numbers show how well the model learned the simulation. They do not show how well it would do on real borrowers in Pakistan. The Home Credit dataset named in the proposal has not been used yet.", "",
             f"{len(ytr):,} borrowers for training, {len(yva):,} for choosing the model, {len(yte):,} for the test below. {pct(yte.mean())} of test borrowers missed a payment.", "",
             f"A borrower is flagged at a predicted risk of {BANDS['moderate']:.0%} or more (Moderate or High).", "",
             "| Model | AUC | Recall | Precision | Accuracy | Brier (lower is better) |", "|---|---|---|---|---|---|"]
    lines += [f"| {n} | {r['auc']:.3f} | {pct(r['recall'])} | {pct(r['precision'])} | {pct(r['accuracy'])} | {r['brier']:.3f} |" for n, r in table.items()]
    lines += ["", "We use XGBoost. Random forest scores about the same, but XGBoost lets us force each fact to push the risk in one direction only, and its file is small enough to run inside the server.",
              "", "The simple rule has higher accuracy because it flags few people. It misses far more of the borrowers who go on to miss a payment (see Recall), and those are the ones CrediTrack is for."]
    lines += ["", "## Do the percentages mean what they say?", "", "| Level | Test borrowers | Average predicted risk | Actually missed |", "|---|---|---|---|"]
    lines += [f"| {b['level']} | {b['borrowers']:,} | {pct(b['predicted'])} | {pct(b['missed'])} |" for b in bands]
    lines += ["", "## What the model relies on", "", "Average effect on the predicted risk, in percentage points.", "", "| Fact | Effect |", "|---|---|"]
    lines += [f"| `{k}` | {v * 100:.1f} |" for k, v in model["importance"].items()]
    lines += ["", "## Checks made when this file was written", "", f"- The ONNX file gives the same answers as XGBoost (largest gap {gap:.1e}).", f"- Our Shapley values match the `shap` library's exact method (largest gap {shap_gap:.1e}).",
              "- Each feature can only push the risk one way, so paying on time never raises it.", ""]
    (HERE / "report.md").write_text("\n".join(lines), encoding="utf8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
