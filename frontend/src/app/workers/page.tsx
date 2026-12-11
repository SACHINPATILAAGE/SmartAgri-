"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  IndianRupee,
  MapPin,
  Navigation,
  Search,
  Send,
  UserCheck,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useLocation } from "@/context/LocationContext";
import { useNotifications } from "@/context/NotificationContext";
import { DemoWorkerProfile, DemoWorkRequest } from "@/lib/config";
import { apiFetch } from "@/lib/api";
import MaharashtraMap, { haversineKm } from "@/components/MaharashtraMap";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, EmptyState, ErrorState, LoadingState } from "@/components/ui/Primitives";

function WorkersInner() {
  const { t } = useLanguage();
  const { lat: userLat, lon: userLon, gpsStatus: gpsLabel, detectGps } = useLocation();
  const { refreshNotifications } = useNotifications();

  const [workers, setWorkers] = useState<DemoWorkerProfile[]>([]);
  const [requests, setRequests] = useState<DemoWorkRequest[]>([]);
  const [searchSkill, setSearchSkill] = useState("");
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [wRes, rRes] = await Promise.all([
          apiFetch("/workers"),
          apiFetch("/work-requests"),
        ]);
        if (!wRes.ok) {
          const errBody = await wRes.json().catch(() => ({}));
          throw new Error(errBody.detail || `Failed to load workers (${wRes.status})`);
        }
        const wData = await wRes.json();
        const rData = rRes.ok ? await rRes.json() : { requests: [] };
        if (active) {
          setWorkers((wData.workers as DemoWorkerProfile[]) || []);
          setRequests((rData.requests as DemoWorkRequest[]) || []);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : t.common.error);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [t.common.error]);

  const enrichedWorkers = useMemo(() => {
    const q = searchSkill.trim().toLowerCase();
    return workers
      .map((w) => ({
        ...w,
        distanceKm: haversineKm(userLat, userLon, w.latitude || 18.52, w.longitude || 73.85),
      }))
      .filter(
        (w) =>
          !q ||
          w.name.toLowerCase().includes(q) ||
          w.village.toLowerCase().includes(q) ||
          w.skills.some((s) => s.toLowerCase().includes(q))
      )
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [workers, userLat, userLon, searchSkill]);

  const handleSendWorkRequest = async (w: DemoWorkerProfile) => {
    setError(null);
    setMessage(null);
    try {
      const workDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const res = await apiFetch("/work-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          worker_id: w.id,
          work_date: workDate,
          offered_wage: w.expected_wage_per_day,
          message: `Need skilled agricultural help (${w.skills.slice(0, 2).join(", ")})`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || "Failed to send work request");
      setRequests((prev) => [data.request as DemoWorkRequest, ...prev]);
      setMessage(`Work request sent to ${w.name} (₹${w.expected_wage_per_day}/day)`);
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send work request");
    }
  };

  const markCompleted = async (reqId: string) => {
    setError(null);
    try {
      const res = await apiFetch(`/work-requests/${reqId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to update status");
      setRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, status: "completed" as DemoWorkRequest["status"] } : r))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  const markers = enrichedWorkers.map((w) => ({
    id: w.id,
    title: w.name,
    subtitle: `${w.village} · ₹${w.expected_wage_per_day}/day`,
    lat: w.latitude,
    lon: w.longitude,
    badge: `${w.distanceKm.toFixed(1)} km`,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        category="Agriculture Services"
        title={t.tiles.workersTitle}
        subtitle="Find nearby skilled agricultural workers by location, skills, and daily wage."
        icon={UserCheck}
        bannerImage="/images/banner-yield.jpg"
        breadcrumbs={[{ label: "Agriculture Services" }, { label: t.nav.workers }]}
        actions={
          <button
            type="button"
            onClick={detectGps}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
          >
            <Navigation className="h-3.5 w-3.5 text-emerald-700" />
            {gpsLabel}
          </button>
        }
      />

      {error && <ErrorState message={error} />}
      {message && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
          {message}
        </div>
      )}

      {!loading && markers.length > 0 && (
        <MaharashtraMap
          centerLat={userLat}
          centerLon={userLon}
          markers={markers}
          selectedId={selectedMapId}
          onSelect={(id) => setSelectedMapId(id)}
          heightClass="h-60"
        />
      )}

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-emerald-950">
            Nearby Skilled Workers ({enrichedWorkers.length})
          </h2>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600" />
            <input
              type="text"
              value={searchSkill}
              onChange={(e) => setSearchSkill(e.target.value)}
              placeholder="Search skill, village, name..."
              className="w-full rounded-xl border border-emerald-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="mt-6"><LoadingState label={t.common.loading} /></div>
        ) : enrichedWorkers.length === 0 ? (
          <div className="mt-6">
            <EmptyState title="No matching workers found" description="Try another skill or village." />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {enrichedWorkers.map((w) => (
              <div
                key={w.id}
                className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-emerald-950">{w.name}</h2>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <MapPin className="h-3.5 w-3.5" />
                        {w.village}, {w.district} · <strong>{w.distanceKm.toFixed(1)} km away</strong>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        w.available ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"
                      }`}
                    >
                      {w.available ? "Available" : "Busy"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {w.skills.map((s) => (
                      <span
                        key={s}
                        className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-emerald-900 shadow-sm"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 text-xs text-emerald-800">
                    Experience: <strong>{w.experience_years} yrs</strong> · Contact: <strong>{w.phone}</strong>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-emerald-200/60 pt-3">
                  <div className="flex items-center text-lg font-extrabold text-emerald-900">
                    <IndianRupee className="h-4 w-4" />
                    {w.expected_wage_per_day}
                    <span className="ml-1 text-xs font-medium text-emerald-700">/ day</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendWorkRequest(w)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send Work Request
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {requests.length > 0 && (
          <div className="mt-6 border-t border-emerald-200 pt-5">
            <h2 className="mb-3 text-base font-bold text-emerald-950">
              Sent Work Requests ({requests.length})
            </h2>
            <div className="space-y-2">
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3 text-xs"
                >
                  <div>
                    <strong>{r.worker_name}</strong> · {r.village} · {r.work_date} · ₹
                    {r.offered_wage}/day
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-bold uppercase text-emerald-900">
                      {r.status}
                    </span>
                    {r.status === "accepted" && (
                      <button
                        type="button"
                        onClick={() => markCompleted(r.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                      >
                        <Check className="h-3 w-3" /> Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WorkersPage() {
  return (
    <RouteGuard allowedRoles={["farmer", "admin"]}>
      <WorkersInner />
    </RouteGuard>
  );
}
