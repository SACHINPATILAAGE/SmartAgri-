"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Check,
  Database,
  Megaphone,
  ShieldCheck,
  Trash2,
  Tractor,
  Users,
  X,
} from "lucide-react";
import { useAuth, UserProfile, UserRole } from "@/context/AuthContext";
import { DemoEquipment, DemoJob } from "@/lib/config";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { ErrorState, LoadingState } from "@/components/ui/Primitives";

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

interface AdminOverview {
  users_by_role: Record<string, number>;
  equipment_by_status: Record<string, number>;
  jobs_open: number;
  jobs_total: number;
  applications_total: number;
  bookings_total: number;
  work_requests_total: number;
  sms_otp_configured: boolean;
  sms_provider: string;
}

type AdminTab = "overview" | "users" | "jobs" | "equipment" | "reports";

function AdminConsoleInner() {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [jobs, setJobs] = useState<DemoJob[]>([]);
  const [equipment, setEquipment] = useState<DemoEquipment[]>([]);
  const [metrics, setMetrics] = useState<ModelMetricsPayload | null>(null);
  const [healthOk, setHealthOk] = useState<boolean | null>(null);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Announcement form
  const [annTitle, setAnnTitle] = useState("");
  const [annMsg, setAnnMsg] = useState("");
  const [annRole, setAnnRole] = useState<"all" | "farmer" | "worker" | "owner">("all");

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, uRes, jRes, eqRes, mRes, hRes] = await Promise.all([
        apiFetch("/admin/overview"),
        apiFetch("/admin/users"),
        apiFetch("/admin/jobs"),
        apiFetch("/admin/equipment"),
        apiFetch("/models/metrics"),
        apiFetch("/health"),
      ]);

      if (ovRes.ok) setOverview(await ovRes.json());
      if (uRes.ok) setUsers((await uRes.json()).users || []);
      if (jRes.ok) setJobs((await jRes.json()).jobs || []);
      if (eqRes.ok) setEquipment((await eqRes.json()).items || []);
      if (mRes.ok) setMetrics(await mRes.json());
      if (hRes.ok) {
        const hd = await hRes.json();
        setHealthOk(hd?.status === "ok");
      } else {
        setHealthOk(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin console");
      setHealthOk(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleVerifyEquipment = async (id: string, nextStatus: "verified" | "rejected") => {
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/admin/equipment/${id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, remarks: `Reviewed by ${currentUser?.name}` }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to update verification");
      setEquipment((prev) =>
        prev.map((eq) => (eq.id === id ? { ...eq, verification_status: nextStatus } : eq))
      );
      setNotice(`Equipment marked as ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to verify equipment");
    }
  };

  const handleToggleUserActive = async (target: UserProfile) => {
    setError(null);
    setNotice(null);
    try {
      const nextActive = !(target.isActive ?? true);
      const res = await apiFetch(`/admin/users/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to update user status");
      const data = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === target.id ? data.user : u)));
      setNotice(`Account ${target.email} is now ${nextActive ? "active" : "suspended"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user");
    }
  };

  const handleRoleChange = async (targetId: string, nextRole: UserRole) => {
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/admin/users/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to update role");
      const data = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === targetId ? data.user : u)));
      setNotice(`Updated user role to ${nextRole}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role");
    }
  };

  const handleIssueResetCode = async (target: UserProfile) => {
    setError(null);
    try {
      const res = await apiFetch(`/admin/users/${target.id}/reset-token`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to issue reset token");
      const d = await res.json();
      setNotice(
        `Temporary 15-min password reset code for ${d.email}: ${d.reset_code} (deliver securely to the user for /forgot-password).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to issue reset code");
    }
  };

  const handleJobStatus = async (jobId: string, status: string) => {
    setError(null);
    try {
      const res = await apiFetch(`/admin/jobs/${jobId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to update job");
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status } : j)));
      setNotice(`Job marked ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update job");
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setError(null);
    try {
      const res = await apiFetch(`/admin/jobs/${jobId}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to delete job");
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      setNotice("Job removed by administrator.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete job");
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch("/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: annTitle, message: annMsg, target_role: annRole }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to send announcement");
      setAnnTitle("");
      setAnnMsg("");
      setNotice(`Announcement broadcast sent to '${annRole}' users.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to broadcast");
    }
  };

  const filteredUsers =
    roleFilter === "all" ? users : users.filter((u) => u.role === roleFilter);
  const priceBench = metrics?.evaluation_report?.market_price_model;
  const yieldBench = metrics?.evaluation_report?.yield_model;

  return (
    <div className="space-y-6">
      {/* Administrative Header */}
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
              User Governance, Farmer/Worker Oversight, Job Moderation, Equipment Verification & Analytics
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold">
          <Activity className={`h-4 w-4 ${healthOk ? "text-emerald-400" : "text-red-400"}`} />
          <span>System: {healthOk ? "Healthy (5/5 Models Online)" : "Check Backend"}</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["overview", "Overview & Platform"],
            ["users", `Users, Farmers & Workers (${users.length})`],
            ["jobs", `Jobs (${jobs.length})`],
            ["equipment", `Equipment Verification (${equipment.length})`],
            ["reports", "Reports & ML Analytics"],
          ] as [AdminTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === key
                ? "bg-slate-900 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <ErrorState message={error} />}
      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-950">
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingState label="Loading Admin Control Center..." />
      ) : (
        <>
          {/* OVERVIEW & PLATFORM MANAGEMENT */}
          {tab === "overview" && (
            <div className="space-y-6">
              {overview && (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-bold uppercase text-slate-500">Farmers</div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-900">
                      {overview.users_by_role.farmer || 0}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-bold uppercase text-slate-500">Workers</div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-900">
                      {overview.users_by_role.worker || 0}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-bold uppercase text-slate-500">Open Jobs</div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-900">
                      {overview.jobs_open}/{overview.jobs_total}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-bold uppercase text-slate-500">Pending Eq</div>
                    <div className="mt-1 text-2xl font-extrabold text-amber-600">
                      {overview.equipment_by_status.pending || 0}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-bold uppercase text-slate-500">Bookings</div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-900">
                      {overview.bookings_total}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] font-bold uppercase text-slate-500">SMS OTP</div>
                    <div className="mt-1 text-sm font-extrabold text-slate-900">
                      {overview.sms_otp_configured ? overview.sms_provider.toUpperCase() : "Not Set"}
                    </div>
                  </div>
                </div>
              )}

              {/* Platform Broadcast Announcement */}
              <form
                onSubmit={handleSendAnnouncement}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
              >
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Megaphone className="h-5 w-5 text-emerald-700" />
                  Platform Notification Broadcast
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement Title"
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-slate-500 sm:col-span-2"
                  />
                  <select
                    value={annRole}
                    onChange={(e) => setAnnRole(e.target.value as typeof annRole)}
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold outline-none focus:border-slate-500"
                  >
                    <option value="all">All Users</option>
                    <option value="farmer">Farmers Only</option>
                    <option value="worker">Farm Workers Only</option>
                    <option value="owner">Equipment Owners Only</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  required
                  value={annMsg}
                  onChange={(e) => setAnnMsg(e.target.value)}
                  placeholder="Write important weather, mandi, or employment announcement..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-slate-500"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Send Role Notification
                </button>
              </form>
            </div>
          )}

          {/* USER, FARMER & WORKER MANAGEMENT */}
          {tab === "users" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Users className="h-5 w-5 text-slate-700" />
                  User, Farmer & Worker Management ({filteredUsers.length})
                </h2>
                <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                  {["all", "farmer", "worker", "owner", "admin"].map((rf) => (
                    <button
                      key={rf}
                      type="button"
                      onClick={() => setRoleFilter(rf)}
                      className={`rounded-lg px-3 py-1.5 capitalize ${
                        roleFilter === rf
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      {rf}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr>
                      <th className="px-4 py-2.5">User</th>
                      <th className="px-4 py-2.5">Location & Details</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-bold text-slate-900">{u.name}</div>
                          <div className="text-slate-500">
                            {u.email} · {u.phone}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          <div>
                            {u.village}, {u.district}
                          </div>
                          {u.role === "farmer" && u.landAreaHa && (
                            <div className="text-[11px] text-emerald-700">
                              {u.landAreaHa} ha · {u.soilType}
                            </div>
                          )}
                          {u.role === "worker" && u.workerProfile && (
                            <div className="text-[11px] text-emerald-700">
                              ₹{u.workerProfile.expectedWagePerDay}/day · {u.workerProfile.skills.join(", ")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold uppercase"
                          >
                            <option value="farmer">farmer</option>
                            <option value="worker">worker</option>
                            <option value="owner">owner</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              u.isActive !== false
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {u.isActive !== false ? "Active" : "Suspended"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleUserActive(u)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 font-bold text-slate-800 hover:bg-slate-100"
                            >
                              {u.isActive !== false ? "Suspend" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleIssueResetCode(u)}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800 hover:bg-emerald-100"
                            >
                              Reset Code
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* JOB MANAGEMENT */}
          {tab === "jobs" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">
                Platform Job Management ({jobs.length} Postings)
              </h2>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr>
                      <th className="px-4 py-2.5">Job Title</th>
                      <th className="px-4 py-2.5">Farmer & Village</th>
                      <th className="px-4 py-2.5">Wage & Date</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jobs.map((j) => (
                      <tr key={j.id}>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{j.title}</td>
                        <td className="px-4 py-2.5">
                          {j.farmer_name} · {j.village}
                        </td>
                        <td className="px-4 py-2.5">
                          ₹{j.wage_per_day}/day · {j.work_date}
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            value={j.status}
                            onChange={(e) => handleJobStatus(j.id, e.target.value)}
                            className="rounded-lg border border-slate-200 px-2 py-1 font-bold uppercase"
                          >
                            <option value="open">open</option>
                            <option value="filled">filled</option>
                            <option value="closed">closed</option>
                          </select>
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteJob(j.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-2.5 py-1 font-bold text-red-700 hover:bg-red-200"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* EQUIPMENT VERIFICATION */}
          {tab === "equipment" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
                <Tractor className="h-5 w-5 text-slate-700" />
                Equipment Verification Queue ({equipment.length} Listings)
              </h2>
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
                                onClick={() => handleVerifyEquipment(eq.id, "verified")}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-700"
                              >
                                <Check className="h-3 w-3" /> Verify
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVerifyEquipment(eq.id, "rejected")}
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
            </div>
          )}

          {/* REPORTS & ML ANALYTICS */}
          {tab === "reports" && (
            <div className="space-y-6">
              {metrics && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {Object.entries(metrics.models_loaded).map(([k, ok]) => (
                    <div
                      key={k}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-xs"
                    >
                      <div className="font-bold uppercase text-slate-500">
                        {k.replace(/_/g, " ")}
                      </div>
                      <div className={`mt-1 font-extrabold ${ok ? "text-emerald-700" : "text-red-600"}`}>
                        {ok ? "ONLINE" : "OFFLINE"}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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
          )}
        </>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <RouteGuard allowedRoles={["admin"]}>
      <AdminConsoleInner />
    </RouteGuard>
  );
}
