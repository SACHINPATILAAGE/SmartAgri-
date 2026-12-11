"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sprout, Tractor, Users, CheckCircle2, ShieldCheck, LogIn } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth, UserRole } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/ui/Primitives";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { user, supabaseReady, refreshProfile, setDemoUser } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("farmer");
  const [village, setVillage] = useState("Pune");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!supabaseReady) {
      setDemoUser({
        id: `demo-${role}-1`,
        email: email || `${role}@smartagri.demo`,
        name: name || `Demo ${role.charAt(0).toUpperCase() + role.slice(1)}`,
        role,
        state: "Maharashtra",
        district: "PUNE",
        taluka: village || "Pune",
        village: village || "Pune",
        phone: phone || "9876543210",
      });
      router.push("/");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "signin") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) throw signInErr;
        await refreshProfile();
        router.push("/");
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name, role, village, phone },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.user && data.session) {
          await supabase.from("profiles").upsert({
            id: data.user.id,
            name,
            role,
            village,
            phone,
          });
          await refreshProfile();
          router.push("/");
        } else {
          setMessage(
            "Account created! Check your email to confirm (or disable email confirmation in Supabase Auth for instant demo login)."
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  const quickSwitchDemo = (presetRole: UserRole, presetName: string, presetVillage: string) => {
    setDemoUser({
      id: `demo-${presetRole}-1`,
      email: `${presetRole}@smartagri.demo`,
      name: presetName,
      role: presetRole,
      state: "Maharashtra",
      district: "PUNE",
      taluka: presetVillage,
      village: presetVillage,
      phone: "9876543210",
    });
    if (presetRole === "admin") router.push("/admin");
    else router.push("/");
  };

  const roleCards: { value: UserRole; label: string; icon: typeof Sprout }[] = [
    { value: "farmer", label: t.auth.roleFarmer, icon: Sprout },
    { value: "worker", label: t.auth.roleWorker, icon: Users },
    { value: "owner", label: t.auth.roleOwner, icon: Tractor },
    { value: "admin", label: "Admin", icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        category="Account Access"
        title={mode === "signin" ? t.auth.signInTitle : t.auth.signUpTitle}
        subtitle={t.auth.welcome}
        icon={LogIn}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: "Login" }]}
      />

      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">

        {!supabaseReady && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="font-semibold">Demo Account Switcher (Offline / Local Mode)</div>
            <p className="mt-1 text-xs text-amber-800">
              Supabase keys are not configured yet in <code>.env.local</code>. Switch demo roles below to test Farmer, Worker, and Owner flows:
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => quickSwitchDemo("farmer", "Sachin Aage (Farmer)", "Baramati")}
                className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
              >
                Use Farmer
              </button>
              <button
                type="button"
                onClick={() => quickSwitchDemo("worker", "Omraje Shendage (Worker)", "Junnar")}
                className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
              >
                Use Worker
              </button>
              <button
                type="button"
                onClick={() => quickSwitchDemo("owner", "Tanisha Kawale (Owner)", "Shirur")}
                className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
              >
                Use Owner
              </button>
              <button
                type="button"
                onClick={() => quickSwitchDemo("admin", "Admin Reviewer", "Pune")}
                className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
              >
                Use Admin
              </button>
            </div>
          </div>
        )}

        {user && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Currently signed in as <strong>{user.name}</strong> ({user.role} · {user.village})
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "signup" && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-emerald-950">
                  {t.auth.role}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {roleCards.map((rc) => {
                    const Icon = rc.icon;
                    const active = role === rc.value;
                    return (
                      <button
                        key={rc.value}
                        type="button"
                        onClick={() => setRole(rc.value)}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs font-bold transition ${active
                            ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/30"
                            : "border-emerald-200 text-emerald-800 hover:bg-emerald-50/50"
                          }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{rc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-emerald-950">
                  {t.auth.name}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-emerald-950">
                    {t.auth.village}
                  </label>
                  <input
                    type="text"
                    required
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-emerald-950">
                    {t.auth.phone}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-sm font-semibold text-emerald-950">
              {t.auth.email}
            </label>
            <input
              type="email"
              required={supabaseReady}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="farmer@example.com"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-emerald-950">
              {t.auth.password}
            </label>
            <input
              type="password"
              required={supabaseReady}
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
            {loading
              ? t.common.loading
              : mode === "signin"
                ? t.auth.signInBtn
                : t.auth.signUpBtn}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError(null);
              setMessage(null);
            }}
            className="font-semibold text-emerald-700 hover:underline"
          >
            {mode === "signin" ? t.auth.switchToSignUp : t.auth.switchToSignIn}
          </button>
          <a
            href="/register"
            className="font-bold text-emerald-800 hover:underline"
          >
            Open 5-Step Farmer Registration →
          </a>
        </div>
      </div>
    </div>
  );
}

