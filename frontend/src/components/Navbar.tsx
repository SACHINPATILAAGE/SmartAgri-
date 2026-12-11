"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sprout, LogOut, LogIn, User } from "lucide-react";
import { useLanguage, Lang } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";

const LANG_OPTIONS: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी" },
  { code: "mr", label: "मराठी" },
];

export default function Navbar() {
  const pathname = usePathname();
  const { lang, setLang, t } = useLanguage();
  const { user, signOut } = useAuth();

  const links = [
    { href: "/", label: t.nav.dashboard },
    { href: "/disease", label: t.nav.disease },
    { href: "/recommend", label: t.nav.recommend },
    { href: "/yield", label: t.nav.yield },
    { href: "/prices", label: t.nav.prices },
    { href: "/dss", label: t.nav.dss },
    { href: "/rental", label: t.nav.rental },
    { href: "/jobs", label: t.nav.jobs },
    { href: "/workers", label: t.nav.workers },
    { href: "/advise", label: t.nav.advise },
    { href: "/admin", label: t.nav.admin },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Sprout className="h-6 w-6" />
          </span>
          <div>
            <div className="text-lg font-bold leading-tight text-emerald-950">
              {t.appName}
            </div>
            <div className="hidden text-xs text-emerald-700 sm:block">
              {t.tagline}
            </div>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {/* Language Switch */}
          <div className="flex rounded-xl border border-emerald-200 bg-emerald-50 p-1">
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLang(opt.code)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition sm:text-sm ${
                  lang === opt.code
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-emerald-800 hover:bg-emerald-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 sm:text-sm"
              >
                <User className="h-4 w-4 text-emerald-700" />
                <span className="max-w-[120px] truncate">{user.name}</span>
                <span className="rounded-md bg-emerald-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-900">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                title={t.nav.logout}
                className="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 sm:text-sm"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">{t.nav.logout}</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <LogIn className="h-4 w-4" />
              {t.nav.login}
            </Link>
          )}
        </div>
      </div>

      {/* Sub-navigation bar */}
      <nav className="border-t border-emerald-100 bg-emerald-50/70">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-1.5">
          {links.map((l) => {
            const active =
              l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  active
                    ? "bg-emerald-700 text-white shadow-sm"
                    : "text-emerald-900 hover:bg-emerald-100"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}

