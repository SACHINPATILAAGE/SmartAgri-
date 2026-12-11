"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  Camera,
  ChevronDown,
  ClipboardCheck,
  Compass,
  HelpCircle,
  History,
  Home,
  IndianRupee,
  Info,
  Layers,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sprout,
  Tractor,
  TrendingUp,
  User,
  UserCheck,
  UserPlus,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { useLanguage, Lang } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { useNotifications } from "@/context/NotificationContext";
import { getRoleHomePath } from "@/lib/api";

const LANG_OPTIONS: { code: Lang; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिंदी" },
  { code: "mr", label: "मराठी" },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const { user, signOut } = useAuth();
  const { district, taluka, districtsMap, setLocation } = useLocation();
  const { notifications, unreadCount, markAllRead } = useNotifications();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navGroups = useMemo(() => {
    if (!user) {
      return [
        {
          title: t.nav.home,
          items: [
            { href: "/", label: t.nav.home, icon: Home },
            { href: "/#about", label: "About KrishiSetu", icon: Info },
            { href: "/#features", label: "Features Overview", icon: Layers },
            { href: "/#how-it-works", label: "How It Works", icon: Workflow },
            { href: "/support", label: t.nav.support, icon: HelpCircle },
          ],
        },
      ];
    }

    if (user.role === "worker") {
      return [
        {
          title: t.nav.home,
          items: [{ href: "/worker-dashboard", label: t.nav.workerDashboard, icon: Home }],
        },
        {
          title: t.nav.workerSpace,
          items: [
            { href: "/jobs", label: "Available Job Listings", icon: Briefcase },
            { href: "/worker-dashboard#applications", label: "My Applications", icon: ClipboardCheck },
            { href: "/worker-dashboard#requests", label: "Received Work Requests", icon: UserCheck },
            { href: "/worker-dashboard#history", label: "Work History", icon: History },
          ],
        },
        {
          title: t.nav.supportGroup,
          items: [
            { href: "/profile", label: "Worker Profile", icon: User },
            { href: "/support", label: t.nav.support, icon: HelpCircle },
          ],
        },
      ];
    }

    if (user.role === "owner") {
      return [
        {
          title: t.nav.agriServices,
          items: [
            { href: "/rental", label: t.nav.rental, icon: Tractor },
            { href: "/rental/new", label: "List Machinery", icon: UserPlus },
          ],
        },
        {
          title: t.nav.supportGroup,
          items: [
            { href: "/profile", label: t.nav.profile, icon: User },
            { href: "/support", label: t.nav.support, icon: HelpCircle },
          ],
        },
      ];
    }

    if (user.role === "admin") {
      return [
        {
          title: t.nav.adminSpace,
          items: [
            { href: "/admin", label: "Admin Control Center", icon: ShieldCheck },
          ],
        },
        {
          title: "Platform Modules",
          items: [
            { href: "/rental", label: t.nav.rental, icon: Tractor },
            { href: "/jobs", label: t.nav.jobs, icon: Users },
            { href: "/workers", label: t.nav.workers, icon: UserCheck },
          ],
        },
        {
          title: t.nav.supportGroup,
          items: [
            { href: "/profile", label: t.nav.profile, icon: User },
            { href: "/support", label: t.nav.support, icon: HelpCircle },
          ],
        },
      ];
    }

    // Farmer (full agricultural access)
    return [
      {
        title: t.nav.home,
        items: [{ href: "/", label: t.nav.dashboard, icon: Home }],
      },
      {
        title: t.nav.aiAgri,
        items: [
          { href: "/disease", label: t.nav.disease, icon: Camera },
          { href: "/recommend", label: t.nav.recommend, icon: Sprout },
          { href: "/yield", label: t.nav.yield, icon: TrendingUp },
        ],
      },
      {
        title: t.nav.marketInsights,
        items: [
          { href: "/prices", label: t.nav.prices, icon: IndianRupee },
          { href: "/dss", label: t.nav.dss, icon: Compass },
        ],
      },
      {
        title: t.nav.agriServices,
        items: [
          { href: "/rental", label: t.nav.rental, icon: Tractor },
          { href: "/jobs", label: t.nav.jobs, icon: Users },
          { href: "/workers", label: t.nav.workers, icon: UserCheck },
        ],
      },
      {
        title: t.nav.supportGroup,
        items: [
          { href: "/advise", label: t.nav.advise, icon: MessageSquareText },
          { href: "/profile", label: t.nav.profile, icon: User },
          { href: "/support", label: t.nav.support, icon: HelpCircle },
        ],
      },
    ];
  }, [user, t]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { modules: [], districts: [] as string[] };
    const flatModules = navGroups.flatMap((g) =>
      g.items.map((it) => ({ ...it, category: g.title }))
    );
    const modules = flatModules.filter(
      (m) =>
        m.label.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.href.toLowerCase().includes(q)
    );
    const canSearchDss = user && (user.role === "farmer" || user.role === "admin");
    const districts = canSearchDss
      ? Object.keys(districtsMap)
          .filter((d) => d.toLowerCase().includes(q))
          .slice(0, 5)
      : [];
    return { modules, districts };
  }, [searchQuery, navGroups, districtsMap, user]);

  const homeHref = user ? getRoleHomePath(user.role) : "/";

  const handleSignOut = async () => {
    setProfileOpen(false);
    await signOut();
    router.push("/");
  };

  const renderNavContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-5">
        <Link href={homeHref} onClick={onNavigate} className="flex items-center gap-2.5 px-1">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Sprout className="h-6 w-6" />
          </span>
          <div>
            <div className="text-base font-extrabold leading-tight text-emerald-950">
              {t.appName}
            </div>
            <div className="text-[11px] font-medium text-emerald-700">
              {user ? `${user.role.toUpperCase()} PORTAL` : "Maharashtra AgriTech"}
            </div>
          </div>
        </Link>

        {/* Active Shared Location Pill (only for authenticated Farmers/Workers/Owners) */}
        {user && (
          <Link
            href={user.role === "farmer" ? "/dss" : "/profile"}
            onClick={onNavigate}
            className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 hover:bg-emerald-100/70"
          >
            <span className="flex items-center gap-1.5 font-semibold truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span className="truncate">
                {user.taluka || taluka}, {user.district || district}
              </span>
            </span>
            <span className="text-[10px] font-bold uppercase text-emerald-700">
              Edit
            </span>
          </Link>
        )}

        <nav className="space-y-4">
          {navGroups.map((group) => (
            <div key={group.title}>
              <div className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700/80">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const cleanHref = item.href.split("#")[0];
                  const active =
                    item.href.includes("#")
                      ? false
                      : cleanHref === "/"
                      ? pathname === "/"
                      : pathname === cleanHref || pathname.startsWith(cleanHref + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                        active
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "text-emerald-900 hover:bg-emerald-50"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Footer Card: Guest CTA or Logged-in Role Status */}
      <div className="mt-6 border-t border-emerald-100 pt-4">
        {!user ? (
          <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <div className="text-xs font-bold text-emerald-950">
              Sign in for Full Access
            </div>
            <div className="flex flex-col gap-1.5">
              <Link
                href="/login"
                onClick={onNavigate}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t.nav.login}
              </Link>
              <Link
                href="/register"
                onClick={onNavigate}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {t.nav.register}
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2.5 text-xs">
            <div className="font-bold text-emerald-950 truncate">{user.name}</div>
            <div className="mt-0.5 flex items-center justify-between text-[11px] text-emerald-700">
              <span className="capitalize font-semibold">{user.role}</span>
              <span>{user.otpVerified ? "OTP Verified" : "Email Auth"}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4faf6] text-emerald-950">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 overflow-y-auto border-r border-emerald-200/80 bg-white lg:block">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 overflow-y-auto bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-emerald-800 hover:bg-emerald-50"
            >
              <X className="h-5 w-5" />
            </button>
            {renderNavContent(() => setDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 border-b border-emerald-200/80 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="rounded-xl border border-emerald-200 p-2 text-emerald-900 hover:bg-emerald-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Global Search (role-filtered) */}
              {user ? (
                <div className="relative w-full max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-emerald-600" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      user.role === "worker"
                        ? "Search jobs, requests, or worker profile..."
                        : "Search modules, crops, or Maharashtra district..."
                    }
                    className="w-full rounded-xl border border-emerald-200 bg-emerald-50/40 py-2 pl-9 pr-3 text-xs font-medium text-emerald-950 outline-none focus:border-emerald-500 focus:bg-white sm:text-sm"
                  />

                  {searchFocused && searchQuery.trim() && (
                    <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl border border-emerald-200 bg-white p-2 shadow-xl">
                      {searchResults.modules.length === 0 &&
                      searchResults.districts.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-emerald-700">
                          No matching items for your role.
                        </div>
                      ) : (
                        <>
                          {searchResults.modules.map((m) => (
                            <button
                              key={m.href}
                              type="button"
                              onMouseDown={() => {
                                setSearchQuery("");
                                router.push(m.href);
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-emerald-950 hover:bg-emerald-50"
                            >
                              <span>{m.label}</span>
                              <span className="text-[10px] text-emerald-600">
                                {m.category}
                              </span>
                            </button>
                          ))}
                          {searchResults.districts.map((d) => (
                            <button
                              key={d}
                              type="button"
                              onMouseDown={() => {
                                setLocation({ district: d });
                                setSearchQuery("");
                                router.push("/dss");
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-emerald-950 hover:bg-emerald-50"
                            >
                              <span>Set District: {d}</span>
                              <span className="text-[10px] text-emerald-600">
                                Maharashtra DSS
                              </span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs font-semibold text-emerald-800 sm:text-sm">
                  {t.tagline}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Language Switch (Available in all languages incl. mobile & guest) */}
              <div className="flex rounded-xl border border-emerald-200 bg-emerald-50 p-0.5">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition sm:text-xs ${
                      lang === opt.code
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-emerald-800 hover:bg-emerald-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Notification Center (Authenticated Only) */}
              {user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((v) => !v);
                      setProfileOpen(false);
                    }}
                    aria-label="Notifications"
                    className="relative rounded-xl border border-emerald-200 bg-white p-2 text-emerald-900 hover:bg-emerald-50"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 top-11 z-40 w-80 rounded-2xl border border-emerald-200 bg-white p-3 shadow-xl">
                      <div className="mb-2 flex items-center justify-between border-b border-emerald-100 pb-2">
                        <span className="text-xs font-bold text-emerald-950">
                          Notifications ({unreadCount} unread)
                        </span>
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="max-h-72 space-y-2 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="px-2 py-4 text-center text-xs text-emerald-700">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              className={`rounded-xl border p-2.5 text-xs ${
                                n.read
                                  ? "border-emerald-100 bg-white"
                                  : "border-emerald-200 bg-emerald-50/70"
                              }`}
                            >
                              <div className="flex justify-between font-bold text-emerald-950">
                                <span>{n.title}</span>
                                <span className="text-[10px] font-normal text-emerald-600">
                                  {n.timestamp}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-emerald-800">
                                {n.message}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Profile Dropdown or Guest Login/Register */}
              <div className="relative">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen((v) => !v);
                      setNotifOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-100"
                  >
                    <User className="h-4 w-4 text-emerald-700" />
                    <span className="hidden max-w-[110px] truncate sm:inline">
                      {user.name}
                    </span>
                    <span className="rounded bg-emerald-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-900">
                      {user.role}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Link
                      href="/register"
                      className="hidden items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-50 sm:inline-flex"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {t.nav.register}
                    </Link>
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      {t.nav.login}
                    </Link>
                  </div>
                )}

                {profileOpen && user && (
                  <div className="absolute right-0 top-11 z-40 w-64 rounded-2xl border border-emerald-200 bg-white p-3 shadow-xl">
                    <div className="border-b border-emerald-100 pb-2.5">
                      <div className="text-sm font-bold text-emerald-950">
                        {user.name}
                      </div>
                      <div className="text-xs text-emerald-700">
                        {user.email} · {user.village}, {user.district}
                      </div>
                    </div>

                    <div className="mt-2 space-y-1 text-xs">
                      <Link
                        href={homeHref}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-2.5 py-2 font-semibold text-emerald-900 hover:bg-emerald-50"
                      >
                        <Home className="h-4 w-4" />
                        My Dashboard
                      </Link>
                      <Link
                        href="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-2.5 py-2 font-semibold text-emerald-900 hover:bg-emerald-50"
                      >
                        <User className="h-4 w-4" />
                        Profile & Security Settings
                      </Link>
                      <Link
                        href="/support"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-2.5 py-2 font-semibold text-emerald-900 hover:bg-emerald-50"
                      >
                        <HelpCircle className="h-4 w-4" />
                        {t.nav.support}
                      </Link>
                    </div>

                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="mt-2 flex w-full items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-2.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      <LogOut className="h-4 w-4" />
                      {t.nav.logout}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
