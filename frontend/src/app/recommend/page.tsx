"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Sprout, CloudSun, Droplets, Thermometer } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { API_URL } from "@/lib/config";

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
}

export default function RecommendPage() {
  const { t } = useLanguage();
  const [nVal, setNVal] = useState("90");
  const [pVal, setPVal] = useState("42");
  const [kVal, setKVal] = useState("43");
  const [phVal, setPhVal] = useState("6.5");
  const [city, setCity] = useState("Pune");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendResponse | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/recommend`, {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.common.backHome}
      </Link>

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-lime-600 text-white">
            <Sprout className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-emerald-950">{t.recommend.title}</h1>
            <p className="text-sm text-emerald-700">{t.recommend.subtitle}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
          >
            {loading && <Loader2 className="h-5 w-5 animate-spin" />}
            {loading ? t.recommend.loading : t.recommend.submit}
          </button>
        </form>

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                  <CloudSun className="h-5 w-5 text-emerald-700" />
                  {t.recommend.weatherUsed}: {result.weather_used.city}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  {result.weather_used.source}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
                <div className="rounded-xl bg-white p-3">
                  <div className="flex items-center gap-1 text-xs text-emerald-700">
                    <Thermometer className="h-3.5 w-3.5" />
                    {t.weather.temp}
                  </div>
                  <div className="mt-1 text-lg font-bold text-emerald-950">
                    {result.weather_used.temperature}°C
                  </div>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <div className="flex items-center gap-1 text-xs text-emerald-700">
                    <Droplets className="h-3.5 w-3.5" />
                    {t.weather.humidity}
                  </div>
                  <div className="mt-1 text-lg font-bold text-emerald-950">
                    {result.weather_used.humidity}%
                  </div>
                </div>
                <div className="rounded-xl bg-white p-3">
                  <div className="text-xs text-emerald-700">
                    {t.weather.rain}{" "}
                    {result.weather_used.rainfall_basis
                      ? `(${result.weather_used.rainfall_basis})`
                      : ""}
                  </div>
                  <div className="mt-1 text-lg font-bold text-emerald-950">
                    {result.weather_used.rainfall} mm
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h2 className="mb-3 text-lg font-bold text-emerald-950">
                {t.recommend.topCrops}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {result.recommendations.map((item, idx) => (
                  <div
                    key={item.crop}
                    className={`rounded-2xl border p-5 shadow-sm ${
                      idx === 0
                        ? "border-emerald-500 bg-emerald-50/70"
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
                      <span>Score</span>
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

