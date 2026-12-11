"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, KeyRound, Mail } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { PageHeader, ErrorState } from "@/components/ui/Primitives";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await apiFetch("/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Unable to submit reset request");
      setInfo(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset request");
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch("/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          reset_code: resetCode,
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Password reset failed");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="Account Recovery"
        title="Forgot / Reset Password"
        subtitle="Request a cryptographic password reset code and set a new password securely."
        icon={KeyRound}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: "Login", href: "/login" }, { label: "Reset Password" }]}
      />

      <div className="mx-auto max-w-xl space-y-6">
        {error && <ErrorState message={error} />}
        {info && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
            {info}
          </div>
        )}

        {done ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="mt-3 text-lg font-bold text-emerald-950">Password Updated!</h2>
            <p className="mt-1 text-xs text-emerald-800">
              All previous sessions were revoked. Sign in with your new password.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Return to Sign In
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            <form
              onSubmit={handleRequestReset}
              className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm"
            >
              <h2 className="flex items-center gap-2 text-base font-bold text-emerald-950">
                <Mail className="h-4 w-4 text-emerald-700" />
                1. Request Reset Code
              </h2>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email"
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Request Reset Code
              </button>
            </form>

            <form
              onSubmit={handleCompleteReset}
              className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm"
            >
              <h2 className="flex items-center gap-2 text-base font-bold text-emerald-950">
                <KeyRound className="h-4 w-4 text-emerald-700" />
                2. Enter Reset Code & New Password
              </h2>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Registered email"
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                required
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="Reset code from email or Admin"
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 characters)"
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                Reset Password
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

