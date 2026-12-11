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
import { createClient } from "@/lib/supabase/client";
import { DEMO_JOBS, DemoJob, DemoApplication } from "@/lib/config";
import { PageHeader, ErrorState, LoadingState, EmptyState } from "@/components/ui/Primitives";

const DEMO_JOBS_KEY = "smart_agri_demo_jobs";
const DEMO_APPS_KEY = "smart_agri_demo_applications";

export default function JobsPage() {
  const { t } = useLanguage();
  const { user, supabaseReady } = useAuth();
  const { pushNotification } = useNotifications();

  const [jobs, setJobs] = useState<DemoJob[]>([]);
  const [appliedJobIds, setAppliedJobIds] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPostForm, setShowPostForm] = useState(false);

  // Post job fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [village, setVillage] = useState(user?.village || "Baramati");
  const [wage, setWage] = useState("550");
  const [workDate, setWorkDate] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [workersNeeded, setWorkersNeeded] = useState("4");
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);

      if (!supabaseReady) {
        const jRaw = window.localStorage.getItem(DEMO_JOBS_KEY);
        const jList: DemoJob[] = jRaw ? JSON.parse(jRaw) : DEMO_JOBS;
        if (!jRaw) window.localStorage.setItem(DEMO_JOBS_KEY, JSON.stringify(DEMO_JOBS));

        const aRaw = window.localStorage.getItem(DEMO_APPS_KEY);
        const aList: DemoApplication[] = aRaw ? JSON.parse(aRaw) : [];
        const map: Record<string, string> = {};
        aList
          .filter((a) => !user || a.worker_id === user.id)
          .forEach((a) => {
            map[a.job_id] = a.status;
          });

        if (active) {
          setJobs(jList);
          setAppliedJobIds(map);
          setLoading(false);
        }
        return;
      }

      try {
        const supabase = createClient();
        const { data: jobsData, error: jErr } = await supabase
          .from("jobs")
          .select("*")
          .order("created_at", { ascending: false });
        if (jErr) throw jErr;

        const map: Record<string, string> = {};
        if (user) {
          const { data: appsData } = await supabase
            .from("applications")
            .select("job_id, status")
            .eq("worker_id", user.id);
          (appsData || []).forEach((a: { job_id: string; status: string }) => {
            map[a.job_id] = a.status;
          });
        }
        if (active) {
          setJobs((jobsData as DemoJob[]) || []);
          setAppliedJobIds(map);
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
  }, [supabaseReady, user, t.common.error]);

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError(t.common.loginRequired);
      return;
    }
    setPosting(true);
    setError(null);
    try {
      if (!supabaseReady) {
        const newJob: DemoJob = {
          id: `demo-job-${Date.now()}`,
          farmer_id: user.id,
          farmer_name: user.name,
          title,
          description,
          village,
          wage_per_day: Number(wage),
          work_date: workDate,
          workers_needed: Number(workersNeeded),
          status: "open",
        };
        const updated = [newJob, ...jobs];
        window.localStorage.setItem(DEMO_JOBS_KEY, JSON.stringify(updated));
        setJobs(updated);
        setShowPostForm(false);
        setTitle("");
        setDescription("");
        return;
      }

      const supabase = createClient();
      const { data, error: insErr } = await supabase
        .from("jobs")
        .insert({
          farmer_id: user.id,
          farmer_name: user.name,
          title,
          description,
          village,
          wage_per_day: Number(wage),
          work_date: workDate,
          workers_needed: Number(workersNeeded),
          status: "open",
        })
        .select()
        .single();
      if (insErr) throw insErr;
      setJobs((prev) => [data as DemoJob, ...prev]);
      setShowPostForm(false);
      setTitle("");
      setDescription("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setPosting(false);
    }
  };

  const handleApply = async (jobId: string) => {
    if (!user) {
      setError(t.common.loginRequired);
      return;
    }
    setError(null);
    try {
      if (!supabaseReady) {
        const aRaw = window.localStorage.getItem(DEMO_APPS_KEY);
        const aList: DemoApplication[] = aRaw ? JSON.parse(aRaw) : [];
        const newApp: DemoApplication = {
          id: `demo-app-${Date.now()}`,
          job_id: jobId,
          worker_id: user.id,
          worker_name: user.name,
          worker_village: user.village,
          note: "Available for full day shift.",
          status: "pending",
        };
        window.localStorage.setItem(DEMO_APPS_KEY, JSON.stringify([newApp, ...aList]));
        setAppliedJobIds((prev) => ({ ...prev, [jobId]: "pending" }));
        pushNotification({
          title: "Job Application Submitted",
          message: "Your application status is now pending farmer review.",
          category: "job",
        });
        return;
      }

      const supabase = createClient();
      const { error: appErr } = await supabase.from("applications").insert({
        job_id: jobId,
        worker_id: user.id,
        note: "Available for work",
        status: "pending",
      });
      if (appErr) throw appErr;
      setAppliedJobIds((prev) => ({ ...prev, [jobId]: "pending" }));
      pushNotification({
        title: "Job Application Submitted",
        message: "Your application has been saved.",
        category: "job",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="Agriculture Services"
        title={t.jobs.title}
        subtitle={t.jobs.subtitle}
        icon={Users}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: "Agriculture Services" }, { label: t.nav.jobs }]}
        actions={
          <>
            <Link
              href="/jobs/mine"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
            >
              <ClipboardList className="h-4 w-4" />
              Farmer: {t.jobs.manageMine}
            </Link>
            <button
              type="button"
              onClick={() => setShowPostForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Farmer: {t.jobs.postJob}
            </button>
          </>
        }
      />

      {showPostForm && (
        <form
          onSubmit={handlePostJob}
          className="rounded-2xl border border-emerald-300 bg-white p-6 shadow-sm space-y-4"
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
          Open Agricultural Jobs (Worker View)
        </h2>

        {error && <div className="mt-4"><ErrorState message={error} /></div>}

        {loading ? (
          <div className="mt-6"><LoadingState label={t.common.loading} /></div>
        ) : jobs.length === 0 ? (
          <div className="mt-6"><EmptyState title="No open farm jobs right now" /></div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {jobs.map((job) => {
              const appStatus = appliedJobIds[job.id];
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

                    {isOwnJob ? (
                      <Link
                        href="/jobs/mine"
                        className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
                      >
                        {t.jobs.applicants}
                      </Link>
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

