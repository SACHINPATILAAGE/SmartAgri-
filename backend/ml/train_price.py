"""Train a separate Maharashtra APMC Market Price Prediction model.

Uses real Maharashtra APMC CMO monthly records (2014-2016) with cleaning,
deduplication, outlier removal, cyclical month features, and model benchmarking
(RandomForestRegressor vs ExtraTreesRegressor vs HistGradientBoostingRegressor).
"""
from __future__ import annotations

import json
from pathlib import Path
import pickle

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.ensemble import (
    ExtraTreesRegressor,
    HistGradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "maharashtra_mandi_prices.csv"
MODEL_PATH = ROOT / "ml" / "price.pkl"
REPORT_PATH = ROOT / "ml" / "evaluation_report.json"

MONTH_MAP = {
    "january": 1, "february": 2, "march": 3, "april": 4,
    "may": 5, "june": 6, "july": 7, "august": 8,
    "september": 9, "october": 10, "november": 11, "december": 12,
}

def month_to_season(m: int) -> str:
    if m in (6, 7, 8, 9, 10):
        return "Kharif"
    if m in (11, 12, 1, 2):
        return "Rabi"
    return "Summer"


def main() -> None:
    df = pd.read_csv(DATA_PATH)
    raw_count = len(df)

    for col in ["APMC", "Commodity", "Month", "district_name", "state_name", "date"]:
        df[col] = df[col].astype(str).str.strip()

    df = df[df["state_name"].str.lower() == "maharashtra"].copy()
    df = df.drop_duplicates(subset=["APMC", "Commodity", "Year", "Month", "district_name"]).copy()

    # Remove invalid zero/negative or inverted prices
    df = df[
        (df["modal_price"] > 0)
        & (df["min_price"] > 0)
        & (df["max_price"] > 0)
        & (df["max_price"] >= df["min_price"])
        & (df["modal_price"] <= 30000)
    ].copy()

    # IQR outlier filter per commodity for clean market behavior
    q1 = df.groupby("Commodity")["modal_price"].transform(lambda s: s.quantile(0.01))
    q99 = df.groupby("Commodity")["modal_price"].transform(lambda s: s.quantile(0.99))
    df = df[(df["modal_price"] >= q1) & (df["modal_price"] <= q99)].copy()

    df["month_num"] = df["Month"].str.lower().map(MONTH_MAP).fillna(1).astype(int)
    df["season"] = df["month_num"].map(month_to_season)
    df["month_sin"] = np.sin(2 * np.pi * df["month_num"] / 12.0)
    df["month_cos"] = np.cos(2 * np.pi * df["month_num"] / 12.0)
    df["log_arrivals"] = np.log1p(df["arrivals_in_qtl"].clip(lower=0))

    clean_count = len(df)
    print(f"Cleaned Maharashtra Mandi rows: {clean_count} / {raw_count}")

    cat_cols = ["Commodity", "district_name", "APMC", "season"]
    num_cols = ["Year", "month_num", "month_sin", "month_cos", "arrivals_in_qtl", "log_arrivals"]
    features = cat_cols + num_cols

    X = df[features]
    y = df["modal_price"].to_numpy(dtype=float)

    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42)

    # Compute train-only target-encoded commodity & district-commodity baselines (zero data leakage)
    tr_df = X_tr.copy()
    tr_df["y"] = y_tr
    global_med = float(np.median(y_tr))
    comm_med_map = tr_df.groupby("Commodity")["y"].median().to_dict()
    dist_comm_med_map = tr_df.groupby(["district_name", "Commodity"])["y"].median().to_dict()

    def add_price_priors(frame: pd.DataFrame) -> pd.DataFrame:
        out = frame.copy()
        out["comm_baseline"] = out["Commodity"].map(comm_med_map).fillna(global_med)
        out["dist_comm_baseline"] = [
            dist_comm_med_map.get((d, c), comm_med_map.get(c, global_med))
            for d, c in zip(out["district_name"], out["Commodity"])
        ]
        return out

    X_tr_aug = add_price_priors(X_tr)
    X_te_aug = add_price_priors(X_te)
    aug_num_cols = num_cols + ["comm_baseline", "dist_comm_baseline"]

    pre_sparse = ColumnTransformer(
        [
            ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
            ("num", "passthrough", aug_num_cols),
        ]
    )
    pre_dense = ColumnTransformer(
        [
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
            ("num", "passthrough", aug_num_cols),
        ]
    )

    candidates = {
        "RandomForestRegressor": Pipeline(
            [
                ("pre", pre_sparse),
                (
                    "reg",
                    TransformedTargetRegressor(
                        regressor=RandomForestRegressor(
                            n_estimators=80, max_depth=24, min_samples_leaf=2, random_state=42, n_jobs=-1
                        ),
                        func=np.log1p,
                        inverse_func=np.expm1,
                    ),
                ),
            ]
        ),
        "ExtraTreesRegressor": Pipeline(
            [
                ("pre", pre_sparse),
                (
                    "reg",
                    TransformedTargetRegressor(
                        regressor=ExtraTreesRegressor(
                            n_estimators=80, max_depth=24, min_samples_leaf=2, random_state=42, n_jobs=-1
                        ),
                        func=np.log1p,
                        inverse_func=np.expm1,
                    ),
                ),
            ]
        ),
        "HistGradientBoostingRegressor": Pipeline(
            [
                ("pre", pre_dense),
                (
                    "reg",
                    TransformedTargetRegressor(
                        regressor=HistGradientBoostingRegressor(
                            max_iter=200, learning_rate=0.08, max_depth=12, random_state=42
                        ),
                        func=np.log1p,
                        inverse_func=np.expm1,
                    ),
                ),
            ]
        ),
    }

    benchmarks = {}
    best_name = None
    best_r2 = -1e9
    best_pipe = None

    for name, pipe in candidates.items():
        pipe.fit(X_tr_aug, y_tr)
        preds = np.clip(pipe.predict(X_te_aug), 0, None)
        mae = float(mean_absolute_error(y_te, preds))
        rmse = float(np.sqrt(mean_squared_error(y_te, preds)))
        r2 = float(r2_score(y_te, preds))
        benchmarks[name] = {"mae": round(mae, 2), "rmse": round(rmse, 2), "r2": round(r2, 4)}
        print(f"Price {name} | R2={r2:.4f} | MAE={mae:.2f} INR/qtl | RMSE={rmse:.2f} INR/qtl")
        if r2 > best_r2:
            best_r2 = r2
            best_name = name
            best_pipe = pipe

    assert best_pipe is not None and best_name is not None
    # Recompute baselines on full dataset and refit best pipeline
    full_comm_med = df.groupby("Commodity")["modal_price"].median().to_dict()
    full_dist_comm_med = df.groupby(["district_name", "Commodity"])["modal_price"].median().to_dict()
    full_global_med = float(df["modal_price"].median())
    X_full_aug = X.copy()
    X_full_aug["comm_baseline"] = X_full_aug["Commodity"].map(full_comm_med).fillna(full_global_med)
    X_full_aug["dist_comm_baseline"] = [
        full_dist_comm_med.get((d, c), full_comm_med.get(c, full_global_med))
        for d, c in zip(X_full_aug["district_name"], X_full_aug["Commodity"])
    ]
    best_pipe.fit(X_full_aug, y)

    # Precompute reference stats, market-wise comparison & trend lookup
    commodities = sorted(df["Commodity"].unique().tolist())
    districts = sorted(df["district_name"].unique().tolist())
    district_apmcs = {
        d: sorted(grp["APMC"].unique().tolist())
        for d, grp in df.groupby("district_name")
    }
    commodity_stats = (
        df.groupby("Commodity")[["min_price", "max_price", "modal_price", "arrivals_in_qtl"]]
        .agg({"min_price": "min", "max_price": "max", "modal_price": ["mean", "std"], "arrivals_in_qtl": "median"})
    )
    commodity_stats.columns = ["hist_min", "hist_max", "hist_mean_modal", "hist_std_modal", "median_arrivals"]
    commodity_stats_dict = commodity_stats.fillna(0).to_dict(orient="index")

    apmc_comm_stats = (
        df.groupby(["APMC", "Commodity"])[["min_price", "max_price", "modal_price", "arrivals_in_qtl"]]
        .agg({"min_price": "min", "max_price": "max", "modal_price": ["mean", "std"], "arrivals_in_qtl": "median"})
    )
    apmc_comm_stats.columns = ["hist_min", "hist_max", "hist_mean_modal", "hist_std_modal", "median_arrivals"]
    apmc_comm_stats_dict = apmc_comm_stats.fillna(0).to_dict(orient="index")

    # Monthly historical trend per (Commodity, district_name)
    trend_df = (
        df.groupby(["Commodity", "district_name", "date"])[["min_price", "max_price", "modal_price", "arrivals_in_qtl"]]
        .mean()
        .reset_index()
        .sort_values("date")
    )
    trend_map: dict[tuple[str, str], list[dict]] = {}
    for (comm, dist), grp in trend_df.groupby(["Commodity", "district_name"]):
        trend_map[(str(comm), str(dist))] = [
            {
                "date": str(r["date"]),
                "min_price": round(float(r["min_price"]), 1),
                "max_price": round(float(r["max_price"]), 1),
                "modal_price": round(float(r["modal_price"]), 1),
                "arrivals_qtl": round(float(r["arrivals_in_qtl"]), 1),
            }
            for _, r in grp.tail(24).iterrows()
        ]

    # Market-wise comparison map: Commodity -> list of {apmc, district, avg_modal, min_price, max_price, median_arrivals}
    mkt_comp_df = (
        df.groupby(["Commodity", "district_name", "APMC"])[["min_price", "max_price", "modal_price", "arrivals_in_qtl"]]
        .agg({"min_price": "mean", "max_price": "mean", "modal_price": "mean", "arrivals_in_qtl": "median"})
        .reset_index()
    )
    market_comparison: dict[str, list[dict]] = {}
    for comm, grp in mkt_comp_df.groupby("Commodity"):
        rows = grp.sort_values("modal_price", ascending=False).head(15)
        market_comparison[str(comm)] = [
            {
                "apmc": str(r["APMC"]),
                "district": str(r["district_name"]),
                "avg_modal_price": round(float(r["modal_price"]), 1),
                "avg_min_price": round(float(r["min_price"]), 1),
                "avg_max_price": round(float(r["max_price"]), 1),
                "median_arrivals_qtl": round(float(r["arrivals_in_qtl"]), 1),
            }
            for _, r in rows.iterrows()
        ]

    artifact = {
        "model": best_pipe,
        "best_model_name": best_name,
        "features": features + ["comm_baseline", "dist_comm_baseline"],
        "full_comm_med": full_comm_med,
        "full_dist_comm_med": full_dist_comm_med,
        "full_global_med": full_global_med,
        "commodities": commodities,
        "districts": districts,
        "district_apmcs": district_apmcs,
        "commodity_stats": commodity_stats_dict,
        "apmc_comm_stats": apmc_comm_stats_dict,
        "trend_map": trend_map,
        "market_comparison": market_comparison,
        "date_range": "2014-01 to 2016-12 (Maharashtra APMC CMO dataset)",
        "cleaned_rows": clean_count,
        "raw_rows": raw_count,
        "benchmarks": benchmarks,
    }

    with open(MODEL_PATH, "wb") as f:
        pickle.dump(artifact, f)

    report = {}
    if REPORT_PATH.exists():
        try:
            report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
        except Exception:
            report = {}
    report["market_price_model"] = {
        "dataset": "maharashtra_mandi_prices.csv",
        "raw_rows": raw_count,
        "cleaned_rows": clean_count,
        "selected_model": best_name,
        "target": "modal_price (INR/quintal)",
        "benchmarks": benchmarks,
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Saved {best_name} to {MODEL_PATH} and updated {REPORT_PATH}")


if __name__ == "__main__":
    main()
