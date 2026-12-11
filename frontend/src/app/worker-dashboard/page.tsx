"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Briefcase,
  Calendar,
  Check,
  ClipboardCheck,
  History,
  IndianRupee,
  MapPin,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, LoadingState, ErrorState, EmptyState } from "@/components/ui/Primitives";

interface WorkerAppRow {
  id: string;
  job_id: string;
  job_title: string;
  job_village: string;
  wage_per_day: number;
  work_date: string;
  farmer_name: string;
  note: string;
  status: "pending" | "accepted" | "rejected";
}

interface WorkRequestRow {
  id: string;
  worker_id: string;
  farmer_id: string;
  farmer_name: string;
  village: string;
  work_date: string;
  offered_wage: number;
  message: string;
  status: "pending" | "accepted" | "rejected" | "completed";
}

function WorkerDashboardInner() {
  const { user, updateProfile } = useAuth();
  const { notifications, refreshNotifications } = useNotifications();

  const [applications, setApplications] = useState<WorkerAppRow[]>([]);
  const [requests, setRequests] = useState<WorkRequestRow[]>([]);
  const [openJobsCount, setOpenJobsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingAvail, setSavingAvail] = useState(false);

  const loadWorkerData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appsRes, reqsRes, jobsRes] = await Promise.all([
        apiFetch("/applications/mine"),
        apiFetch("/work-requests"),
        apiFetch("/jobs"),
      ]);
      if (appsRes.ok) {
        const d = await appsRes.json();
        setApplications(d.applications || []);
      }
      if (reqsRes.ok) {
        const d = await reqsRes.json();
        setRequests(d.requests || []);
      }
      if (jobsRes.ok) {
        const d = await jobsRes.json();
        const open = (d.jobs || []).filter((j: { status: string }) => j.status === "open");
        setOpenJobsCount(open.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load worker data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkerData();
  }, [loadWorkerData]);

  const handleRequestAction = async (reqId: string, nextStatus: "accepted" | "rejected") => {
    setError(null);
    try {
      const res = await apiFetch(`/work-requests/${reqId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Action failed");
      }
      setRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, status: nextStatus } : r))
      );
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update request");
    }
  };

  const toggleAvailability = async () => {
    if (!user) return;
    setSavingAvail(true);
    try {
      const currentAvail = user.workerProfile?.available ?? true;
      await updateProfile({ available: !currentAvail });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle availability");
    } finally {
      setSavingAvail(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "pending");
  const historyRequests = requests.filter((r) => r.status !== "pending");
  const acceptedApps = applications.filter((a) => a.status === "accepted");
  const isAvailable = user?.workerProfile?.available ?? true;

  return (
    <div className="space-y-6">
      <PageHeader
        category="Worker Workspace"
        title={`Namaste, ${user?.firstName || user?.name} (Farm Worker)`}
        subtitle={`${user?.village || ""}, ${user?.district || "Maharashtra"} · Manage job applications, work offers, and your daily availability.`}
        icon={UserCheck}
        bannerImage="/images/banner-yield.jpg"
        breadcrumbs={[{ label: "Worker Dashboard" }]}
        actions={
          <>
            <button
              type="button"
              disabled={savingAvail}
              onClick={toggleAvailability}
              className={`rounded-xl px-4 py-2 text-xs font-bold shadow-xs transition ${
                isAvailable
                  ? "bg-emerald-500 text-emerald-950 hover:bg-emerald-400"
                  : "bg-amber-400 text-amber-950 hover:bg-amber-300"
              }`}
            >
              {isAvailable ? "Status: Available for Work" : "Status: Busy / Unavailable"}
            </button>
            <Link
              href="/jobs"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-950 hover:bg-emerald-50"
            >
              <Briefcase className="h-4 w-4" />
              Browse Farm Jobs ({openJobsCount})
            </Link>
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25"
            >
              <User className="h-4 w-4" />
              Worker Profile
            </Link>
          </>
        }
      />

      {error && <ErrorState message={error} />}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-emerald-700">Available Open Jobs</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-950">{openJobsCount}</div>
          <Link href="/jobs" className="mt-2 inline-block text-xs font-bold text-emerald-700 hover:underline">
            Apply now →
          </Link>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-emerald-700">My Job Applications</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-950">{applications.length}</div>
          <div className="mt-1 text-xs text-emerald-700">{acceptedApps.length} accepted</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-emerald-700">Pending Work Offers</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">{pendingRequests.length}</div>
          <div className="mt-1 text-xs text-emerald-700">Direct farmer offers</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase text-emerald-700">Expected Daily Wage</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-950">
            ₹{user?.workerProfile?.expectedWagePerDay || 550}/day
          </div>
          <div className="mt-1 text-xs text-emerald-700">
            {user?.workerProfile?.experienceYears || 1} yrs experience
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading jobs, applications, and work requests..." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left 2 cols: Direct Work Requests + My Job Applications */}
          <div className="space-y-6 lg:col-span-2">
            {/* Received Work Requests */}
            <section id="requests" className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-emerald-950">
                  <UserCheck className="h-5 w-5 text-emerald-700" />
                  Received Work Requests ({requests.length})
                </h2>
              </div>

              {requests.length === 0 ? (
                <EmptyState
                  title="No direct work requests yet"
                  description="Keep your availability enabled and browse open jobs while farmers discover your profile."
                />
              ) : (
                <div className="space-y-3">
                  {requests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 text-sm"
                    >
                      <div className="space-y-1">
                        <div className="font-bold text-emerald-950">
                          From: {req.farmer_name} · <span className="text-emerald-700">{req.village}</span>
                        </div>
                        <p className="text-xs text-emerald-900">{req.message}</p>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-emerald-800">
                          <span className="flex items-center gap-1">
                            <IndianRupee className="h-3.5 w-3.5" /> ₹{req.offered_wage}/day
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" /> {req.work_date}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {req.status === "pending" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRequestAction(req.id, "accepted")}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" /> Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestAction(req.id, "rejected")}
                              className="inline-flex items-center gap-1 rounded-xl bg-red-100 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-200"
                            >
                              <X className="h-3.5 w-3.5" /> Reject
                            </button>
                          </>
                        ) : (
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                              req.status === "accepted" || req.status === "completed"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {req.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* My Job Applications */}
            <section id="applications" className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-emerald-950">
                  <ClipboardCheck className="h-5 w-5 text-emerald-700" />
                  My Applications ({applications.length})
                </h2>
                <Link href="/jobs" className="text-xs font-bold text-emerald-700 hover:underline">
                  Find more jobs →
                </Link>
              </div>

              {applications.length === 0 ? (
                <EmptyState
                  title="You have not applied to any farm jobs yet"
                  description="Explore open daily-wage farm jobs nearby and submit an application in one click."
                />
              ) : (
                <div className="space-y-3">
                  {applications.map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-white p-4 text-xs shadow-2xs"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-emerald-950">{app.job_title}</div>
                        <div className="flex flex-wrap items-center gap-3 text-emerald-700">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" /> {app.job_village}
                          </span>
                          <span>Farmer: {app.farmer_name}</span>
                          <span>₹{app.wage_per_day}/day · {app.work_date}</span>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                          app.status === "accepted"
                            ? "bg-emerald-100 text-emerald-800"
                            : app.status === "rejected"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Notifications + Worker Profile Card + Work History */}
          <div className="space-y-6">
            <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-900">
                <Bell className="h-4 w-4 text-emerald-700" />
                Work Alerts
              </h2>
              <div className="space-y-2">
                {notifications.length === 0 ? (
                  <p className="text-xs text-emerald-700">No alerts yet.</p>
                ) : (
                  notifications.slice(0, 4).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs"
                    >
                      <div className="font-bold text-emerald-950">{n.title}</div>
                      <div className="mt-0.5 text-emerald-800">{n.message}</div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section id="history" className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-900">
                <History className="h-4 w-4 text-emerald-700" />
                Work History & Skills
              </h2>
              <div className="mb-3 flex flex-wrap gap-1.5">
                {(user?.workerProfile?.skills || ["Harvesting"]).map((sk) => (
                  <span
                    key={sk}
                    className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"
                  >
                    {sk}
                  </span>
                ))}
              </div>
              <div className="space-y-2 text-xs text-emerald-800">
                {acceptedApps.length === 0 && historyRequests.length === 0 ? (
                  <p>No completed or accepted work history yet.</p>
                ) : (
                  <>
                    {acceptedApps.map((a) => (
                      <div key={a.id} className="rounded-xl bg-emerald-50/70 p-2.5">
                        <strong>{a.job_title}</strong> ({a.work_date}) — ₹{a.wage_per_day}/day
                      </div>
                    ))}
                    {historyRequests.map((r) => (
                      <div key={r.id} className="rounded-xl bg-emerald-50/70 p-2.5">
                        <strong>{r.farmer_name}</strong> ({r.village} · {r.work_date}) —{" "}
                        <span className="uppercase font-bold">{r.status}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkerDashboardPage() {
  return (
    <RouteGuard allowedRoles={["worker"]}>
      <WorkerDashboardInner />
    </RouteGuard>
  );
}

