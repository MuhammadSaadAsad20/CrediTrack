# Recomputes the published figures and saves what the charts need. Writes nothing in the project.
import sys, json, time
sys.path.insert(0, sys.argv[1] + "/ml")
from concurrent.futures import ProcessPoolExecutor
import numpy as np, onnxruntime as ort
from simulate import dataset
from features import MONOTONE, NAMES
from train import BANDS, scores
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_curve, confusion_matrix, roc_auc_score
from xgboost import XGBClassifier
if __name__ == "__main__":
    t = time.time()
    with ProcessPoolExecutor(6) as pool:
        parts = list(pool.map(dataset, *zip(*([(5000, s) for s in (11, 12, 13, 14)] + [(4000, 21), (5000, 31)]))))
    X = np.vstack([p[0] for p in parts[:4]]); y = np.concatenate([p[1] for p in parts[:4]])
    (Xv, yv, _), (Xt, yt, _) = parts[4], parts[5]
    out = {"train_rate": float(y.mean()), "val_rate": float(yv.mean()), "test_rate": float(yt.mean()), "models": {}}
    ms = {"Logistic regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)).fit(X, y),
          "Random forest": RandomForestClassifier(300, min_samples_leaf=20, random_state=0, n_jobs=6).fit(X, y),
          "XGBoost": XGBClassifier(n_estimators=600, max_depth=4, learning_rate=0.04, min_child_weight=20, subsample=0.8, colsample_bytree=0.8, reg_lambda=5, monotone_constraints=tuple(MONOTONE), early_stopping_rounds=30, eval_metric="logloss", random_state=0, n_jobs=6).fit(X, y, eval_set=[(Xv, yv)], verbose=False)}
    rng = np.random.default_rng(1)
    for n, m in ms.items():
        p = m.predict_proba(Xt)[:, 1]; f, r, _ = roc_curve(yt, p); k = np.linspace(0, len(f) - 1, 200).astype(int)
        boot = [roc_auc_score(yt[i], p[i]) for i in (rng.integers(0, len(yt), len(yt)) for _ in range(300))]
        out["models"][n] = {**{a: float(b) for a, b in scores(yt, p, .2).items()}, "val_auc": float(roc_auc_score(yv, m.predict_proba(Xv)[:, 1])), "cm": confusion_matrix(yt, p >= .2).tolist(), "roc": [f[k].tolist(), r[k].tolist()], "ci": np.percentile(boot, [2.5, 97.5]).tolist()}
    q = ort.InferenceSession(sys.argv[1] + "/server/model/risk.onnx").run(None, {"x": Xt.astype(np.float32)})[1][:, 1]
    out["shipped"] = {**{a: float(b) for a, b in scores(yt, q, .2).items()}, "cm": confusion_matrix(yt, q >= .2).tolist(), "same_as_retrained": float(np.abs(q - ms["XGBoost"].predict_proba(Xt)[:, 1]).max())}
    late = Xt[:, 0] > 0; out["rule_cm"] = confusion_matrix(yt, late).tolist()
    out["not_late"] = {"n": int((~late).sum()), "missed": int(yt[~late].sum()), "auc": float(roc_auc_score(yt[~late], q[~late])), "caught": int((yt[~late] & (q[~late] >= .2)).sum()), "flagged": int((q[~late] >= .2).sum())}
    d = np.linspace(0, 1, 11); out["deciles"] = [[float(q[i].mean()), float(yt[i].mean()), int(i.sum())] for a, b in zip(d, d[1:]) for i in [(q >= a) & (q < b)] if i.sum() > 20]
    json.dump(out, open("eval.json", "w"))
    for n, m in out["models"].items(): print(n, {k: (round(v, 4) if isinstance(v, float) else v) for k, v in m.items() if k != "roc"})
    print({k: v for k, v in out.items() if k != "models"}, round(time.time() - t))
