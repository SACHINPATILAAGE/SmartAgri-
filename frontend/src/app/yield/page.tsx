"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, TrendingUp } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { API_URL } from "@/lib/config";

interface YieldOptions {
  states: string[];
  crops: string[];
  seasons: string[];
  state_crops: Record<string, string[]>;
}

interface YieldResult {
  state: string;
  crop: string;
  season: string;
  area_ha: number;
  predicted_yield_per_ha: number;
  total_production_tonnes: number;
  historical_avg_yield?: number;
  uncertainty_std?: number | null;
  model_used?: string;
  unit: string;
  is_fallback: boolean;
  assumptions: {
    annual_rainfall_mm: number;
    avg_state_fertilizer_kg: number;
    avg_state_pesticide_kg: number;
  };
}

export default function YieldPage() {
  const { t } = useLanguage();
  const [options, setOptions] = useState<YieldOptions | null>(null);
  const [stateVal, setStateVal] = useState("Maharashtra");
  const [cropVal, setCropVal] = useState("Soyabean");
  const [seasonVal, setSeasonVal] = useState("Kharif");
  const [areaHa, setAreaHa] = useState("2");

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<YieldResult | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/yield/options`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load yield dropdown options");
        return r.json();
      })
      .then((data: YieldOptions) => {
        if (!active) return;
        setOptions(data);
        if (data.states.includes("Maharashtra")) {
          setStateVal("Maharashtra");
          const cropsForState = data.state_crops["Maharashtra"] || data.crops;
          if (cropsForState.includes("Soyabean")) setCropVal("Soyabean");
          else if (cropsForState.length > 0) setCropVal(cropsForState[0]);
        } else if (data.states.length > 0) {
          setStateVal(data.states[0]);
          const firstCrops = data.state_crops[data.states[0]] || data.crops;
          if (firstCrops.length > 0) setCropVal(firstCrops[0]);
        }
        if (data.seasons.includes("Kharif")) setSeasonVal("Kharif");
        else if (data.seasons.length > 0) setSeasonVal(data.seasons[0]);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t.common.error);
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t.common.error]);

  const availableCrops =
    (options?.state_crops?.[stateVal] && options.state_crops[stateVal].length > 0
      ? options.state_crops[stateVal]
      : options?.crops) || [];

  const handleStateChange = (nextState: string) => {
    setStateVal(nextState);
    const nextCrops = options?.state_crops?.[nextState] || options?.crops || [];
    if (nextCrops.length > 0 && !nextCrops.includes(cropVal)) {
      setCropVal(nextCrops[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/yield`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: stateVal,
          crop: cropVal,
          season: seasonVal,
          area_ha: Number(areaHa),
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Server error (${res.status})`);
      }
      const data = (await res.json()) as YieldResult;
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
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600 text-white">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-emerald-950">{t.yield.title}</h1>
            <p className="text-sm text-emerald-700">{t.yield.subtitle}</p>
          </div>
        </div>

        {optionsLoading ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-emerald-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t.common.loading}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  {t.yield.state}
                </label>
                <select
                  value={stateVal}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {(options?.states || []).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  {t.yield.crop}
                </label>
                <select
                  value={cropVal}
                  onChange={(e) => setCropVal(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {availableCrops.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  {t.yield.season}
                </label>
                <select
                  value={seasonVal}
                  onChange={(e) => setSeasonVal(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {(options?.seasons || []).map((se) => (
                    <option key={se} value={se}>
                      {se}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  {t.yield.area}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={areaHa}
                  onChange={(e) => setAreaHa(e.target.value)}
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
              {loading ? t.yield.loading : t.yield.submit}
            </button>
          </form>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            {result.is_fallback && (
              <div className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900">
                Using historical state + crop average yield fallback
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-white p-5 shadow-sm">
                <div className="text-xs font-bold uppercase text-emerald-700">
                  {t.yield.yieldPerHa}
                </div>
                <div className="mt-1 text-3xl font-extrabold text-emerald-950">
                  {result.predicted_yield_per_ha}{" "}
                  <span className="text-base font-semibold text-emerald-700">
                    {result.unit}
                  </span>
                </div>
                {result.uncertainty_std !== null && result.uncertainty_std !== undefined && (
                  <div className="mt-1 text-xs text-emerald-700">
                    Uncertainty: ± {result.uncertainty_std} {result.unit}
                  </div>
                )}
              </div>
              <div className="rounded-xl bg-white p-5 shadow-sm">
                <div className="text-xs font-bold uppercase text-emerald-700">
                  {t.yield.totalProd} ({result.area_ha} ha)
                </div>
                <div className="mt-1 text-3xl font-extrabold text-emerald-950">
                  {result.total_production_tonnes}{" "}
                  <span className="text-base font-semibold text-emerald-700">
                    {result.unit === "nuts/ha" ? "nuts" : "tonnes"}
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-white p-5 shadow-sm">
                <div className="text-xs font-bold uppercase text-emerald-700">
                  Historical State/Crop Avg
                </div>
                <div className="mt-1 text-3xl font-extrabold text-emerald-950">
                  {result.historical_avg_yield ?? "-"}{" "}
                  <span className="text-base font-semibold text-emerald-700">
                    {result.unit}
                  </span>
                </div>
                <div className="mt-1 text-xs text-emerald-700">
                  Model: {result.model_used || "RandomForestRegressor"}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white p-4 text-xs text-emerald-800 shadow-sm">
              <div className="font-bold text-emerald-950">{t.yield.assumptions}</div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  Annual Rainfall:{" "}
                  <strong>{result.assumptions.annual_rainfall_mm} mm</strong>
                </div>
                <div>
                  Avg State Fertilizer:{" "}
                  <strong>{result.assumptions.avg_state_fertilizer_kg} kg</strong>
                </div>
                <div>
                  Avg State Pesticide:{" "}
                  <strong>{result.assumptions.avg_state_pesticide_kg} kg</strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

