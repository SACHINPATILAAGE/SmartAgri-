"use client";

import { useEffect, useState } from "react";
import { Compass, Info, CloudSun } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useLocation } from "@/context/LocationContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import MaharashtraMap from "@/components/MaharashtraMap";
import { SimpleBarList, SimpleLineChart } from "@/components/SimpleCharts";
import { PageHeader, ErrorState, LoadingState } from "@/components/ui/Primitives";

interface DistrictEntry {
  lat: number;
  lon: number;
  talukas: string[];
}

interface LocationsPayload {
  state: string;
  note: string;
  districts: Record<string, DistrictEntry>;
}

interface DistrictStats {
  district: string;
  coordinates: { lat: number; lon: number };
  talukas: string[];
  record_count: number;
  year_range: string;
  top_crops: {
    crop: string;
    total_area_ha: number;
    total_production_tonnes: number;
    avg_yield_tonnes_per_ha: number;
  }[];
  season_distribution: { season: string; total_area_ha: number }[];
  yearly_trend: { year: number; total_area_ha: number; total_production_tonnes: number }[];
  data_note: string;
}

interface DssRecommendResponse {
  district: string;
  taluka?: string;
  season: string;
  soil_type: string;
  irrigation: string;
  area_ha: number;
  weather_used: {
    city: string;
    temperature: number;
    humidity: number;
    rainfall: number;
    rainfall_basis?: string;
    source: string;
  };
  scoring_weights: Record<string, string>;
  recommendations: {
    crop: string;
    total_score: number;
    breakdown: {
      soil_weather_score: number;
      irrigation_compatibility: number;
      historical_district_score: number;
      market_score: number;
    };
    ml_probability_percent: number;
    district_avg_yield_t_ha: number | null;
    avg_mandi_price_inr_qtl: number | null;
    price_commodity_matched: string | null;
  }[];
  data_coverage_note: string;
}

function DssInner() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { district: sharedDistrict, taluka: sharedTaluka, setLocation } = useLocation();
  const [locations, setLocations] = useState<LocationsPayload | null>(null);
  const [district, setDistrict] = useState(sharedDistrict || "PUNE");
  const [taluka, setTaluka] = useState(sharedTaluka || "Baramati");
  const [village, setVillage] = useState(user?.village || "");
  const [soilType, setSoilType] = useState(user?.soilType || "Black Cotton (Regur)");
  const [irrigation, setIrrigation] = useState(user?.irrigationType || "Irrigated");
  const [season, setSeason] = useState("Kharif");
  const [nVal, setNVal] = useState("90");
  const [pVal, setPVal] = useState("42");
  const [kVal, setKVal] = useState("43");
  const [phVal, setPhVal] = useState("6.8");
  const [areaHa, setAreaHa] = useState(String(user?.landAreaHa || "2"));

  const [stats, setStats] = useState<DistrictStats | null>(null);
  const [dssResult, setDssResult] = useState<DssRecommendResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch("/dss/locations")
      .then((r) => r.json())
      .then((data: LocationsPayload) => {
        setLocations(data);
        const firstD = data.districts["PUNE"]
          ? "PUNE"
          : Object.keys(data.districts)[0] || "PUNE";
        setDistrict(firstD);
        const firstT = data.districts[firstD]?.talukas?.[0] || "";
        setTaluka(firstT);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!district) return;
    apiFetch(`/dss/district-stats?district=${encodeURIComponent(district)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DistrictStats | null) => {
        if (data) setStats(data);
      })
      .catch(() => {});
  }, [district]);

  const districtKeys = Object.keys(locations?.districts || {}).sort();
  const talukaList = locations?.districts?.[district]?.talukas || [];

  const handleDistrictChange = (nextD: string) => {
    setDistrict(nextD);
    const nextT = locations?.districts?.[nextD]?.talukas?.[0] || "";
    setTaluka(nextT);
    setLocation({ district: nextD, taluka: nextT });
    setDssResult(null);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/dss/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district,
          taluka,
          N: Number(nVal),
          P: Number(pVal),
          K: Number(kVal),
          ph: Number(phVal),
          soil_type: soilType,
          irrigation,
          area_ha: Number(areaHa),
          season,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Server error (${res.status})`);
      }
      const data = (await res.json()) as DssRecommendResponse;
      setDssResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  const activeCoords = locations?.districts?.[district] || { lat: 18.5204, lon: 73.8567 };

  const districtMarkers = districtKeys.slice(0, 12).map((d) => ({
    id: d,
    title: d,
    subtitle: `${locations?.districts[d]?.talukas?.slice(0, 2).join(", ") || "Maharashtra"}`,
    lat: locations?.districts[d]?.lat ?? 18.52,
    lon: locations?.districts[d]?.lon ?? 73.85,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        category="Market & Insights"
        title={t.tiles.dssTitle}
        subtitle="Maharashtra → District → Taluka → Village Hierarchy · Multi-Factor Crop Suitability"
        icon={Compass}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: "Market & Insights" }, { label: t.nav.dss }]}
      />

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            {locations?.note ||
              "Historical crop records are verified at District level (1997-2014). Taluka/Village-level crop yield records are unavailable and are never fabricated."}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Form */}
          <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  District
                </label>
                <select
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {districtKeys.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Taluka
                </label>
                <select
                  value={taluka}
                  onChange={(e) => setTaluka(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {talukaList.map((tk) => (
                    <option key={tk} value={tk}>
                      {tk}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Village (Optional)
                </label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Enter village"
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Soil Type
                </label>
                <select
                  value={soilType}
                  onChange={(e) => setSoilType(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  <option>Black Cotton (Regur)</option>
                  <option>Red Lateritic</option>
                  <option>Alluvial / Loamy</option>
                  <option>Medium Clay Loam</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Irrigation
                </label>
                <select
                  value={irrigation}
                  onChange={(e) => setIrrigation(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  <option>Irrigated</option>
                  <option>Drip / Sprinkler</option>
                  <option>Rainfed</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Season
                </label>
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  <option>Kharif</option>
                  <option>Rabi</option>
                  <option>Summer</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">N</label>
                <input
                  type="number"
                  value={nVal}
                  onChange={(e) => setNVal(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm font-semibold outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">P</label>
                <input
                  type="number"
                  value={pVal}
                  onChange={(e) => setPVal(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm font-semibold outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">K</label>
                <input
                  type="number"
                  value={kVal}
                  onChange={(e) => setKVal(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm font-semibold outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">pH</label>
                <input
                  type="number"
                  step="0.1"
                  value={phVal}
                  onChange={(e) => setPhVal(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm font-semibold outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">Area (ha)</label>
                <input
                  type="number"
                  step="0.1"
                  value={areaHa}
                  onChange={(e) => setAreaHa(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm font-semibold outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading ? "Scoring District Suitability..." : "Run Transparent Crop Decision Score"}
            </button>

            {error && <ErrorState message={error} />}
            {loading && <LoadingState label="Combining weather, soil, history & APMC prices..." />}
          </form>

          {/* Interactive Maharashtra Map */}
          <MaharashtraMap
            centerLat={activeCoords.lat}
            centerLon={activeCoords.lon}
            markers={districtMarkers}
            selectedId={district}
            onSelect={(id) => handleDistrictChange(id)}
            heightClass="h-64"
          />
        </div>

        {/* DSS Scoring Results */}
        {dssResult && (
          <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <CloudSun className="h-5 w-5 text-emerald-700" />
                Live Weather ({dssResult.district}
                {dssResult.taluka ? ` · ${dssResult.taluka}` : ""}):{" "}
                {dssResult.weather_used.temperature}°C · {dssResult.weather_used.humidity}% RH ·{" "}
                {dssResult.weather_used.rainfall} mm ({dssResult.weather_used.rainfall_basis})
              </div>
              <span className="text-xs font-semibold text-emerald-800">
                Weights: Soil/Weather 45% · Irrigation 20% · District History 20% · APMC Price 15%
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {dssResult.recommendations.map((rec, idx) => (
                <div
                  key={rec.crop}
                  className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase text-emerald-700">
                        Rank #{idx + 1}
                      </span>
                      <h3 className="text-xl font-extrabold capitalize text-emerald-950">
                        {rec.crop}
                      </h3>
                    </div>
                    <div className="rounded-xl bg-emerald-600 px-3 py-1.5 text-lg font-extrabold text-white">
                      {rec.total_score}/100
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-emerald-900">
                    <div>
                      Soil + Weather: <strong>{rec.breakdown.soil_weather_score}</strong>
                    </div>
                    <div>
                      Irrigation: <strong>{rec.breakdown.irrigation_compatibility}</strong>
                    </div>
                    <div>
                      District History: <strong>{rec.breakdown.historical_district_score}</strong>
                    </div>
                    <div>
                      Market Score: <strong>{rec.breakdown.market_score}</strong>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 border-t border-emerald-100 pt-2.5 text-xs">
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-900">
                      District Hist Yield:{" "}
                      {rec.district_avg_yield_t_ha !== null
                        ? `${rec.district_avg_yield_t_ha} t/ha`
                        : "N/A in district"}
                    </span>
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-900">
                      Avg APMC Price:{" "}
                      {rec.avg_mandi_price_inr_qtl !== null
                        ? `₹${rec.avg_mandi_price_inr_qtl}/qtl`
                        : "N/A"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Historical District Crop Patterns & Charts */}
      {stats && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-emerald-950">
              {stats.district} Historical Top Crops by Cultivated Area ({stats.year_range})
            </h2>
            <p className="mb-4 text-xs text-emerald-700">{stats.data_note}</p>
            <SimpleBarList
              items={stats.top_crops.slice(0, 8).map((c) => ({
                label: c.crop,
                value: Math.round(c.total_area_ha),
                subtitle: `Avg ${c.avg_yield_tonnes_per_ha} t/ha`,
              }))}
              unit="ha"
            />
          </div>

          <div className="space-y-6">
            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-base font-bold text-emerald-950">
                {stats.district} Year-wise Total Production Trend ({stats.year_range})
              </h2>
              <SimpleLineChart
                data={stats.yearly_trend.map((y) => ({
                  label: String(y.year),
                  value: Math.round(y.total_production_tonnes),
                }))}
                unit="t"
              />
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-base font-bold text-emerald-950">
                Season-wise Distribution ({stats.district})
              </h2>
              <SimpleBarList
                items={stats.season_distribution.map((s) => ({
                  label: s.season,
                  value: Math.round(s.total_area_ha),
                }))}
                unit="ha"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DssPage() {
  return (
    <RouteGuard allowedRoles={["farmer", "admin"]}>
      <DssInner />
    </RouteGuard>
  );
}

