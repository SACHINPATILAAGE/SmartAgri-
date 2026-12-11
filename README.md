# KisanYatra — Integrated Smart Digital Agriculture Platform (Maharashtra)

A full-stack **Next.js 14 App Router + FastAPI + Supabase + Open-Meteo + OpenStreetMap** web platform designed for farmers, agricultural workers, equipment owners, and administrators across Maharashtra. *(Dart/Flutter intentionally excluded per updated web stack.)*

---

## Implemented Modules & Endpoints

| Module | Frontend Route | Backend Endpoints / Storage |
| --- | --- | --- |
| **Dashboard & Weather** | `/` | `GET /health` + Open-Meteo live weather |
| **Crop Disease Detection** | `/disease` | `POST /disease` (Harvestify ResNet9, EXIF + CenterCrop + 3-view TTA + Top-3) & `GET /disease/supported` |
| **Crop Recommendation** | `/recommend` | `POST /recommend` (RandomForest + Open-Meteo weather + 12-mo dry-season fallback) |
| **Crop Yield Prediction** | `/yield` | `GET /yield/options`, `POST /yield` (`OneHotEncoder + log1p` + Coconut split, uncertainty & historical avg) |
| **APMC Market Price Prediction** | `/prices` | `GET /prices/options`, `POST /prices/predict` (`ExtraTreesRegressor`, 60,201 MH APMC rows, trends & comparison) |
| **Maharashtra Local Crop DSS** | `/dss` | `GET /dss/locations`, `GET /dss/district-stats`, `POST /dss/recommend` (35 MH districts, map, weighted score) |
| **Equipment Rental & Map** | `/rental`, `/rental/new`, `/rental/[id]` | OpenStreetMap + Haversine GPS distance + verification badges + Supabase `equipment`/`bookings` |
| **Farmer–Worker Connect & Matching** | `/jobs`, `/jobs/mine`, `/workers` | Job posts, applications, nearby skilled worker search & direct work requests |
| **Multilingual Voice & Text Advisory** | `/advise` | `POST /advise` (Gemini + EN/HI/MR cached KVK fallback + Chrome SpeechRecognition/TTS) |
| **Admin Dashboard** | `/admin` | `GET /models/metrics`, equipment verification queue (`Verify`/`Reject`), dataset governance |

---

## Database Setup (`supabase/`)
1. Run `supabase/schema.sql` then `supabase/schema_v2.sql` in the Supabase SQL Editor (creates all relational tables, RLS policies, `equipment-images` bucket, and `dataset_metadata` provenance).
2. Run `supabase/seed.sql` to populate 8 Pune-region equipment listings and 6 Pune-village farm jobs.
3. Add your keys in `backend/.env` (`GEMINI_API_KEY`) and `frontend/.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).

---

## Training & Evaluation (`backend/ml/`)
```powershell
# Retrain Yield model (RandomForest vs HistGradientBoosting)
C:\tmp\smart-verify\venv\Scripts\python.exe backend\ml\train_yield.py

# Retrain Maharashtra APMC Market Price model (RandomForest vs ExtraTrees vs HistGradientBoosting)
C:\tmp\smart-verify\venv\Scripts\python.exe backend\ml\train_price.py
```
Evaluation metrics (`MAE`, `RMSE`, `R²`) are written to `backend/ml/evaluation_report.json` and served live at `GET /models/metrics`.

---

## Run Locally
```powershell
# Terminal 1: FastAPI on port 8000
.\start-backend.ps1

# Terminal 2: Next.js on port 3000
.\start-frontend.ps1
```
Open `http://localhost:3000` in Google Chrome.
