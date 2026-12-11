"use client";

import { useEffect, useState } from "react";
import { IndianRupee, TrendingUp, Info } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useLocation } from "@/context/LocationContext";
import { useNotifications } from "@/context/NotificationContext";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { SimpleBarList, SimpleLineChart } from "@/components/SimpleCharts";
import { PageHeader, ErrorState, LoadingState } from "@/components/ui/Primitives";

interface PriceOptions {
  commodities: string[];
  districts: string[];
  district_apmcs: Record<string, string[]>;
  months: string[];
  date_range: string;
  model_used: string;
}

interface PricePrediction {
  commodity: string;
  district: string;
  apmc: string;
  month: string;
  year: number;
  season: string;
  arrivals_qtl: number;
  expected_modal_price: number;
  unit: string;
  uncertainty_inr: number;
  historical_summary: {
    hist_min_price: number;
    hist_max_price: number;
    hist_mean_modal: number;
  };
  historical_trend: {
    date: string;
    min_price: number;
    max_price: number;
    modal_price: number;
    arrivals_qtl: number;
  }[];
  market_comparison: {
    apmc: string;
    district: string;
    avg_modal_price: number;
    avg_min_price: number;
    avg_max_price: number;
    median_arrivals_qtl: number;
  }[];
  model_used: string;
  data_coverage_note: string;
}

function PricesInner() {
  const { t } = useLanguage();
  const { district: sharedDistrict } = useLocation();
  const { pushNotification } = useNotifications();
  const [options, setOptions] = useState<PriceOptions | null>(null);
  const [commodity, setCommodity] = useState("Onion");
  const [commodityFilter, setCommodityFilter] = useState("");
  const [district, setDistrict] = useState("Nashik");
  const [apmc, setApmc] = useState("Lasalgaon");
  const [month, setMonth] = useState("November");
  const [year, setYear] = useState("2026");
  const [arrivals, setArrivals] = useState("");

  const [optLoading, setOptLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PricePrediction | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch("/prices/options")
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load APMC market options");
        return r.json();
      })
      .then((data: PriceOptions) => {
        if (!active) return;
        setOptions(data);
        const defComm = data.commodities.includes("Onion")
          ? "Onion"
          : data.commodities[0];
        const matchedShared = data.districts.find(
          (d) => d.toUpperCase() === sharedDistrict.toUpperCase()
        );
        const defDist =
          matchedShared ||
          (data.districts.includes("Nashik") ? "Nashik" : data.districts[0]);
        setCommodity(defComm);
        setDistrict(defDist);
        const apmcs = data.district_apmcs[defDist] || [];
        setApmc(apmcs.includes("Lasalgaon") ? "Lasalgaon" : apmcs[0] || defDist);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : t.common.error);
      })
      .finally(() => {
        if (active) setOptLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t.common.error]);

  const apmcList = options?.district_apmcs?.[district] || [];

  const handleDistrictChange = (nextDist: string) => {
    setDistrict(nextDist);
    const nextApmcs = options?.district_apmcs?.[nextDist] || [];
    setApmc(nextApmcs[0] || nextDist);
  };

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/prices/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity,
          district,
          apmc,
          month,
          year: Number(year),
          arrivals_qtl: arrivals.trim() ? Number(arrivals) : null,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Server error (${res.status})`);
      }
      const data = (await res.json()) as PricePrediction;
      setResult(data);
      pushNotification({
        title: `Market Price: ${data.commodity}`,
        message: `Expected ₹${data.expected_modal_price}/qtl at ${data.apmc} (${data.district})`,
        category: "ai",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  const filteredCommodities = (options?.commodities || []).filter(
    (c) => !commodityFilter.trim() || c.toLowerCase().includes(commodityFilter.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        category="Market & Insights"
        title={t.tiles.pricesTitle}
        subtitle={t.tiles.pricesDesc}
        icon={IndianRupee}
        bannerImage="/images/banner-market.jpg"
        breadcrumbs={[{ label: "Market & Insights" }, { label: t.nav.prices }]}
      />

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        {optLoading ? (
          <LoadingState label="Loading APMC commodities & districts..." />
        ) : (
          <form onSubmit={handlePredict} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Commodity
                </label>
                <input
                  type="text"
                  value={commodityFilter}
                  onChange={(e) => setCommodityFilter(e.target.value)}
                  placeholder="Filter commodity (e.g. Onion, Soybean)..."
                  className="mb-1.5 w-full rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500"
                />
                <select
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {filteredCommodities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Maharashtra District
                </label>
                <select
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {(options?.districts || []).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  APMC Mandi
                </label>
                <select
                  value={apmc}
                  onChange={(e) => setApmc(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {apmcList.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Target Month
                </label>
                <select
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                >
                  {(options?.months || []).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Target Year
                </label>
                <input
                  type="number"
                  min={2014}
                  max={2035}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Expected Arrivals (Qtl, Optional)
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="Auto (median APMC arrivals)"
                  value={arrivals}
                  onChange={(e) => setArrivals(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading ? t.common.loading : "Predict Market Price"}
            </button>
          </form>
        )}

        {error && <div className="mt-4"><ErrorState message={error} /></div>}
        {loading && <div className="mt-4"><LoadingState label="Running ExtraTrees market model..." /></div>}

        {result && (
          <div className="mt-6 space-y-6">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{result.data_coverage_note}</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-sm">
                <div className="text-xs font-bold uppercase text-emerald-700">
                  Expected Modal Price
                </div>
                <div className="mt-1 text-2xl font-extrabold text-emerald-950">
                  ₹{result.expected_modal_price.toLocaleString("en-IN")}
                  <span className="ml-1 text-xs font-semibold">/qtl</span>
                </div>
                <div className="mt-1 text-xs text-emerald-800">
                  Uncertainty: ± ₹{result.uncertainty_inr} · {result.model_used}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-bold uppercase text-emerald-700">
                  Historical Min Price
                </div>
                <div className="mt-1 text-2xl font-extrabold text-emerald-950">
                  ₹{result.historical_summary.hist_min_price.toLocaleString("en-IN")}
                </div>
                <div className="mt-1 text-xs text-emerald-700">APMC historical floor</div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-bold uppercase text-emerald-700">
                  Historical Max Price
                </div>
                <div className="mt-1 text-2xl font-extrabold text-emerald-950">
                  ₹{result.historical_summary.hist_max_price.toLocaleString("en-IN")}
                </div>
                <div className="mt-1 text-xs text-emerald-700">APMC historical peak</div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-bold uppercase text-emerald-700">
                  Historical Mean Modal
                </div>
                <div className="mt-1 text-2xl font-extrabold text-emerald-950">
                  ₹{result.historical_summary.hist_mean_modal.toLocaleString("en-IN")}
                </div>
                <div className="mt-1 text-xs text-emerald-700">
                  Arrivals used: {result.arrivals_qtl} Qtl
                </div>
              </div>
            </div>

            {/* Historical Price Trend Chart */}
            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-emerald-700" />
                <h2 className="text-base font-bold text-emerald-950">
                  Historical Modal Price Trend ({result.commodity} · {result.district})
                </h2>
              </div>
              <SimpleLineChart
                data={result.historical_trend.map((pt) => ({
                  label: pt.date,
                  value: pt.modal_price,
                }))}
                unit="₹"
              />
            </div>

            {/* Market-wise Comparison */}
            {result.market_comparison.length > 0 && (
              <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                <h2 className="mb-4 text-base font-bold text-emerald-950">
                  Top Maharashtra APMC Markets for {result.commodity} (Avg Modal Price)
                </h2>
                <SimpleBarList
                  items={result.market_comparison.slice(0, 10).map((m) => ({
                    label: `${m.apmc} (${m.district})`,
                    value: m.avg_modal_price,
                    subtitle: `Min ₹${m.avg_min_price} · Max ₹${m.avg_max_price}`,
                  }))}
                  unit="₹/qtl"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function PricesPage() {
  return (
    <RouteGuard allowedRoles={["farmer", "admin"]}>
      <PricesInner />
    </RouteGuard>
  );
}

