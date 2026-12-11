"use client";

import React from "react";
import Link from "next/link";
import { Lock, LogIn, ShieldAlert, UserPlus } from "lucide-react";
import { useAuth, UserRole } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getRoleHomePath } from "@/lib/api";
import { LoadingState } from "@/components/ui/Primitives";

interface RouteGuardProps {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}

export default function RouteGuard({ allowedRoles, children }: RouteGuardProps) {
  const { user, loading, sessionExpired } = useAuth();
  const { t } = useLanguage();

  if (loading) {
    return <LoadingState label={t.common.loading} />;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-emerald-950">
            {sessionExpired ? "Session Expired" : "Authentication Required"}
          </h1>
          <p className="mt-2 text-sm text-emerald-800">
            {sessionExpired
              ? "Your secure session expired or was logged out. Please sign in again to continue."
              : "Please sign in or register an account to access protected KrishiSetu modules."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <LogIn className="h-4 w-4" />
              {t.nav.login}
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-5 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
            >
              <UserPlus className="h-4 w-4" />
              Register
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Public Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const homeHref = getRoleHomePath(user.role);
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">
            Unauthorized Role Access
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your signed-in role (<strong>{user.role}</strong>) does not have permission to open this section.
            {user.role === "worker"
              ? " Farm Worker accounts can only access Job Listings, Applications, Work Requests, and Worker Profile."
              : ""}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={homeHref}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Go to My Dashboard
            </Link>
            <Link
              href="/profile"
              className="rounded-xl border border-emerald-300 px-5 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
            >
              My Profile
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

