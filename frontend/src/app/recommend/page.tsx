"use client";

import { useEffect, useState } from "react";
import { Sprout, CloudSun, Droplets, Thermometer, Info } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useLocation } from "@/context/LocationContext";
import { useNotifications } from "@/context/NotificationContext";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, ErrorState, LoadingState } from "@/components/ui/Primitives";

interface RecommendResponse {
  recommendations: {
    crop: string;
    probability: number;
    probability_percent: number;
  }[];
  weather_used: {
    city: string;
    latitude: number;
    longitude: number;
    temperature: number;
    humidity: number;
    rainfall: number;
    rainfall_basis?: string;
    source: string;
  };
  soil_input: { N: number; P: number; K: number; ph: number };
}

function RecommendInner() {
  const { t } = useLanguage();
  const { district, taluka } = useLocation();
  const { pushNotification } = useNotifications();

  const [nVal, setNVal] = useState("90");
  const [pVal, setPVal] = useState("42");
  const [kVal, setKVal] = useState("43");
  const [phVal, setPhVal] = useState("6.5");
  const [city, setCity] = useState(taluka || district || "Pune");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendResponse | null>(null);

  useEffect(() => {
    if (taluka || district) {
      setCity(taluka || district);
    }
  }, [district, taluka]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          N: Number(nVal),
          P: Number(pVal),
          K: Number(kVal),
          ph: Number(phVal),
          city,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Server error (${res.status})`);
      }
      const data = (await res.json()) as RecommendResponse;
      setResult(data);
      if (data.recommendations[0]) {
        pushNotification({
          title: `Crop Advisor (${data.weather_used.city})`,
          message: `Top crop: ${data.recommendations[0].crop} (${data.recommendations[0].probability_percent}%)`,
          category: "ai",
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="AI Agriculture"
        title={t.recommend.title}
        subtitle={t.recommend.subtitle}
        icon={Sprout}
        bannerImage="/images/banner-soil.jpg"
        breadcrumbs={[{ label: "AI Agriculture" }, { label: t.nav.recommend }]}
      />

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                {t.recommend.nitrogen}
              </label>
              <input
                type="number"
                step="any"
                min={0}
                max={300}
                required
                value={nVal}
                onChange={(e) => setNVal(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                {t.recommend.phosphorus}
              </label>
              <input
                type="number"
                step="any"
                min={0}
                max={300}
                required
                value={pVal}
                onChange={(e) => setPVal(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                {t.recommend.potassium}
              </label>
              <input
                type="number"
                step="any"
                min={0}
                max={300}
                required
                value={kVal}
                onChange={(e) => setKVal(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                {t.recommend.ph}
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={14}
                required
                value={phVal}
                onChange={(e) => setPhVal(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                {t.recommend.city}
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? t.recommend.loading : t.recommend.submit}
          </button>
        </form>
      </div>

      {error && <ErrorState message={error} />}
      {loading && <LoadingState label={t.recommend.loading} />}

      {result && !loading && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <CloudSun className="h-5 w-5 text-emerald-700" />
                {t.recommend.weatherUsed}: {result.weather_used.city}
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                {result.weather_used.source}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-emerald-50/70 p-3.5">
                <div className="flex items-center gap-1 text-xs text-emerald-700">
                  <Thermometer className="h-3.5 w-3.5" />
                  {t.weather.temp}
                </div>
                <div className="mt-1 text-xl font-extrabold text-emerald-950">
                  {result.weather_used.temperature}°C
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/70 p-3.5">
                <div className="flex items-center gap-1 text-xs text-emerald-700">
                  <Droplets className="h-3.5 w-3.5" />
                  {t.weather.humidity}
                </div>
                <div className="mt-1 text-xl font-extrabold text-emerald-950">
                  {result.weather_used.humidity}%
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/70 p-3.5">
                <div className="text-xs text-emerald-700">
                  {t.weather.rain}{" "}
                  {result.weather_used.rainfall_basis
                    ? `(${result.weather_used.rainfall_basis})`
                    : ""}
                </div>
                <div className="mt-1 text-xl font-extrabold text-emerald-950">
                  {result.weather_used.rainfall} mm
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {result.recommendations.map((item, idx) => (
              <div
                key={item.crop}
                className={`rounded-2xl border p-5 shadow-sm ${
                  idx === 0
                    ? "border-emerald-500 bg-emerald-50/60"
                    : "border-emerald-200 bg-white"
                }`}
              >
                <div className="text-xs font-bold uppercase text-emerald-700">
                  #{idx + 1} {t.recommend.match}
                </div>
                <div className="mt-1 text-2xl font-extrabold capitalize text-emerald-950">
                  {item.crop}
                </div>
                <div className="mt-3 flex items-center justify-between text-xs font-semibold text-emerald-800">
                  <span>RandomForest Probability</span>
                  <span>{item.probability_percent}%</span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-emerald-100">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${Math.min(100, item.probability_percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-white p-4 text-xs text-emerald-900 shadow-sm">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              <strong>Explainability:</strong> Ranked by RandomForestClassifier across 7 agronomic features: N={result.soil_input.N}, P={result.soil_input.P}, K={result.soil_input.K}, pH={result.soil_input.ph}, Temp={result.weather_used.temperature}°C, Humidity={result.weather_used.humidity}%, Rainfall={result.weather_used.rainfall} mm.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RecommendPage() {
  return (
    <RouteGuard allowedRoles={["farmer", "admin"]}>
      <RecommendInner />
    </RouteGuard>
  );
}
