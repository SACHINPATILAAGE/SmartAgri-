"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Database,
  Loader2,
  ShieldCheck,
  X,
  BarChart3,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { API_URL, DEMO_EQUIPMENT, DemoEquipment } from "@/lib/config";

const DEMO_EQ_KEY = "smart_agri_demo_equipment";

interface ModelMetricsPayload {
  evaluation_report: {
    market_price_model?: {
      dataset: string;
      raw_rows: number;
      cleaned_rows: number;
      selected_model: string;
      target: string;
      benchmarks: Record<string, { mae: number; rmse: number; r2: number }>;
    };
    yield_model?: {
      dataset: string;
      selected_model: string;
      target: string;
      benchmarks: Record<string, unknown>;
    };
  };
  models_loaded: Record<string, boolean>;
  datasets: { key: string; records: number; coverage: string }[];
}

export default function AdminDashboardPage() {
  const { t } = useLanguage();
  const { supabaseReady } = useAuth();
  const [equipment, setEquipment] = useState<DemoEquipment[]>([]);
  const [metrics, setMetrics] = useState<ModelMetricsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const mRes = await fetch(`${API_URL}/models/metrics`);
        if (mRes.ok) {
          setMetrics(await mRes.json());
        }
      } catch {
        // ignore if backend offline
      }

      if (!supabaseReady) {
        const raw = window.localStorage.getItem(DEMO_EQ_KEY);
        setEquipment(raw ? JSON.parse(raw) : DEMO_EQUIPMENT);
        setLoading(false);
        return;
      }

      const supabase = createClient();
      const { data } = await supabase
        .from("equipment")
        .select("*")
        .order("created_at", { ascending: false });
      setEquipment((data as DemoEquipment[]) || []);
      setLoading(false);
    }
    load();
  }, [supabaseReady]);

  const handleVerify = async (id: string, nextStatus: "verified" | "rejected") => {
    if (!supabaseReady) {
      const updated = equipment.map((eq) =>
        eq.id === id ? { ...eq, verification_status: nextStatus } : eq
      );
      window.localStorage.setItem(DEMO_EQ_KEY, JSON.stringify(updated));
      setEquipment(updated);
      return;
    }

    const supabase = createClient();
    await supabase
      .from("equipment")
      .update({ verification_status: nextStatus })
      .eq("id", id);
    setEquipment((prev) =>
      prev.map((eq) => (eq.id === id ? { ...eq, verification_status: nextStatus } : eq))
    );
  };

  const priceBench = metrics?.evaluation_report?.market_price_model;
  const yieldBench = metrics?.evaluation_report?.yield_model;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.common.backHome}
      </Link>

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-800 text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-emerald-950">
              KisanYatra Admin Dashboard
            </h1>
            <p className="text-sm text-emerald-700">
              Equipment Verification Queue, Dataset Governance & Live ML Model Evaluation Metrics
            </p>
          </div>
        </div>

        {/* Equipment Verification Queue */}
        <div className="mt-6">
          <h2 className="mb-3 text-lg font-bold text-emerald-950">
            Equipment Verification Queue ({equipment.length} Listings)
          </h2>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-emerald-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t.common.loading}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-emerald-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-emerald-50 text-emerald-900">
                  <tr>
                    <th className="px-4 py-2.5">Equipment</th>
                    <th className="px-4 py-2.5">Owner & Village</th>
                    <th className="px-4 py-2.5">Rate</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100">
                  {equipment.map((eq) => {
                    const st = eq.verification_status || "pending";
                    return (
                      <tr key={eq.id} className="hover:bg-emerald-50/40">
                        <td className="px-4 py-2.5 font-bold text-emerald-950">
                          {eq.name}
                          <div className="font-normal text-emerald-700">{eq.type}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          {eq.owner_name} · {eq.village}
                        </td>
                        <td className="px-4 py-2.5 font-bold">₹{eq.price_per_day}/day</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              st === "verified"
                                ? "bg-emerald-100 text-emerald-800"
                                : st === "rejected"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleVerify(eq.id, "verified")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3 w-3" /> Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerify(eq.id, "rejected")}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-2.5 py-1 font-bold text-red-700 hover:bg-red-200"
                            >
                              <X className="h-3 w-3" /> Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ML Benchmarks & Datasets */}
      {metrics && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950">
              <BarChart3 className="h-5 w-5 text-emerald-700" />
              Model Evaluation Benchmarks
            </h2>

            {priceBench && (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-xs">
                <div className="font-bold text-emerald-950">
                  Market Price Prediction ({priceBench.selected_model})
                </div>
                <div className="mt-1 text-emerald-700">
                  Cleaned {priceBench.cleaned_rows} / {priceBench.raw_rows} Maharashtra APMC rows
                </div>
                <div className="mt-2 space-y-1">
                  {Object.entries(priceBench.benchmarks).map(([mName, m]) => (
                    <div key={mName} className="flex justify-between">
                      <span>{mName}</span>
                      <strong>
                        R²={m.r2} · MAE=₹{m.mae} · RMSE=₹{m.rmse}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {yieldBench && (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-xs">
                <div className="font-bold text-emerald-950">
                  Crop Yield Prediction ({yieldBench.selected_model})
                </div>
                <div className="mt-2 space-y-1">
                  {Object.entries(yieldBench.benchmarks)
                    .filter(([, val]) => typeof val === "object" && val !== null)
                    .map(([mName, val]) => {
                      const v = val as { r2: number; mae: number; rmse: number };
                      return (
                        <div key={mName} className="flex justify-between">
                          <span>{mName}</span>
                          <strong>
                            R²={v.r2} · MAE={v.mae} · RMSE={v.rmse} t/ha
                          </strong>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-emerald-950">
              <Database className="h-5 w-5 text-emerald-700" />
              Unified Datasets & Provenance
            </h2>
            <div className="space-y-2.5">
              {metrics.datasets.map((ds) => (
                <div
                  key={ds.key}
                  className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 text-xs"
                >
                  <div className="flex justify-between font-bold text-emerald-950">
                    <span>{ds.key}</span>
                    <span>{ds.records.toLocaleString("en-IN")} records</span>
                  </div>
                  <div className="mt-0.5 text-emerald-800">{ds.coverage}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

