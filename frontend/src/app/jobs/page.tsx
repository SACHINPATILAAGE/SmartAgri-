"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { DemoJob } from "@/lib/config";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, ErrorState, LoadingState, EmptyState } from "@/components/ui/Primitives";

interface JobRow extends DemoJob {
  my_application_status?: string | null;
}

function JobsInner() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { refreshNotifications } = useNotifications();

  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPostForm, setShowPostForm] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [village, setVillage] = useState(user?.village || "Baramati");
  const [wage, setWage] = useState("550");
  const [workDate, setWorkDate] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [workersNeeded, setWorkersNeeded] = useState("4");
  const [posting, setPosting] = useState(false);

  const canPost = user?.role === "farmer" || user?.role === "admin";
  const isWorker = user?.role === "worker";

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch("/jobs");
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.detail || `Failed to load jobs (${res.status})`);
        }
        const data = await res.json();
        if (active) setJobs((data.jobs as JobRow[]) || []);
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

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost) return;
    setPosting(true);
    setError(null);
    try {
      const res = await apiFetch("/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          village,
          district: user?.district || "PUNE",
          wage_per_day: Number(wage),
          work_date: workDate,
          workers_needed: Number(workersNeeded),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || "Failed to post job");
      setJobs((prev) => [data.job as JobRow, ...prev]);
      setShowPostForm(false);
      setTitle("");
      setDescription("");
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setPosting(false);
    }
  };

  const handleApply = async (jobId: string) => {
    if (!isWorker) return;
    setError(null);
    try {
      const res = await apiFetch(`/jobs/${jobId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Available for full-day agricultural work." }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || "Failed to submit application");
      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId ? { ...j, my_application_status: "pending" } : j
        )
      );
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category={isWorker ? "Worker Employment" : "Agriculture Services"}
        title={isWorker ? "Available Agricultural Jobs" : t.jobs.title}
        subtitle={
          isWorker
            ? "Browse open daily-wage farm jobs nearby and submit your application."
            : t.jobs.subtitle
        }
        icon={Users}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: t.nav.jobs }]}
        actions={
          canPost ? (
            <>
              <Link
                href="/jobs/mine"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
              >
                <ClipboardList className="h-4 w-4" />
                {t.jobs.manageMine}
              </Link>
              <button
                type="button"
                onClick={() => setShowPostForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                {t.jobs.postJob}
              </button>
            </>
          ) : (
            <Link
              href="/worker-dashboard#applications"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-950 hover:bg-emerald-50"
            >
              <ClipboardList className="h-4 w-4" />
              My Applications
            </Link>
          )
        }
      />

      {canPost && showPostForm && (
        <form
          onSubmit={handlePostJob}
          className="space-y-4 rounded-2xl border border-emerald-300 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-bold text-emerald-950">{t.jobs.postJob}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Job Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Onion Harvesting"
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Village
              </label>
              <input
                type="text"
                required
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Daily Wage (₹)
              </label>
              <input
                type="number"
                required
                min={100}
                value={wage}
                onChange={(e) => setWage(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  {t.jobs.workDate}
                </label>
                <input
                  type="date"
                  required
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  {t.jobs.workersNeeded}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={workersNeeded}
                  onChange={(e) => setWorkersNeeded(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Work details, timing, meals..."
              className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={posting}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {posting ? t.common.loading : t.jobs.postJob}
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-emerald-950">
          Open Agricultural Jobs ({jobs.length})
        </h2>

        {error && <div className="mt-4"><ErrorState message={error} /></div>}

        {loading ? (
          <div className="mt-6"><LoadingState label={t.common.loading} /></div>
        ) : jobs.length === 0 ? (
          <div className="mt-6"><EmptyState title="No open farm jobs right now" /></div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {jobs.map((job) => {
              const appStatus = job.my_application_status;
              const isOwnJob = Boolean(user && job.farmer_id === user.id);
              return (
                <div
                  key={job.id}
                  className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-bold text-emerald-950">{job.title}</h2>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold uppercase text-emerald-800">
                        {job.status}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-medium text-emerald-700">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {job.village}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {job.work_date}
                      </span>
                      <span>
                        {t.jobs.workersNeeded}: {job.workers_needed}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-emerald-900">
                      Posted by <strong>{job.farmer_name}</strong>
                      {job.description ? ` — ${job.description}` : ""}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-emerald-200/70 pt-3">
                    <div className="flex items-center text-xl font-extrabold text-emerald-900">
                      <IndianRupee className="h-4 w-4" />
                      {job.wage_per_day}
                      <span className="ml-1 text-xs font-medium text-emerald-700">
                        {t.jobs.wage}
                      </span>
                    </div>

                    {isOwnJob || canPost ? (
                      isOwnJob ? (
                        <Link
                          href="/jobs/mine"
                          className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
                        >
                          {t.jobs.applicants}
                        </Link>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700">
                          Open Listing
                        </span>
                      )
                    ) : appStatus ? (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3.5 py-2 text-xs font-bold text-emerald-900">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        {t.jobs.applied} ({appStatus})
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleApply(job.id)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                      >
                        {t.jobs.applyBtn}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function JobsPage() {
  return (
    <RouteGuard allowedRoles={["farmer", "worker", "admin"]}>
      <JobsInner />
    </RouteGuard>
  );
}
