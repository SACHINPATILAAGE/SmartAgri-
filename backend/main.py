"""FastAPI backend for the Smart Agriculture Platform."""
from __future__ import annotations

import io
import json
import os
from pathlib import Path
import pickle
from typing import Any, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import httpx
import numpy as np
import pandas as pd
from PIL import Image, ImageOps
from pydantic import BaseModel, Field
from sklearn.ensemble import RandomForestClassifier
try:
    import torch
    from torchvision import transforms
    from harvestify.model import ResNet9
    TORCH_AVAILABLE = True
except ImportError:
    torch = None  # type: ignore[assignment]
    transforms = None  # type: ignore[assignment]
    ResNet9 = None  # type: ignore[assignment]
    TORCH_AVAILABLE = False

from auth_rbac import init_platform_db, require_roles
from ml.build_remedies import main as build_remedies_json
from routes_platform import router as platform_router

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

DISEASE_CLASSES = [
    "Apple___Apple_scab",
    "Apple___Black_rot",
    "Apple___Cedar_apple_rust",
    "Apple___healthy",
    "Blueberry___healthy",
    "Cherry_(including_sour)___Powdery_mildew",
    "Cherry_(including_sour)___healthy",
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "Corn_(maize)___Common_rust_",
    "Corn_(maize)___Northern_Leaf_Blight",
    "Corn_(maize)___healthy",
    "Grape___Black_rot",
    "Grape___Esca_(Black_Measles)",
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)",
    "Grape___healthy",
    "Orange___Haunglongbing_(Citrus_greening)",
    "Peach___Bacterial_spot",
    "Peach___healthy",
    "Pepper,_bell___Bacterial_spot",
    "Pepper,_bell___healthy",
    "Potato___Early_blight",
    "Potato___Late_blight",
    "Potato___healthy",
    "Raspberry___healthy",
    "Soybean___healthy",
    "Squash___Powdery_mildew",
    "Strawberry___Leaf_scorch",
    "Strawberry___healthy",
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites Two-spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus",
    "Tomato___healthy",
]

IMAGE_TRANSFORM = (
    transforms.Compose(
        [
            transforms.Resize((256, 256)),
            transforms.ToTensor(),
        ]
    )
    if TORCH_AVAILABLE
    else None
)

LANG_NAMES = {
    "en": "English",
    "hi": "Hindi (Devanagari script)",
    "mr": "Marathi (Devanagari script)",
}

CACHED_ADVISORY_FALLBACKS = {
    "en": {
        "whitefly": (
            "For whitefly in cotton: 1) Install 10-12 yellow sticky traps per acre to monitor and trap adults. "
            "2) Avoid excess nitrogen fertilizer and remove weed hosts around bunds. "
            "3) Spray 5% Neem Seed Kernel Extract (NSKE) or Azadirachtin 1500 ppm (3-5 ml/L) in early infestation. "
            "4) If infestation crosses threshold (6-8 adults/leaf), consult your local Krishi Vigyan Kendra (KVK) "
            "for recommended systemic control like Flonicamid or Diafenthiuron."
        ),
        "default": (
            "Check soil moisture and leaf underside before spraying. Prefer integrated pest management: "
            "remove infected leaves, use yellow/blue sticky traps, and apply 5% Neem Seed Kernel Extract (NSKE) "
            "in the morning or evening. Confirm exact chemical dosage with your local Krishi Vigyan Kendra (KVK)."
        ),
    },
    "hi": {
        "whitefly": (
            "कपास में सफेद मक्खी (Whitefly) के नियंत्रण के लिए: 1) प्रति एकड़ 10-12 पीले चिपचिपे ट्रैप (Yellow Sticky Traps) लगाएं। "
            "2) खेत की मेड़ों से खरपतवार हटाएं और अधिक यूरिया न डालें। "
            "3) शुरुआती अवस्था में 5% नीम अर्क (NSKE) या नीम तेल (3-5 मिली/लीटर पानी) का छिड़काव सुबह या शाम को करें। "
            "4) प्रकोप अधिक होने पर स्थानीय कृषि विज्ञान केंद्र (KVK) की सलाह से अनुशंसित कीटनाशक का उपयोग करें।"
        ),
        "default": (
            "फसल सुरक्षा के लिए खेत की नियमित निगरानी करें, प्रभावित पत्तियों को हटाएं और संतुलित खाद व सिंचाई दें। "
            "शुरुआती कीट या रोग नियंत्रण के लिए 5% नीम अर्क (NSKE) का छिड़काव करें। "
            "रासायनिक दवा की सही मात्रा के लिए नजदीकी कृषि विज्ञान केंद्र (KVK) से सलाह लें।"
        ),
    },
    "mr": {
        "whitefly": (
            "कापसावरील पांढऱ्या माशीच्या (Whitefly) नियंत्रणासाठी: 1) एकरी 10-12 पिवळे चिकट सापळे (Yellow Sticky Traps) लावा. "
            "2) बांधावरील तण काढून टाका आणि नत्र खताचा अतिवापर टाळा. "
            "3) सुरुवातीच्या टप्प्यात 5% निंबोळी अर्क किंवा अझाडिरॅक्टिन (3-5 मिली प्रति लिटर पाणी) फवारणी करा. "
            "4) प्रादुर्भाव जास्त असल्यास जवळच्या कृषी विज्ञान केंद्राच्या (KVK) सल्ल्याने शिफारस केलेली फवारणी करा."
        ),
        "default": (
            "पिकाची नियमित पाहणी करा, रोगट पाने वेगळी करा आणि संतुलित खत व पाणी व्यवस्थापन ठेवा. "
            "सुरुवातीच्या कीड नियंत्रणासाठी 5% निंबोळी अर्काची फवारणी सकाळी किंवा संध्याकाळी करा. "
            "रासायनिक औषधांच्या अचूक प्रमाणासाठी जवळच्या कृषी विज्ञान केंद्राचा (KVK) सल्ला घ्या."
        ),
    },
}


class RecommendRequest(BaseModel):
    N: float = Field(..., ge=0, le=300)
    P: float = Field(..., ge=0, le=300)
    K: float = Field(..., ge=0, le=300)
    ph: float = Field(..., ge=0, le=14)
    city: Optional[str] = "Pune"
    lat: Optional[float] = None
    lon: Optional[float] = None
    temperature: Optional[float] = None
    humidity: Optional[float] = None
    rainfall: Optional[float] = None


class YieldRequest(BaseModel):
    state: str
    crop: str
    season: str
    area_ha: float = Field(..., gt=0)


class AdviseRequest(BaseModel):
    question: str = Field(..., min_length=2)
    lang: str = Field(default="en", pattern="^(en|hi|mr)$")


class PricePredictRequest(BaseModel):
    commodity: str
    district: str
    apmc: Optional[str] = None
    month: str = "January"
    year: int = Field(default=2026, ge=2014, le=2035)
    arrivals_qtl: Optional[float] = Field(default=None, ge=0)


class DssRecommendRequest(BaseModel):
    district: str
    taluka: Optional[str] = None
    N: float = Field(default=80, ge=0, le=300)
    P: float = Field(default=40, ge=0, le=300)
    K: float = Field(default=40, ge=0, le=300)
    ph: float = Field(default=6.8, ge=0, le=14)
    soil_type: str = "Black Cotton (Regur)"
    irrigation: str = "Rainfed"
    area_ha: float = Field(default=2.0, gt=0)
    season: str = "Kharif"


app = FastAPI(title="Smart Agriculture Platform API", version="1.0.0")

frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
allowed_origins = list(
    {
        frontend_origin,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(platform_router)


class AppState:
    disease_model: Optional[ResNet9] = None
    remedies: dict[str, str] = {}
    crop_model: Optional[RandomForestClassifier] = None
    yield_artifact: Optional[dict[str, Any]] = None
    yield_fallback_df: Optional[pd.DataFrame] = None
    price_artifact: Optional[dict[str, Any]] = None
    mh_locations: dict[str, Any] = {}
    mh_district_df: Optional[pd.DataFrame] = None
    eval_report: dict[str, Any] = {}


state_store = AppState()


def load_disease_assets() -> None:
    remedies_path = ROOT / "data" / "remedies.json"
    if not remedies_path.exists():
        build_remedies_json()
    state_store.remedies = json.loads(remedies_path.read_text(encoding="utf-8"))

    if not TORCH_AVAILABLE:
        state_store.disease_model = None
        return

    model_path = ROOT / "harvestify" / "plant_disease_model.pth"
    model = ResNet9(3, len(DISEASE_CLASSES))
    model.load_state_dict(torch.load(model_path, map_location=torch.device("cpu"), weights_only=True))
    model.eval()
    state_store.disease_model = model


def train_crop_recommender() -> None:
    csv_path = ROOT / "data" / "crop_recommendation.csv"
    df = pd.read_csv(csv_path)
    feature_cols = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
    X = df[feature_cols].to_numpy(dtype=float)
    y = df["label"].astype(str).to_numpy()

    clf = RandomForestClassifier(n_estimators=100, random_state=42, n_jobs=-1)
    clf.fit(X, y)
    state_store.crop_model = clf


def load_yield_assets() -> None:
    pkl_path = ROOT / "ml" / "yield.pkl"
    if pkl_path.exists():
        with open(pkl_path, "rb") as f:
            state_store.yield_artifact = pickle.load(f)
    else:
        csv_path = ROOT / "data" / "crop_yield.csv"
        if csv_path.exists():
            df = pd.read_csv(csv_path)
            for col in ["State", "Crop", "Season"]:
                df[col] = df[col].astype(str).str.strip()
            state_store.yield_fallback_df = df


def load_price_and_dss_assets() -> None:
    price_pkl = ROOT / "ml" / "price.pkl"
    if price_pkl.exists():
        with open(price_pkl, "rb") as f:
            state_store.price_artifact = pickle.load(f)

    loc_path = ROOT / "data" / "maharashtra_locations.json"
    if loc_path.exists():
        state_store.mh_locations = json.loads(loc_path.read_text(encoding="utf-8"))

    mh_csv = ROOT / "data" / "maharashtra_district_yield.csv"
    if mh_csv.exists():
        df_mh = pd.read_csv(mh_csv)
        for col in ["District_Name", "Season", "Crop"]:
            df_mh[col] = df_mh[col].astype(str).str.strip()
        state_store.mh_district_df = df_mh

    rep_path = ROOT / "ml" / "evaluation_report.json"
    if rep_path.exists():
        state_store.eval_report = json.loads(rep_path.read_text(encoding="utf-8"))


@app.on_event("startup")
def on_startup() -> None:
    init_platform_db()
    load_disease_assets()
    train_crop_recommender()
    load_yield_assets()
    load_price_and_dss_assets()


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "models": {
            "disease": state_store.disease_model is not None,
            "recommend": state_store.crop_model is not None,
            "yield": state_store.yield_artifact is not None,
            "price": state_store.price_artifact is not None,
            "dss": state_store.mh_district_df is not None,
        },
    }


@app.get("/disease/supported")
def get_supported_disease_classes(
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    supported_crops = sorted({parse_disease_label(c)[0] for c in DISEASE_CLASSES})
    return {
        "supported_classes_count": len(DISEASE_CLASSES),
        "supported_crops": supported_crops,
        "unsupported_maharashtra_crops": [
            "Cotton",
            "Sugarcane",
            "Rice",
            "Onion",
            "Chilli",
            "Banana",
            "Groundnut",
            "Soybean (diseased classes — only healthy Soybean is in PlantVillage 38-class weights)",
        ],
        "disclaimer": (
            "The current ResNet9 CNN detects only the 38 PlantVillage classes listed above. "
            "Do not rely on it for unsupported crops."
        ),
    }


def parse_disease_label(raw_label: str) -> tuple[str, str]:
    if "___" in raw_label:
        crop_part, disease_part = raw_label.split("___", 1)
    else:
        crop_part, disease_part = raw_label, "Unknown"
    crop_clean = crop_part.replace("_", " ").replace(",", "").strip()
    disease_clean = disease_part.replace("_", " ").strip()
    if disease_clean.lower() == "healthy":
        disease_clean = "Healthy"
    return crop_clean, disease_clean


def build_tta_batch(image: Image.Image) -> Any:
    """Create 3 aspect-preserved views (center, h-flip, 88% crop) for more accurate CNN inference."""
    image = ImageOps.exif_transpose(image).convert("RGB")
    w, h = image.size
    side = min(w, h)
    # 1. Center square crop
    left = (w - side) // 2
    top = (h - side) // 2
    sq = image.crop((left, top, left + side, top + side))

    # 2. Horizontal flip
    sq_flip = sq.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

    # 3. Tighter 88% center crop (focuses on leaf blade, reduces edge background clutter)
    inner = max(32, int(side * 0.88))
    ileft = (side - inner) // 2
    itop = (side - inner) // 2
    sq_zoom = sq.crop((ileft, itop, ileft + inner, itop + inner))

    tensors = [IMAGE_TRANSFORM(view) for view in (sq, sq_flip, sq_zoom)]
    return torch.stack(tensors, dim=0)


@app.post("/disease")
async def predict_disease(
    file: UploadFile = File(...),
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    if state_store.disease_model is None or not TORCH_AVAILABLE:
        raise HTTPException(status_code=503, detail="Disease model not loaded")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty file uploaded")

    try:
        image = Image.open(io.BytesIO(raw_bytes))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {exc}") from exc

    batch = build_tta_batch(image)
    with torch.no_grad():
        logits = state_store.disease_model(batch)
        probs_per_view = torch.softmax(logits, dim=1)
        probs = probs_per_view.mean(dim=0)

    top_vals, top_idxs = torch.topk(probs, k=3)
    top_predictions = []
    for val, idx in zip(top_vals.tolist(), top_idxs.tolist()):
        lbl = DISEASE_CLASSES[int(idx)]
        c_name, d_name = parse_disease_label(lbl)
        top_predictions.append(
            {
                "raw_label": lbl,
                "crop": c_name,
                "disease": d_name,
                "confidence": round(float(val), 4),
                "confidence_percent": round(float(val) * 100, 2),
            }
        )

    best = top_predictions[0]
    remedy = state_store.remedies.get(
        best["raw_label"],
        "Consult a local agricultural extension officer for detailed diagnosis and treatment.",
    )

    return {
        "raw_label": best["raw_label"],
        "crop": best["crop"],
        "disease": best["disease"],
        "confidence": best["confidence"],
        "confidence_percent": best["confidence_percent"],
        "is_healthy": best["disease"].lower() == "healthy",
        "remedy": remedy,
        "top_predictions": top_predictions,
    }


async def fetch_open_meteo_weather(
    city: Optional[str], lat: Optional[float], lon: Optional[float]
) -> dict[str, Any]:
    resolved_city = (city or "Pune").strip()
    async with httpx.AsyncClient(timeout=12.0) as client:
        if lat is None or lon is None:
            geo_resp = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": resolved_city, "count": 1, "language": "en", "format": "json"},
            )
            geo_resp.raise_for_status()
            geo_data = geo_resp.json()
            results = geo_data.get("results") or []
            if not results:
                raise HTTPException(status_code=404, detail=f"City '{resolved_city}' not found")
            top = results[0]
            lat = float(top["latitude"])
            lon = float(top["longitude"])
            resolved_city = f"{top.get('name', resolved_city)}, {top.get('admin1', top.get('country', ''))}".strip(", ")

        weather_resp = await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "current": "temperature_2m,relative_humidity_2m",
                "daily": "precipitation_sum",
                "past_days": 30,
                "forecast_days": 1,
                "timezone": "auto",
            },
        )
        weather_resp.raise_for_status()
        w_data = weather_resp.json()

    current = w_data.get("current", {})
    temperature = float(current.get("temperature_2m", 26.0))
    humidity = float(current.get("relative_humidity_2m", 65.0))
    daily_rain = (w_data.get("daily") or {}).get("precipitation_sum") or []
    rainfall_30d = float(sum(x for x in daily_rain if x is not None))
    rainfall_basis = "30-day observed"

    # crop_recommendation.csv was trained on seasonal rainfall >= 20 mm (mean ~103 mm).
    # During dry months (< 20 mm in past 30 days), pull 12-month avg monthly rainfall from Open-Meteo Archive.
    if rainfall_30d < 20.0:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                arch = await client.get(
                    "https://archive-api.open-meteo.com/v1/archive",
                    params={
                        "latitude": lat,
                        "longitude": lon,
                        "start_date": "2025-01-01",
                        "end_date": "2025-12-31",
                        "daily": "precipitation_sum",
                    },
                )
                if arch.status_code == 200:
                    a_daily = (arch.json().get("daily") or {}).get("precipitation_sum") or []
                    valid = [x for x in a_daily if x is not None]
                    if valid:
                        monthly_avg = sum(valid) / 12.0
                        if monthly_avg >= 20.0:
                            rainfall_30d = monthly_avg
                            rainfall_basis = "12-mo avg monthly (dry-season adjustment)"
        except Exception:
            pass

    return {
        "city": resolved_city,
        "latitude": round(lat, 4),
        "longitude": round(lon, 4),
        "temperature": round(temperature, 2),
        "humidity": round(humidity, 2),
        "rainfall": round(rainfall_30d, 2),
        "rainfall_basis": rainfall_basis,
    }


@app.post("/recommend")
async def recommend_crop(
    payload: RecommendRequest,
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    if state_store.crop_model is None:
        raise HTTPException(status_code=503, detail="Crop recommendation model not loaded")

    weather_source = "open-meteo"
    try:
        weather = await fetch_open_meteo_weather(payload.city, payload.lat, payload.lon)
    except HTTPException:
        raise
    except Exception:
        weather_source = "fallback"
        weather = {
            "city": payload.city or "Pune",
            "latitude": payload.lat or 18.5204,
            "longitude": payload.lon or 73.8567,
            "temperature": 26.5,
            "humidity": 68.0,
            "rainfall": 103.5,
            "rainfall_basis": "regional baseline",
        }

    if payload.temperature is not None:
        weather["temperature"] = round(float(payload.temperature), 2)
    if payload.humidity is not None:
        weather["humidity"] = round(float(payload.humidity), 2)
    if payload.rainfall is not None:
        weather["rainfall"] = round(float(payload.rainfall), 2)
        weather["rainfall_basis"] = "user override"

    features = np.array(
        [
            [
                payload.N,
                payload.P,
                payload.K,
                weather["temperature"],
                weather["humidity"],
                payload.ph,
                weather["rainfall"],
            ]
        ],
        dtype=float,
    )

    probs = state_store.crop_model.predict_proba(features)[0]
    classes = state_store.crop_model.classes_
    top_indices = np.argsort(probs)[::-1][:3]

    recommendations = [
        {
            "crop": str(classes[idx]),
            "probability": round(float(probs[idx]), 4),
            "probability_percent": round(float(probs[idx]) * 100, 1),
        }
        for idx in top_indices
    ]

    return {
        "recommendations": recommendations,
        "weather_used": {**weather, "source": weather_source},
        "soil_input": {
            "N": payload.N,
            "P": payload.P,
            "K": payload.K,
            "ph": payload.ph,
        },
    }


@app.get("/yield/options")
def get_yield_options(
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    art = state_store.yield_artifact
    if art is not None:
        return {
            "states": art["states"],
            "crops": art["crops"],
            "seasons": art["seasons"],
            "state_crops": art["state_crops"],
        }

    df = state_store.yield_fallback_df
    if df is not None:
        return {
            "states": sorted(df["State"].unique().tolist()),
            "crops": sorted(df["Crop"].unique().tolist()),
            "seasons": sorted(df["Season"].unique().tolist()),
            "state_crops": {
                s: sorted(g["Crop"].unique().tolist()) for s, g in df.groupby("State")
            },
        }

    raise HTTPException(status_code=503, detail="Yield dataset not available")


@app.post("/yield")
def predict_yield(
    payload: YieldRequest,
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    state_name = payload.state.strip()
    crop_name = payload.crop.strip()
    season_name = payload.season.strip()
    area_ha = float(payload.area_ha)

    art = state_store.yield_artifact
    if art is not None:
        means = (
            art["state_crop_means"].get((state_name, crop_name))
            or art["crop_means"].get(crop_name)
            or art["state_means"].get(state_name)
            or art["global_means"]
        )
        rainfall = float(means["Annual_Rainfall"])
        fertilizer = float(means["Fertilizer"])
        pesticide = float(means["Pesticide"])
        # Use state+crop average Area for the model's regional input feature if user enters small farm area,
        # OR pass user's area? In Kaggle's state-level dataset, Area is total state area while Yield is tonnes/ha.
        # Let's check: passing the state+crop average Area keeps the tree in-distribution for Yield/ha,
        # and then we multiply predicted Yield/ha by user's area_ha for total_production_tonnes.
        ref_area = float(means.get("Area", area_ha))

        row_df = pd.DataFrame(
            [
                {
                    "State": state_name,
                    "Crop": crop_name,
                    "Season": season_name,
                    "Area": ref_area,
                    "Annual_Rainfall": rainfall,
                    "Fertilizer": fertilizer,
                    "Pesticide": pesticide,
                }
            ]
        )
        if "std_model" in art:
            model = art["coco_model"] if crop_name == "Coconut" else art["std_model"]
            predicted_yield = float(model.predict(row_df)[0])
        else:
            cat_df = pd.DataFrame([[state_name, crop_name, season_name]], columns=art["cat_cols"])
            X_cat = art["encoder"].transform(cat_df)
            X_num = np.array([[ref_area, rainfall, fertilizer, pesticide]], dtype=float)
            X = np.hstack([X_cat, X_num])
            predicted_yield = float(art["model"].predict(X)[0])
        predicted_yield = max(0.0, predicted_yield)

        uncertainty_std = None
        if crop_name != "Coconut" and "rf_uncertainty_model" in art:
            try:
                rf_pipe = art["rf_uncertainty_model"]
                X_t = rf_pipe.named_steps["pre"].transform(row_df)
                trees = rf_pipe.named_steps["reg"].regressor_.estimators_
                tree_preds = np.expm1(np.array([t.predict(X_t)[0] for t in trees]))
                uncertainty_std = round(float(np.std(tree_preds)), 3)
            except Exception:
                uncertainty_std = None

        hist_avg = float(means.get("Yield", predicted_yield))
        return {
            "state": state_name,
            "crop": crop_name,
            "season": season_name,
            "area_ha": area_ha,
            "predicted_yield_per_ha": round(predicted_yield, 3),
            "total_production_tonnes": round(predicted_yield * area_ha, 3),
            "historical_avg_yield": round(hist_avg, 3),
            "uncertainty_std": uncertainty_std,
            "model_used": art.get("selected_model_name", "RandomForestRegressor"),
            "unit": "nuts/ha" if crop_name == "Coconut" else "tonnes/ha",
            "is_fallback": False,
            "assumptions": {
                "annual_rainfall_mm": round(rainfall, 1),
                "avg_state_fertilizer_kg": round(fertilizer, 1),
                "avg_state_pesticide_kg": round(pesticide, 1),
            },
        }

    # Fallback: state + crop average yield directly from CSV
    df = state_store.yield_fallback_df
    if df is None:
        raise HTTPException(status_code=503, detail="Yield model and dataset not available")

    sub = df[(df["State"] == state_name) & (df["Crop"] == crop_name)]
    if sub.empty:
        sub = df[df["Crop"] == crop_name]
    if sub.empty:
        sub = df
    avg_yield = float(sub["Yield"].mean())
    return {
        "state": state_name,
        "crop": crop_name,
        "season": season_name,
        "area_ha": area_ha,
        "predicted_yield_per_ha": round(avg_yield, 3),
        "total_production_tonnes": round(avg_yield * area_ha, 3),
        "unit": "tonnes/ha",
        "is_fallback": True,
        "assumptions": {
            "annual_rainfall_mm": round(float(sub["Annual_Rainfall"].mean()), 1),
            "avg_state_fertilizer_kg": round(float(sub["Fertilizer"].mean()), 1),
            "avg_state_pesticide_kg": round(float(sub["Pesticide"].mean()), 1),
        },
    }


def get_cached_advice(question: str, lang: str) -> str:
    q_lower = question.lower()
    lang_map = CACHED_ADVISORY_FALLBACKS.get(lang, CACHED_ADVISORY_FALLBACKS["en"])
    if any(k in q_lower for k in ("whitefly", "सफेद", "पांढर", "पांढरी", "cotton", "कपास", "कापूस")):
        return lang_map["whitefly"]
    return lang_map["default"]


@app.post("/advise")
def advise_farmer(
    payload: AdviseRequest,
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    lang_label = LANG_NAMES.get(payload.lang, "English")

    if api_key and not api_key.startswith("your_"):
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=api_key)
            system_instruction = (
                f"You are a helpful Indian agriculture expert (Krishi Vigyan Kendra advisor). "
                f"Answer the farmer's question in {lang_label} in under 120 words. "
                f"Be practical, clear, and polite. Include safe organic/cultural practices first, "
                f"and remind them to confirm chemical dosages with a local KVK or agriculture officer."
            )
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=payload.question,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.4,
                    max_output_tokens=300,
                ),
            )
            answer_text = (response.text or "").strip()
            if answer_text:
                return {
                    "answer": answer_text,
                    "lang": payload.lang,
                    "fallback": False,
                }
        except Exception:
            pass

    return {
        "answer": get_cached_advice(payload.question, payload.lang),
        "lang": payload.lang,
        "fallback": True,
    }


MONTH_NUM_MAP = {
    "january": 1, "february": 2, "march": 3, "april": 4,
    "may": 5, "june": 6, "july": 7, "august": 8,
    "september": 9, "october": 10, "november": 11, "december": 12,
}


@app.get("/prices/options")
def get_price_options(
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    art = state_store.price_artifact
    if art is None:
        raise HTTPException(status_code=503, detail="Market price model not loaded")
    return {
        "commodities": art["commodities"],
        "districts": art["districts"],
        "district_apmcs": art["district_apmcs"],
        "months": [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December",
        ],
        "date_range": art["date_range"],
        "model_used": art["best_model_name"],
    }


@app.post("/prices/predict")
def predict_market_price(
    payload: PricePredictRequest,
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    art = state_store.price_artifact
    if art is None:
        raise HTTPException(status_code=503, detail="Market price model not loaded")

    comm = payload.commodity.strip()
    dist = payload.district.strip()
    apmcs = art["district_apmcs"].get(dist) or []
    apmc = (payload.apmc or (apmcs[0] if apmcs else dist)).strip()

    m_num = MONTH_NUM_MAP.get(payload.month.strip().lower(), 1)
    season = "Kharif" if m_num in (6, 7, 8, 9, 10) else ("Rabi" if m_num in (11, 12, 1, 2) else "Summer")

    stats = (
        art["apmc_comm_stats"].get((apmc, comm))
        or art["commodity_stats"].get(comm)
        or {"hist_min": 1200.0, "hist_max": 3500.0, "hist_mean_modal": 2200.0, "hist_std_modal": 350.0, "median_arrivals": 200.0}
    )
    arrivals = float(payload.arrivals_qtl if payload.arrivals_qtl is not None else stats.get("median_arrivals", 200.0))

    comm_base = art["full_comm_med"].get(comm, art["full_global_med"])
    dist_comm_base = art["full_dist_comm_med"].get((dist, comm), comm_base)

    row = pd.DataFrame(
        [
            {
                "Commodity": comm,
                "district_name": dist,
                "APMC": apmc,
                "season": season,
                "Year": payload.year,
                "month_num": m_num,
                "month_sin": float(np.sin(2 * np.pi * m_num / 12.0)),
                "month_cos": float(np.cos(2 * np.pi * m_num / 12.0)),
                "arrivals_in_qtl": arrivals,
                "log_arrivals": float(np.log1p(max(0.0, arrivals))),
                "comm_baseline": float(comm_base),
                "dist_comm_baseline": float(dist_comm_base),
            }
        ]
    )

    pred_modal = float(max(0.0, art["model"].predict(row)[0]))
    hist_std = float(stats.get("hist_std_modal", 0.0))
    uncertainty = round(hist_std if hist_std > 0 else pred_modal * 0.12, 1)

    trend = art["trend_map"].get((comm, dist), [])
    if not trend:
        # fallback to any district trend for that commodity
        for (c_k, _), series in art["trend_map"].items():
            if c_k == comm:
                trend = series
                break

    comparison = art["market_comparison"].get(comm, [])

    return {
        "commodity": comm,
        "district": dist,
        "apmc": apmc,
        "month": payload.month,
        "year": payload.year,
        "season": season,
        "arrivals_qtl": round(arrivals, 1),
        "expected_modal_price": round(pred_modal, 2),
        "unit": "INR/quintal",
        "uncertainty_inr": uncertainty,
        "historical_summary": {
            "hist_min_price": round(float(stats.get("hist_min", 0)), 1),
            "hist_max_price": round(float(stats.get("hist_max", 0)), 1),
            "hist_mean_modal": round(float(stats.get("hist_mean_modal", 0)), 1),
        },
        "historical_trend": trend,
        "market_comparison": comparison,
        "model_used": art["best_model_name"],
        "data_coverage_note": (
            f"Trained on {art['cleaned_rows']} cleaned Maharashtra APMC CMO records ({art['date_range']}). "
            "Future-year forecasts project learned seasonal, APMC, and arrival relationships."
        ),
    }


@app.get("/public/locations")
def get_public_locations() -> dict[str, Any]:
    return state_store.mh_locations or {"state": "Maharashtra", "districts": {}}


@app.get("/dss/locations")
def get_dss_locations(
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    return state_store.mh_locations or {"state": "Maharashtra", "districts": {}}


@app.get("/dss/district-stats")
def get_district_stats(
    district: str = "PUNE",
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    df = state_store.mh_district_df
    if df is None:
        raise HTTPException(status_code=503, detail="Maharashtra district dataset not loaded")
    d_key = district.strip().upper()
    sub = df[df["District_Name"].str.upper() == d_key]
    if sub.empty:
        raise HTTPException(status_code=404, detail=f"No historical records for district '{district}'")

    crop_agg = (
        sub.groupby("Crop")[["Area", "Production", "Yield"]]
        .agg({"Area": "sum", "Production": "sum", "Yield": "mean"})
        .reset_index()
        .sort_values("Area", ascending=False)
    )
    top_crops = [
        {
            "crop": str(r["Crop"]),
            "total_area_ha": round(float(r["Area"]), 1),
            "total_production_tonnes": round(float(r["Production"]), 1),
            "avg_yield_tonnes_per_ha": round(float(r["Yield"]), 3),
        }
        for _, r in crop_agg.head(12).iterrows()
    ]

    season_agg = (
        sub.groupby("Season")["Area"]
        .sum()
        .reset_index()
        .sort_values("Area", ascending=False)
    )
    seasons = [
        {"season": str(r["Season"]), "total_area_ha": round(float(r["Area"]), 1)}
        for _, r in season_agg.iterrows()
    ]

    year_agg = (
        sub.groupby("Crop_Year")[["Area", "Production"]]
        .sum()
        .reset_index()
        .sort_values("Crop_Year")
    )
    yearly_trend = [
        {
            "year": int(r["Crop_Year"]),
            "total_area_ha": round(float(r["Area"]), 1),
            "total_production_tonnes": round(float(r["Production"]), 1),
        }
        for _, r in year_agg.iterrows()
    ]

    loc_info = (state_store.mh_locations.get("districts") or {}).get(d_key, {})
    return {
        "district": d_key,
        "coordinates": {"lat": loc_info.get("lat"), "lon": loc_info.get("lon")},
        "talukas": loc_info.get("talukas", []),
        "record_count": int(len(sub)),
        "year_range": f"{int(sub['Crop_Year'].min())}-{int(sub['Crop_Year'].max())}",
        "top_crops": top_crops,
        "season_distribution": seasons,
        "yearly_trend": yearly_trend,
        "data_note": (
            "Real district-level records (1997-2014). Taluka and village-level historical crop records "
            "are not available in this dataset and are not fabricated."
        ),
    }


CROP_PRICE_NAME_MAP = {
    "rice": "Paddy-Unhusked",
    "maize": "Maize",
    "chickpea": "Gram",
    "kidneybeans": "Rajma",
    "pigeonpeas": "Pigeon Pea (Tur)",
    "mothbeans": "Matki",
    "mungbean": "Green Gram",
    "blackgram": "Black Gram",
    "lentil": "Masoor",
    "pomegranate": "Pomegranate",
    "banana": "Banana",
    "mango": "Mango",
    "grapes": "Grapes",
    "watermelon": "Water Melon",
    "muskmelon": "Musk Melon",
    "apple": "Apple",
    "orange": "Orange",
    "papaya": "Papaya",
    "coconut": "Coconut",
    "cotton": "Cotton",
    "jute": "Jute",
    "coffee": "Coffee",
}

CROP_HIST_NAME_MAP = {
    "rice": "Rice",
    "maize": "Maize",
    "chickpea": "Gram",
    "pigeonpeas": "Arhar/Tur",
    "mungbean": "Moong(Green Gram)",
    "blackgram": "Urad",
    "banana": "Banana",
    "mango": "Mango",
    "grapes": "Grapes",
    "cotton": "Cotton(lint)",
}


@app.post("/dss/recommend")
async def dss_recommend(
    payload: DssRecommendRequest,
    _: dict[str, Any] = Depends(require_roles("farmer", "admin")),
) -> dict[str, Any]:
    if state_store.crop_model is None:
        raise HTTPException(status_code=503, detail="Crop recommendation model not loaded")

    d_key = payload.district.strip().upper()
    loc_info = (state_store.mh_locations.get("districts") or {}).get(d_key)
    lat = loc_info["lat"] if loc_info else 18.5204
    lon = loc_info["lon"] if loc_info else 73.8567

    weather_source = "open-meteo"
    try:
        weather = await fetch_open_meteo_weather(d_key.title(), lat, lon)
    except Exception:
        weather_source = "fallback"
        weather = {
            "city": d_key.title(),
            "latitude": lat,
            "longitude": lon,
            "temperature": 26.5,
            "humidity": 65.0,
            "rainfall": 103.5,
            "rainfall_basis": "regional baseline",
        }

    # Run ML soil+weather suitability
    X = np.array(
        [[payload.N, payload.P, payload.K, weather["temperature"], weather["humidity"], payload.ph, weather["rainfall"]]],
        dtype=float,
    )
    probs = state_store.crop_model.predict_proba(X)[0]
    classes = state_store.crop_model.classes_
    top_idx = np.argsort(probs)[::-1][:6]

    df_mh = state_store.mh_district_df
    dist_sub = df_mh[df_mh["District_Name"].str.upper() == d_key] if df_mh is not None else pd.DataFrame()
    total_dist_area = float(dist_sub["Area"].sum()) if not dist_sub.empty else 1.0

    price_art = state_store.price_artifact
    scored_crops = []
    for idx in top_idx:
        crop_key = str(classes[idx])
        ml_prob = float(probs[idx])  # 0..1
        soil_weather_score = round(min(100.0, ml_prob * 100.0 * 1.35 + 20.0), 1)

        # Irrigation & soil compatibility adjustment
        irrig_score = 85.0 if payload.irrigation.lower() != "rainfed" else (
            55.0 if crop_key in ("rice", "banana", "grapes", "sugarcane") else 80.0
        )

        # Historical district prevalence & yield
        hist_crop_name = CROP_HIST_NAME_MAP.get(crop_key.lower(), crop_key.title())
        hist_yield = None
        hist_share = 0.0
        if not dist_sub.empty:
            c_rows = dist_sub[dist_sub["Crop"].str.lower() == hist_crop_name.lower()]
            if not c_rows.empty:
                hist_yield = round(float(c_rows["Yield"].mean()), 3)
                hist_share = float(c_rows["Area"].sum()) / max(1.0, total_dist_area)
        historical_score = round(min(100.0, 40.0 + hist_share * 450.0), 1) if hist_yield is not None else 35.0

        # Market price lookup
        price_comm = CROP_PRICE_NAME_MAP.get(crop_key.lower(), crop_key.title())
        expected_price = None
        if price_art is not None:
            st = price_art["commodity_stats"].get(price_comm)
            if st:
                expected_price = round(float(st["hist_mean_modal"]), 1)
        market_score = round(min(100.0, 50.0 + (expected_price / 150.0)), 1) if expected_price else 50.0

        # Transparent weighted score: 45% Soil/Weather ML + 20% Irrigation + 20% District History + 15% Market Price
        total_score = round(
            0.45 * soil_weather_score
            + 0.20 * irrig_score
            + 0.20 * historical_score
            + 0.15 * market_score,
            1,
        )

        scored_crops.append(
            {
                "crop": crop_key,
                "total_score": total_score,
                "breakdown": {
                    "soil_weather_score": soil_weather_score,
                    "irrigation_compatibility": irrig_score,
                    "historical_district_score": historical_score,
                    "market_score": market_score,
                },
                "ml_probability_percent": round(ml_prob * 100, 1),
                "district_avg_yield_t_ha": hist_yield,
                "avg_mandi_price_inr_qtl": expected_price,
                "price_commodity_matched": price_comm if expected_price else None,
            }
        )

    scored_crops.sort(key=lambda r: r["total_score"], reverse=True)

    return {
        "district": d_key,
        "taluka": payload.taluka,
        "season": payload.season,
        "soil_type": payload.soil_type,
        "irrigation": payload.irrigation,
        "area_ha": payload.area_ha,
        "weather_used": {**weather, "source": weather_source},
        "scoring_weights": {
            "soil_weather_ml": "45%",
            "irrigation_compatibility": "20%",
            "historical_district_prevalence": "20%",
            "apmc_market_price": "15%",
        },
        "recommendations": scored_crops[:4],
        "data_coverage_note": (
            "District historical yields come from 1997-2014 records; taluka/village yield records are unavailable. "
            "Market prices reflect 2014-2016 Maharashtra APMC CMO averages."
        ),
    }


@app.get("/models/metrics")
def get_model_metrics(
    _: dict[str, Any] = Depends(require_roles("admin")),
) -> dict[str, Any]:
    return {
        "evaluation_report": state_store.eval_report,
        "models_loaded": {
            "disease_resnet9": state_store.disease_model is not None,
            "crop_recommender_rf": state_store.crop_model is not None,
            "yield_regressor": state_store.yield_artifact is not None,
            "market_price_regressor": state_store.price_artifact is not None,
            "maharashtra_dss": state_store.mh_district_df is not None,
        },
        "datasets": [
            {"key": "harvestify_plant_disease", "records": 38, "coverage": "38 PlantVillage classes (14 crops)"},
            {"key": "harvestify_crop_rec", "records": 2200, "coverage": "22 crops (N, P, K, temp, humidity, pH, rainfall)"},
            {"key": "kaggle_indian_crop_yield", "records": 19689, "coverage": "30 Indian States, 55 crops (1997-2020)"},
            {"key": "maharashtra_district_yield", "records": 12496, "coverage": "35 Maharashtra Districts, 34 crops (1997-2014)"},
            {"key": "maharashtra_apmc_cmo", "records": 60201, "coverage": "33 MH Districts, 349 APMCs, 352 commodities (2014-2016)"},
        ],
    }

