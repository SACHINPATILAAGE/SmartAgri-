"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, KeyRound, LogIn } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { getRoleHomePath } from "@/lib/api";
import { PageHeader } from "@/components/ui/Primitives";

const SEEDED_TEST_ACCOUNTS = [
  { label: "Farmer", email: "farmer@krishisetu.in", pass: "Farmer@123" },
  { label: "Farm Worker", email: "worker@krishisetu.in", pass: "Worker@123" },
  { label: "Equip Owner", email: "owner@krishisetu.in", pass: "Owner@123" },
  { label: "Admin", email: "admin@krishisetu.in", pass: "Admin@123" },
];

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { user, login, sessionExpired, clearSessionExpired } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpired();
    setLoading(true);
    try {
      const authenticatedUser = await login(email.trim(), password);
      router.push(getRoleHomePath(authenticatedUser.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="Secure Account Access"
        title={t.auth.signInTitle}
        subtitle="Sign in with your verified credentials to access your role-specific KrishiSetu workspace."
        icon={LogIn}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: t.nav.login }]}
      />

      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        {sessionExpired && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            Your previous session expired or was revoked. Please sign in again.
          </div>
        )}

        {user && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Signed in as <strong>{user.name}</strong> ({user.role})
            </span>
            <Link
              href={getRoleHomePath(user.role)}
              className="font-bold text-emerald-700 hover:underline"
            >
              Open My Dashboard →
            </Link>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-semibold text-emerald-950">
              {t.auth.email}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="farmer@krishisetu.in"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-sm font-semibold text-emerald-950">
                {t.auth.password}
              </label>
              <Link
                href="/forgot-password"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <KeyRound className="h-3 w-3" />
                Forgot Password?
              </Link>
            </div>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-600 py-3 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? t.common.loading : t.auth.signInBtn}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100 pt-4 text-xs">
          <Link href="/register" className="font-bold text-emerald-700 hover:underline">
            {t.auth.switchToSignUp} →
          </Link>
          <Link href="/support" className="font-semibold text-emerald-700 hover:underline">
            Need help signing in?
          </Link>
        </div>

        {/* Seeded Test Accounts Reference (fills form for real backend verification) */}
        <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            Seeded RBAC Accounts (Authenticates via Backend Password Hash)
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SEEDED_TEST_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.pass);
                  setError(null);
                }}
                className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-bold text-emerald-950 hover:bg-emerald-50"
              >
                <div>{acc.label}</div>
                <div className="truncate font-normal text-emerald-700">{acc.email}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
