"use client";

import { useEffect, useState } from "react";
import { TrendingUp } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, ErrorState, LoadingState } from "@/components/ui/Primitives";
import { SimpleBarList } from "@/components/SimpleCharts";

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

function YieldInner() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { pushNotification } = useNotifications();

  const [options, setOptions] = useState<YieldOptions | null>(null);
  const [stateVal, setStateVal] = useState(user?.state || "Maharashtra");
  const [cropVal, setCropVal] = useState("Soyabean");
  const [seasonVal, setSeasonVal] = useState("Kharif");
  const [areaHa, setAreaHa] = useState(String(user?.landAreaHa || "2"));

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<YieldResult | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch("/yield/options")
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load yield dropdown options");
        return r.json();
      })
      .then((data: YieldOptions) => {
        if (!active) return;
        setOptions(data);
        const prefState = data.states.includes("Maharashtra")
          ? "Maharashtra"
          : data.states[0];
        setStateVal(prefState);
        const cropsForState = data.state_crops[prefState] || data.crops;
        setCropVal(
          cropsForState.includes("Soyabean")
            ? "Soyabean"
            : cropsForState[0] || ""
        );
        setSeasonVal(
          data.seasons.includes("Kharif") ? "Kharif" : data.seasons[0] || ""
        );
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : t.common.error);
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
      const res = await apiFetch("/yield", {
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
      pushNotification({
        title: `Yield Forecast: ${data.crop}`,
        message: `${data.predicted_yield_per_ha} ${data.unit} (${data.total_production_tonnes} total)`,
        category: "ai",
      });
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
        title={t.yield.title}
        subtitle={t.yield.subtitle}
        icon={TrendingUp}
        bannerImage="/images/banner-yield.jpg"
        breadcrumbs={[{ label: "AI Agriculture" }, { label: t.nav.yield }]}
      />

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        {optionsLoading ? (
          <LoadingState label="Loading Indian crop options..." />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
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
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading ? t.yield.loading : t.yield.submit}
            </button>
          </form>
        )}
      </div>

      {error && <ErrorState message={error} />}
      {loading && <LoadingState label={t.yield.loading} />}

      {result && !loading && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-5 shadow-sm">
              <div className="text-xs font-bold uppercase text-emerald-700">
                {t.yield.yieldPerHa}
              </div>
              <div className="mt-1 text-3xl font-extrabold text-emerald-950">
                {result.predicted_yield_per_ha}{" "}
                <span className="text-sm font-semibold text-emerald-700">
                  {result.unit}
                </span>
              </div>
              {result.uncertainty_std !== null && result.uncertainty_std !== undefined && (
                <div className="mt-1 text-xs text-emerald-800">
                  Tree Ensemble Uncertainty: ± {result.uncertainty_std} {result.unit}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-bold uppercase text-emerald-700">
                {t.yield.totalProd} ({result.area_ha} ha)
              </div>
              <div className="mt-1 text-3xl font-extrabold text-emerald-950">
                {result.total_production_tonnes}{" "}
                <span className="text-sm font-semibold text-emerald-700">
                  {result.unit === "nuts/ha" ? "nuts" : "tonnes"}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-bold uppercase text-emerald-700">
                Historical State/Crop Avg
              </div>
              <div className="mt-1 text-3xl font-extrabold text-emerald-950">
                {result.historical_avg_yield ?? "-"}{" "}
                <span className="text-sm font-semibold text-emerald-700">
                  {result.unit}
                </span>
              </div>
              <div className="mt-1 text-xs text-emerald-700">
                Model: {result.model_used || "RandomForestRegressor"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold text-emerald-950">
                Predicted vs. Historical Benchmark ({result.crop})
              </h2>
              <SimpleBarList
                items={[
                  {
                    label: "Predicted Yield",
                    value: result.predicted_yield_per_ha,
                    subtitle: result.season,
                  },
                  {
                    label: "Historical State Average",
                    value: result.historical_avg_yield ?? result.predicted_yield_per_ha,
                    subtitle: result.state,
                  },
                ]}
                unit={result.unit}
              />
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-white p-5 text-xs text-emerald-900 shadow-sm">
              <h2 className="mb-3 text-sm font-bold text-emerald-950">
                {t.yield.assumptions}
              </h2>
              <div className="space-y-2">
                <div className="flex justify-between border-b border-emerald-100 pb-1.5">
                  <span>Annual Rainfall</span>
                  <strong>{result.assumptions.annual_rainfall_mm} mm</strong>
                </div>
                <div className="flex justify-between border-b border-emerald-100 pb-1.5">
                  <span>State/Crop Avg Fertilizer</span>
                  <strong>{result.assumptions.avg_state_fertilizer_kg} kg</strong>
                </div>
                <div className="flex justify-between">
                  <span>State/Crop Avg Pesticide</span>
                  <strong>{result.assumptions.avg_state_pesticide_kg} kg</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function YieldPage() {
  return (
    <RouteGuard allowedRoles={["farmer", "admin"]}>
      <YieldInner />
    </RouteGuard>
  );
}
