"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Check,
  Database,
  Lock,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { API_URL, DEMO_EQUIPMENT, DemoEquipment } from "@/lib/config";
import { LoadingState } from "@/components/ui/Primitives";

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

interface ProfileSummary {
  id: string;
  name: string;
  role: string;
  village: string;
}

export default function AdminDashboardPage() {
  const { t } = useLanguage();
  const { user, loading: authLoading, supabaseReady } = useAuth();
  const [equipment, setEquipment] = useState<DemoEquipment[]>([]);
  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [metrics, setMetrics] = useState<ModelMetricsPayload | null>(null);
  const [healthOk, setHealthOk] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }

    async function load() {
      setLoading(true);
      try {
        const [mRes, hRes] = await Promise.all([
          fetch(`${API_URL}/models/metrics`),
          fetch(`${API_URL}/health`),
        ]);
        if (mRes.ok) setMetrics(await mRes.json());
        if (hRes.ok) {
          const hd = await hRes.json();
          setHealthOk(hd?.status === "ok");
        }
      } catch {
        setHealthOk(false);
      }

      if (!supabaseReady) {
        const raw = window.localStorage.getItem(DEMO_EQ_KEY);
        setEquipment(raw ? JSON.parse(raw) : DEMO_EQUIPMENT);
        setProfiles([
          { id: "demo-farmer-1", name: "Sachin Aage (Demo)", role: "farmer", village: "Baramati" },
          { id: "demo-worker-1", name: "Omraje Shendage (Demo)", role: "worker", village: "Junnar" },
          { id: "demo-owner-1", name: "Tanisha Kawale (Demo)", role: "owner", village: "Shirur" },
          { id: "demo-admin-1", name: "Admin Reviewer", role: "admin", village: "Pune" },
        ]);
        setLoading(false);
        return;
      }

      const supabase = createClient();
      const [{ data: eqData }, { data: profData }] = await Promise.all([
        supabase.from("equipment").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("id, name, role, village").limit(30),
      ]);
      setEquipment((eqData as DemoEquipment[]) || []);
      setProfiles((profData as ProfileSummary[]) || []);
      setLoading(false);
    }
    load();
  }, [isAdmin, supabaseReady]);

  const handleVerify = async (id: string, nextStatus: "verified" | "rejected") => {
    if (!isAdmin) return;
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

  if (authLoading) {
    return <LoadingState label="Checking administrator authorization..." />;
  }

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-slate-300 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">
            Protected Admin Portal
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This administrative workspace is restricted to users with the <strong>admin</strong> role.
            {user ? ` You are currently signed in as "${user.role}".` : " Please sign in with an admin account."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Sign In / Switch Role
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Return to Farmer Dashboard
            </Link>
          </div>
        </div>
        </div>
      </div>
    );
  }

  const priceBench = metrics?.evaluation_report?.market_price_model;
  const yieldBench = metrics?.evaluation_report?.yield_model;

  return (
    <div className="space-y-6">
      {/* Separate Administrative Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Protected Administrative Console
            </span>
            <h1 className="mt-1 text-2xl font-bold">KrishiSetu Admin Control Center</h1>
            <p className="text-xs text-slate-300">
              Equipment Photo Verification, User Governance, Dataset Provenance & System Monitoring
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold">
          <Activity className={`h-4 w-4 ${healthOk ? "text-emerald-400" : "text-red-400"}`} />
          <span>System: {healthOk ? "Healthy (5/5 Models Loaded)" : "Check Backend"}</span>
        </div>
      </div>

      {/* System Monitoring Cards */}
      {metrics && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Object.entries(metrics.models_loaded).map(([k, ok]) => (
            <div
              key={k}
              className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-xs"
            >
              <div className="font-bold uppercase text-slate-500">{k.replace(/_/g, " ")}</div>
              <div className={`mt-1 font-extrabold ${ok ? "text-emerald-700" : "text-red-600"}`}>
                {ok ? "ONLINE" : "OFFLINE"}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Equipment Verification Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">
          Equipment Verification Queue ({equipment.length} Listings)
        </h2>
        {loading ? (
          <LoadingState label={t.common.loading} />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-4 py-2.5">Equipment</th>
                  <th className="px-4 py-2.5">Owner & Village</th>
                  <th className="px-4 py-2.5">Rate</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Verification Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {equipment.map((eq) => {
                  const st = eq.verification_status || "pending";
                  return (
                    <tr key={eq.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-bold text-slate-900">
                        {eq.name}
                        <div className="font-normal text-slate-500">{eq.type}</div>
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

      {/* User Management & Model Benchmarks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
            <Users className="h-5 w-5 text-slate-700" />
            User Directory ({profiles.length})
          </h2>
          <div className="space-y-2 text-xs">
            {profiles.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
              >
                <div>
                  <div className="font-bold text-slate-900">{p.name}</div>
                  <div className="text-slate-500">{p.village}</div>
                </div>
                <span className="rounded bg-slate-200 px-2 py-0.5 font-bold uppercase text-slate-800">
                  {p.role}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <BarChart3 className="h-5 w-5 text-slate-700" />
            Model Evaluation Metrics
          </h2>
          {priceBench && (
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
              <div className="font-bold text-slate-900">
                Market Price ({priceBench.selected_model})
              </div>
              <div className="mt-1 space-y-1 text-slate-700">
                {Object.entries(priceBench.benchmarks).map(([mName, m]) => (
                  <div key={mName} className="flex justify-between">
                    <span>{mName}</span>
                    <strong>R²={m.r2} · MAE=₹{m.mae}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
          {yieldBench && (
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
              <div className="font-bold text-slate-900">
                Crop Yield ({yieldBench.selected_model})
              </div>
              <div className="mt-1 space-y-1 text-slate-700">
                {Object.entries(yieldBench.benchmarks)
                  .filter(([, val]) => typeof val === "object" && val !== null)
                  .map(([mName, val]) => {
                    const v = val as { r2: number; mae: number };
                    return (
                      <div key={mName} className="flex justify-between">
                        <span>{mName}</span>
                        <strong>R²={v.r2} · MAE={v.mae} t/ha</strong>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
            <Database className="h-5 w-5 text-slate-700" />
            Dataset Governance
          </h2>
          <div className="space-y-2 text-xs">
            {(metrics?.datasets || []).map((ds) => (
              <div
                key={ds.key}
                className="rounded-xl border border-slate-100 bg-slate-50 p-2.5"
              >
                <div className="flex justify-between font-bold text-slate-900">
                  <span>{ds.key}</span>
                  <span>{ds.records.toLocaleString("en-IN")}</span>
                </div>
                <div className="mt-0.5 text-slate-600">{ds.coverage}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
