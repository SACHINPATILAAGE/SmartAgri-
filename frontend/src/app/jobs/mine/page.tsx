"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ClipboardList, Loader2, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { DEMO_JOBS, DemoJob, DemoApplication } from "@/lib/config";

const DEMO_JOBS_KEY = "smart_agri_demo_jobs";
const DEMO_APPS_KEY = "smart_agri_demo_applications";

interface JobWithApps extends DemoJob {
  applications: {
    id: string;
    worker_id: string;
    worker_name: string;
    worker_village: string;
    note: string;
    status: string;
  }[];
}

export default function MyJobsPage() {
  const { t } = useLanguage();
  const { user, supabaseReady } = useAuth();
  const [jobs, setJobs] = useState<JobWithApps[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);

      if (!supabaseReady) {
        const jRaw = window.localStorage.getItem(DEMO_JOBS_KEY);
        const jList: DemoJob[] = jRaw ? JSON.parse(jRaw) : DEMO_JOBS;
        const aRaw = window.localStorage.getItem(DEMO_APPS_KEY);
        const aList: DemoApplication[] = aRaw ? JSON.parse(aRaw) : [];

        const mine = jList
          .filter((j) => j.farmer_id === user.id || j.farmer_id === null)
          .map((j) => ({
            ...j,
            applications: aList.filter((a) => a.job_id === j.id),
          }));

        if (active) {
          setJobs(mine);
          setLoading(false);
        }
        return;
      }

      try {
        const supabase = createClient();
        const { data: myJobs, error: jErr } = await supabase
          .from("jobs")
          .select("*")
          .eq("farmer_id", user.id)
          .order("created_at", { ascending: false });
        if (jErr) throw jErr;

        const jobIds = (myJobs || []).map((j: DemoJob) => j.id);
        let appsRows: {
          id: string;
          job_id: string;
          worker_id: string;
          note: string;
          status: string;
          profiles?: { name?: string; village?: string } | null;
        }[] = [];

        if (jobIds.length > 0) {
          const { data: aData, error: aErr } = await supabase
            .from("applications")
            .select("id, job_id, worker_id, note, status, profiles(name, village)")
            .in("job_id", jobIds);
          if (aErr) throw aErr;
          appsRows = (aData as typeof appsRows) || [];
        }

        const merged: JobWithApps[] = (myJobs || []).map((j: DemoJob) => ({
          ...j,
          applications: appsRows
            .filter((a) => a.job_id === j.id)
            .map((a) => ({
              id: a.id,
              worker_id: a.worker_id,
              worker_name: a.profiles?.name || "Worker",
              worker_village: a.profiles?.village || "Pune",
              note: a.note || "",
              status: a.status,
            })),
        }));

        if (active) setJobs(merged);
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

  const updateApplicationStatus = async (
    jobId: string,
    appId: string,
    nextStatus: "accepted" | "rejected"
  ) => {
    setError(null);
    try {
      if (!supabaseReady) {
        const aRaw = window.localStorage.getItem(DEMO_APPS_KEY);
        const aList: DemoApplication[] = aRaw ? JSON.parse(aRaw) : [];
        const updatedApps = aList.map((a) =>
          a.id === appId ? { ...a, status: nextStatus } : a
        );
        window.localStorage.setItem(DEMO_APPS_KEY, JSON.stringify(updatedApps));
      } else {
        const supabase = createClient();
        const { error: updErr } = await supabase
          .from("applications")
          .update({ status: nextStatus })
          .eq("id", appId);
        if (updErr) throw updErr;
      }

      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                applications: j.applications.map((a) =>
                  a.id === appId ? { ...a, status: nextStatus } : a
                ),
              }
            : j
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to All Jobs
      </Link>

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-700 text-white">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-emerald-950">{t.jobs.manageMine}</h1>
            <p className="text-sm text-emerald-700">
              Review worker applications and accept workers for your farm jobs.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {!user ? (
          <div className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
            {t.common.loginRequired}
          </div>
        ) : loading ? (
          <div className="mt-8 flex items-center justify-center gap-2 py-10 text-emerald-700">
            <Loader2 className="h-5 w-5 animate-spin" />
            {t.common.loading}
          </div>
        ) : jobs.length === 0 ? (
          <div className="mt-6 rounded-xl bg-emerald-50 p-6 text-center text-sm text-emerald-800">
            You have not posted any jobs yet. Go back to Post a Job.
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-emerald-950">{job.title}</h2>
                    <div className="text-xs text-emerald-700">
                      {job.village} · {job.work_date} · ₹{job.wage_per_day}/day · Needs{" "}
                      {job.workers_needed}
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-800">
                    {job.applications.length} {t.jobs.applicants}
                  </span>
                </div>

                {job.applications.length === 0 ? (
                  <div className="mt-3 text-xs text-emerald-700">
                    No applications yet.
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    {job.applications.map((app) => (
                      <div
                        key={app.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm"
                      >
                        <div>
                          <div className="text-sm font-bold text-emerald-950">
                            {app.worker_name}
                          </div>
                          <div className="text-xs text-emerald-700">
                            {app.worker_village}
                            {app.note ? ` · ${app.note}` : ""}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                              app.status === "accepted"
                                ? "bg-emerald-100 text-emerald-800"
                                : app.status === "rejected"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {app.status}
                          </span>
                          {app.status === "pending" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  updateApplicationStatus(job.id, app.id, "accepted")
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {t.jobs.accept}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateApplicationStatus(job.id, app.id, "rejected")
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                              >
                                <X className="h-3.5 w-3.5" />
                                {t.jobs.reject}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

