"""Train high-accuracy yield models on Kaggle's Indian Crop Yield dataset.

Uses OneHotEncoder + log1p target transform for standard crops (tonnes/ha),
and a dedicated regressor for Coconut (whose yield is reported in nuts/ha ~8,600+)
so large Coconut values do not skew predictions for grains, pulses, and oilseeds.
"""
from __future__ import annotations

import json
from pathlib import Path
import pickle

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "crop_yield.csv"
MODEL_PATH = ROOT / "ml" / "yield.pkl"
REPORT_PATH = ROOT / "ml" / "evaluation_report.json"

CAT_COLS = ["State", "Crop", "Season"]
NUM_COLS = ["Area", "Annual_Rainfall", "Fertilizer", "Pesticide"]
FEATURES = CAT_COLS + NUM_COLS


def build_pipeline(log_target: bool) -> Pipeline:
    pre = ColumnTransformer(
        [
            ("cat", OneHotEncoder(handle_unknown="ignore"), CAT_COLS),
            ("num", "passthrough", NUM_COLS),
        ]
    )
    rf = RandomForestRegressor(
        n_estimators=150,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1,
    )
    reg = (
        TransformedTargetRegressor(regressor=rf, func=np.log1p, inverse_func=np.expm1)
        if log_target
        else rf
    )
    return Pipeline([("pre", pre), ("reg", reg)])


def main() -> None:
    df = pd.read_csv(DATA_PATH)
    for col in CAT_COLS:
        df[col] = df[col].astype(str).str.strip()

    df = df.dropna(subset=FEATURES + ["Yield"]).copy()

    # Precompute reference averages for missing inputs & fallback
    state_crop_means = (
        df.groupby(["State", "Crop"])[["Annual_Rainfall", "Fertilizer", "Pesticide", "Area", "Yield"]]
        .mean()
        .to_dict(orient="index")
    )
    crop_means = (
        df.groupby("Crop")[["Annual_Rainfall", "Fertilizer", "Pesticide", "Area", "Yield"]]
        .mean()
        .to_dict(orient="index")
    )
    state_means = (
        df.groupby("State")[["Annual_Rainfall", "Fertilizer", "Pesticide", "Area", "Yield"]]
        .mean()
        .to_dict(orient="index")
    )
    global_means = df[["Annual_Rainfall", "Fertilizer", "Pesticide", "Area", "Yield"]].mean().to_dict()

    # Train standard crops model (OneHotEncoder + log1p target)
    df_std = df[df["Crop"] != "Coconut"].copy()
    X_std = df_std[FEATURES]
    y_std = df_std["Yield"].to_numpy(dtype=float)
    X_tr, X_te, y_tr, y_te = train_test_split(X_std, y_std, test_size=0.2, random_state=42)

    std_model = build_pipeline(log_target=True)
    std_model.fit(X_tr, y_tr)
    std_preds = std_model.predict(X_te)
    std_r2 = r2_score(y_te, std_preds)
    std_mae = mean_absolute_error(y_te, std_preds)
    std_rmse = float(np.sqrt(mean_squared_error(y_te, std_preds)))
    print(f"Standard Crops RF (OHE + log1p) | R2={std_r2:.4f} | MAE={std_mae:.4f} | RMSE={std_rmse:.4f} tonnes/ha")

    # Benchmark HistGradientBoostingRegressor for comparison
    pre_dense = ColumnTransformer(
        [
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CAT_COLS),
            ("num", "passthrough", NUM_COLS),
        ]
    )
    hgb_pipe = Pipeline(
        [
            ("pre", pre_dense),
            (
                "reg",
                TransformedTargetRegressor(
                    regressor=HistGradientBoostingRegressor(max_iter=200, learning_rate=0.08, random_state=42),
                    func=np.log1p,
                    inverse_func=np.expm1,
                ),
            ),
        ]
    )
    hgb_pipe.fit(X_tr, y_tr)
    hgb_preds = hgb_pipe.predict(X_te)
    hgb_r2 = r2_score(y_te, hgb_preds)
    hgb_mae = mean_absolute_error(y_te, hgb_preds)
    hgb_rmse = float(np.sqrt(mean_squared_error(y_te, hgb_preds)))
    print(f"Standard Crops HGB (OHE + log1p) | R2={hgb_r2:.4f} | MAE={hgb_mae:.4f} | RMSE={hgb_rmse:.4f} tonnes/ha")

    selected_name = "RandomForestRegressor" if std_r2 >= hgb_r2 else "HistGradientBoostingRegressor"
    best_std_model = std_model if std_r2 >= hgb_r2 else hgb_pipe

    # Refit on full standard subset for production
    std_model.fit(X_std, y_std)
    if selected_name != "RandomForestRegressor":
        best_std_model.fit(X_std, y_std)

    # Train dedicated Coconut model (nuts/ha scale)
    df_coco = df[df["Crop"] == "Coconut"].copy()
    coco_model = build_pipeline(log_target=False)
    coco_model.fit(df_coco[FEATURES], df_coco["Yield"].to_numpy(dtype=float))

    states = sorted(df["State"].unique().tolist())
    crops = sorted(df["Crop"].unique().tolist())
    seasons = sorted(df["Season"].unique().tolist())
    state_crops = {
        state: sorted(grp["Crop"].unique().tolist())
        for state, grp in df.groupby("State")
    }

    artifact = {
        "std_model": best_std_model,
        "rf_uncertainty_model": std_model,
        "selected_model_name": selected_name,
        "coco_model": coco_model,
        "features": FEATURES,
        "cat_cols": CAT_COLS,
        "num_cols": NUM_COLS,
        "states": states,
        "crops": crops,
        "seasons": seasons,
        "state_crops": state_crops,
        "state_crop_means": state_crop_means,
        "crop_means": crop_means,
        "state_means": state_means,
        "global_means": global_means,
        "metrics": {
            "selected_model": selected_name,
            "RandomForestRegressor": {"r2": round(float(std_r2), 4), "mae": round(float(std_mae), 4), "rmse": round(std_rmse, 4)},
            "HistGradientBoostingRegressor": {"r2": round(float(hgb_r2), 4), "mae": round(float(hgb_mae), 4), "rmse": round(hgb_rmse, 4)},
        },
    }

    with open(MODEL_PATH, "wb") as f:
        pickle.dump(artifact, f)

    report = {}
    if REPORT_PATH.exists():
        try:
            report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
        except Exception:
            report = {}
    report["yield_model"] = {
        "dataset": "crop_yield.csv (non-Coconut standard crops)",
        "selected_model": selected_name,
        "target": "Yield (tonnes/ha)",
        "benchmarks": artifact["metrics"],
        "notes": "Coconut uses a separate regressor because its yield is measured in nuts/ha (~8,652).",
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Saved upgraded yield model artifact to {MODEL_PATH}")


if __name__ == "__main__":
    main()
