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
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { useNotifications } from "@/context/NotificationContext";
import { createClient } from "@/lib/supabase/client";
import {
  DEMO_WORKERS,
  DemoWorkerProfile,
  DemoWorkRequest,
} from "@/lib/config";
import MaharashtraMap, { haversineKm } from "@/components/MaharashtraMap";
import { PageHeader, EmptyState } from "@/components/ui/Primitives";

const DEMO_WORKERS_KEY = "smart_agri_demo_workers";
const DEMO_REQ_KEY = "smart_agri_demo_work_requests";

export default function WorkersPage() {
  const { t } = useLanguage();
  const { user, supabaseReady } = useAuth();
  const { lat: userLat, lon: userLon, gpsStatus: gpsLabel, detectGps, district } = useLocation();
  const { pushNotification } = useNotifications();

  const [workers, setWorkers] = useState<DemoWorkerProfile[]>([]);
  const [requests, setRequests] = useState<DemoWorkRequest[]>([]);
  const [searchSkill, setSearchSkill] = useState("");
  const [activeTab, setActiveTab] = useState<"find" | "profile">("find");
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [mySkills, setMySkills] = useState("Harvesting, Spraying, Drip Irrigation");
  const [myExp, setMyExp] = useState("4");
  const [myWage, setMyWage] = useState("550");
  const [myAvail, setMyAvail] = useState(true);

  useEffect(() => {
    async function load() {
      if (!supabaseReady) {
        const wRaw = window.localStorage.getItem(DEMO_WORKERS_KEY);
        const wList: DemoWorkerProfile[] = wRaw ? JSON.parse(wRaw) : DEMO_WORKERS;
        if (!wRaw) window.localStorage.setItem(DEMO_WORKERS_KEY, JSON.stringify(DEMO_WORKERS));
        setWorkers(wList);

        const rRaw = window.localStorage.getItem(DEMO_REQ_KEY);
        setRequests(rRaw ? JSON.parse(rRaw) : []);
        return;
      }

      const supabase = createClient();
      const { data } = await supabase
        .from("worker_profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (data && data.length > 0) {
        setWorkers(data as DemoWorkerProfile[]);
      } else {
        setWorkers(DEMO_WORKERS);
      }
    }
    load();
  }, [supabaseReady]);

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

  const handleSaveWorkerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const newProfile: DemoWorkerProfile = {
      id: user.id,
      name: user.name,
      village: user.village || "Pune",
      district: district || "PUNE",
      skills: mySkills.split(",").map((s) => s.trim()).filter(Boolean),
      experience_years: Number(myExp),
      expected_wage_per_day: Number(myWage),
      available: myAvail,
      latitude: userLat,
      longitude: userLon,
      phone: user.phone || "",
    };

    if (!supabaseReady) {
      const updated = [newProfile, ...workers.filter((w) => w.id !== user.id)];
      window.localStorage.setItem(DEMO_WORKERS_KEY, JSON.stringify(updated));
      setWorkers(updated);
      setActiveTab("find");
      setMessage("Worker profile updated!");
      return;
    }

    const supabase = createClient();
    await supabase.from("worker_profiles").upsert(newProfile);
    setWorkers((prev) => [newProfile, ...prev.filter((w) => w.id !== user.id)]);
    setActiveTab("find");
    setMessage("Worker profile saved to Supabase!");
  };

  const handleSendWorkRequest = (w: DemoWorkerProfile) => {
    if (!user) return;
    const req: DemoWorkRequest = {
      id: `wreq-${Date.now()}`,
      worker_id: w.id,
      worker_name: w.name,
      farmer_id: user.id,
      farmer_name: user.name,
      village: user.village || "Pune",
      work_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      offered_wage: w.expected_wage_per_day,
      message: `Need farm work help near ${user.village || "Pune"}`,
      status: "pending",
    };
    const next = [req, ...requests];
    window.localStorage.setItem(DEMO_REQ_KEY, JSON.stringify(next));
    setRequests(next);
    setMessage(`Work request sent to ${w.name} (₹${w.expected_wage_per_day}/day)`);
    pushNotification({
      title: "Work Request Sent",
      message: `Requested ${w.name} at ₹${w.expected_wage_per_day}/day`,
      category: "job",
    });
  };

  const updateRequestStatus = (reqId: string, status: "accepted" | "rejected") => {
    const next = requests.map((r) => (r.id === reqId ? { ...r, status } : r));
    window.localStorage.setItem(DEMO_REQ_KEY, JSON.stringify(next));
    setRequests(next);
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
        subtitle={t.tiles.workersDesc}
        icon={UserCheck}
        bannerImage="/images/banner-yield.jpg"
        breadcrumbs={[{ label: "Agriculture Services" }, { label: t.nav.workers }]}
        actions={
          <>
            <button
              type="button"
              onClick={detectGps}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
            >
              <Navigation className="h-3.5 w-3.5 text-emerald-700" />
              {gpsLabel}
            </button>
            <div className="flex rounded-xl border border-emerald-200 bg-emerald-50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab("find")}
                className={`rounded-lg px-3 py-1.5 ${
                  activeTab === "find" ? "bg-emerald-600 text-white" : "text-emerald-900"
                }`}
              >
                Farmer: Find Workers
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className={`rounded-lg px-3 py-1.5 ${
                  activeTab === "profile" ? "bg-emerald-600 text-white" : "text-emerald-900"
                }`}
              >
                Worker: My Profile & Requests
              </button>
            </div>
          </>
        }
      />

      {message && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
          {message}
        </div>
      )}

      {activeTab === "profile" && (
        <form
          onSubmit={handleSaveWorkerProfile}
          className="rounded-2xl border border-emerald-300 bg-white p-5 shadow-sm space-y-3"
        >
          <h2 className="text-base font-bold text-emerald-950">Worker Skill & Wage Profile</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={mySkills}
              onChange={(e) => setMySkills(e.target.value)}
              placeholder="Skills (comma-separated)"
              className="rounded-xl border border-emerald-200 px-3 py-2 text-sm sm:col-span-2"
            />
            <input
              type="number"
              value={myWage}
              onChange={(e) => setMyWage(e.target.value)}
              placeholder="Expected ₹/day"
              className="rounded-xl border border-emerald-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="text-xs font-semibold text-emerald-900">
              Experience (years):{" "}
              <input
                type="number"
                value={myExp}
                onChange={(e) => setMyExp(e.target.value)}
                className="ml-1 w-16 rounded-lg border border-emerald-200 px-2 py-1"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
              <input
                type="checkbox"
                checked={myAvail}
                onChange={(e) => setMyAvail(e.target.checked)}
              />
              Available for work
            </label>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
            >
              Save Profile
            </button>
          </div>
        </form>
      )}

      <MaharashtraMap
        centerLat={userLat}
        centerLon={userLon}
        markers={markers}
        selectedId={selectedMapId}
        onSelect={(id) => setSelectedMapId(id)}
        heightClass="h-60"
      />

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

        {enrichedWorkers.length === 0 ? (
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
                      w.available
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-gray-200 text-gray-700"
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
                  Experience: <strong>{w.experience_years} yrs</strong>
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

        {/* Direct Work Requests Tracker */}
        {requests.length > 0 && (
          <div className="mt-6 border-t border-emerald-200 pt-5">
            <h2 className="mb-3 text-base font-bold text-emerald-950">
              Direct Work Requests ({requests.length})
            </h2>
            <div className="space-y-2">
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3 text-xs"
                >
                  <div>
                    <strong>{r.farmer_name}</strong> → <strong>{r.worker_name}</strong> ·{" "}
                    {r.village} · {r.work_date} · ₹{r.offered_wage}/day
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-bold uppercase text-emerald-900">
                      {r.status}
                    </span>
                    {r.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateRequestStatus(r.id, "accepted")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                        >
                          <Check className="h-3 w-3" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRequestStatus(r.id, "rejected")}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-2.5 py-1 font-bold text-red-700"
                        >
                          <X className="h-3 w-3" /> Reject
                        </button>
                      </>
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

