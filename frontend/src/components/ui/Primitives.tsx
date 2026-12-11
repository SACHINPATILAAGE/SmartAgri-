"use client";

import Link from "next/link";
import { AlertTriangle, ChevronRight, Inbox, Loader2 } from "lucide-react";
import React from "react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PageHeader({
  title,
  subtitle,
  category,
  icon: Icon,
  breadcrumbs = [],
  actions,
  bannerImage,
  tone = "emerald",
}: {
  title: string;
  subtitle?: string;
  category?: string;
  icon?: React.ComponentType<{ className?: string }>;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  bannerImage?: string;
  tone?: "emerald" | "slate";
}) {
  const hasBanner = Boolean(bannerImage);

  return (
    <div className="space-y-3">
      {breadcrumbs.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-emerald-700"
        >
          <Link href="/" className="hover:text-emerald-950 hover:underline">
            Dashboard
          </Link>
          {breadcrumbs.map((b, i) => (
            <React.Fragment key={b.label + i}>
              <ChevronRight className="h-3.5 w-3.5 text-emerald-400" />
              {b.href ? (
                <Link href={b.href} className="hover:text-emerald-950 hover:underline">
                  {b.label}
                </Link>
              ) : (
                <span className="font-semibold text-emerald-950">{b.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      <div
        className={`relative overflow-hidden rounded-2xl border shadow-sm ${
          hasBanner
            ? "border-emerald-900/20 text-white"
            : tone === "slate"
            ? "border-slate-800 bg-slate-900 text-white"
            : "border-emerald-200/80 bg-white text-emerald-950"
        }`}
      >
        {bannerImage && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bannerImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              className={`absolute inset-0 ${
                tone === "slate"
                  ? "bg-gradient-to-r from-slate-950/92 via-slate-900/85 to-slate-900/70"
                  : "bg-gradient-to-r from-emerald-950/92 via-emerald-900/82 to-emerald-800/65"
              }`}
            />
          </>
        )}

        <div className="relative flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-7">
          <div className="flex items-start gap-4">
            {Icon && (
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-sm ${
                  hasBanner || tone === "slate"
                    ? "border border-white/20 bg-white/15 text-white backdrop-blur-sm"
                    : "bg-emerald-600 text-white"
                }`}
              >
                <Icon className="h-6 w-6" />
              </div>
            )}
            <div>
              {category && (
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    hasBanner || tone === "slate"
                      ? "bg-white/15 text-emerald-100 backdrop-blur-sm"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {category}
                </span>
              )}
              <h1 className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
                {title}
              </h1>
              {subtitle && (
                <p
                  className={`mt-1 max-w-2xl text-sm ${
                    hasBanner || tone === "slate"
                      ? "text-emerald-100/90"
                      : "text-emerald-800/80"
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          )}
        </div>
      </div>
    </div>
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-emerald-100 bg-white py-12 text-sm font-medium text-emerald-700 shadow-xs">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/40 px-6 py-12 text-center">
      <Inbox className="h-8 w-8 text-emerald-500" />
      <h3 className="mt-3 text-base font-bold text-emerald-950">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-xs text-emerald-800/80">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
