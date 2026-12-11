"use client";

import { useEffect, useState } from "react";
import { Check, ClipboardList, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { DemoJob } from "@/lib/config";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, LoadingState, ErrorState, EmptyState } from "@/components/ui/Primitives";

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

function MyJobsInner() {
  const { t } = useLanguage();
  const [jobs, setJobs] = useState<JobWithApps[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch("/jobs/mine");
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.detail || `Failed to load jobs (${res.status})`);
        }
        const data = await res.json();
        if (active) setJobs((data.jobs as JobWithApps[]) || []);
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

  const updateApplicationStatus = async (
    jobId: string,
    appId: string,
    nextStatus: "accepted" | "rejected"
  ) => {
    setError(null);
    try {
      const res = await apiFetch(`/applications/${appId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || "Failed to update application");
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
    <div className="space-y-6">
      <PageHeader
        category="Agriculture Services"
        title={t.jobs.manageMine}
        subtitle="Review worker applications and accept workers for your farm jobs."
        icon={ClipboardList}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[
          { label: "Agriculture Services" },
          { label: t.nav.jobs, href: "/jobs" },
          { label: "My Posted Jobs" },
        ]}
      />

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        {error && <div className="mb-4"><ErrorState message={error} /></div>}

        {loading ? (
          <LoadingState label={t.common.loading} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="You have not posted any jobs yet"
            description="Go back to Farm Jobs to post your first agricultural work requirement."
          />
        ) : (
          <div className="space-y-4">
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
                  <div className="mt-3 text-xs text-emerald-700">No applications yet.</div>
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

export default function MyJobsPage() {
  return (
    <RouteGuard allowedRoles={["farmer", "admin"]}>
      <MyJobsInner />
    </RouteGuard>
  );
}
