"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Camera,
  CheckCircle2,
  CloudSun,
  Compass,
  Droplets,
  IndianRupee,
  MapPin,
  MessageSquareText,
  RefreshCw,
  Sprout,
  Tractor,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wind,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { useWeather } from "@/context/WeatherContext";
import { useNotifications } from "@/context/NotificationContext";
import { API_URL } from "@/lib/config";

export default function DashboardPage() {
  const { t } = useLanguage();
  const { user, supabaseReady } = useAuth();
  const { district, taluka, village, districtsMap, setLocation } = useLocation();
  const { weather, loading: weatherLoading, refreshWeather } = useWeather();
  const { notifications } = useNotifications();

  const [backendOk, setBackendOk] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/health`)
      .then((r) => r.json())
      .then((d) => {
        if (active) setBackendOk(d?.status === "ok");
      })
      .catch(() => {
        if (active) setBackendOk(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const quickActions = [
    { href: "/disease", label: t.nav.disease, icon: Camera, color: "bg-emerald-600" },
    { href: "/recommend", label: t.nav.recommend, icon: Sprout, color: "bg-lime-600" },
    { href: "/yield", label: t.nav.yield, icon: TrendingUp, color: "bg-teal-600" },
    { href: "/prices", label: t.nav.prices, icon: IndianRupee, color: "bg-emerald-700" },
    { href: "/dss", label: t.nav.dss, icon: Compass, color: "bg-green-700" },
    { href: "/advise", label: t.nav.advise, icon: MessageSquareText, color: "bg-emerald-800" },
  ];

  const recommendedServices = [
    {
      href: "/dss",
      title: t.tiles.dssTitle,
      desc: t.tiles.dssDesc,
      badge: "35 MH Districts",
      icon: Compass,
    },
    {
      href: "/prices",
      title: t.tiles.pricesTitle,
      desc: t.tiles.pricesDesc,
      badge: "349 APMC Mandis",
      icon: IndianRupee,
    },
    {
      href: "/rental",
      title: t.tiles.rentalTitle,
      desc: t.tiles.rentalDesc,
      badge: "Map + Verified",
      icon: Tractor,
    },
    {
      href: "/jobs",
      title: t.tiles.jobsTitle,
      desc: t.tiles.jobsDesc,
      badge: "Jobs & Apply",
      icon: Users,
    },
    {
      href: "/workers",
      title: t.tiles.workersTitle,
      desc: t.tiles.workersDesc,
      badge: "GPS Distance",
      icon: UserCheck,
    },
    {
      href: "/disease",
      title: t.tiles.diseaseTitle,
      desc: t.tiles.diseaseDesc,
      badge: "38 Classes · TTA",
      icon: Camera,
    },
  ];

  const alerts = weather?.alerts || [];
  const districtOptions = Object.keys(districtsMap).sort();

  return (
    <div className="space-y-6">
      {/* Personalized Welcome Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                backendOk === true
                  ? "bg-emerald-100 text-emerald-800"
                  : backendOk === false
                  ? "bg-red-100 text-red-700"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {backendOk === true ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              {backendOk === true
                ? t.status.backendOk
                : backendOk === false
                ? t.status.backendDown
                : t.status.checking}
            </span>
            {!supabaseReady && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                Local Demo Mode
              </span>
            )}
          </div>

          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">
            {user ? `Namaste, ${user.firstName || user.name}` : t.auth.welcome}
          </h1>
          <p className="mt-1 text-sm text-emerald-800/80">
            {t.tagline} · Active location:{" "}
            <strong>
              {village || taluka}, {district}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {districtOptions.length > 0 && (
            <select
              aria-label="Change active district"
              value={district}
              onChange={(e) => setLocation({ district: e.target.value })}
              className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-bold text-emerald-950 outline-none focus:border-emerald-500"
            >
              {districtOptions.map((d) => (
                <option key={d} value={d}>
                  {d} District
                </option>
              ))}
            </select>
          )}
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <UserPlus className="h-4 w-4" />
            {user ? "Update Farm Profile" : "5-Step Registration"}
          </Link>
        </div>
      </section>

      {/* Weather Overview + Farm Overview */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Centralized Open-Meteo Weather Card */}
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-800 to-green-700 p-6 text-white shadow-sm lg:col-span-2">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-200">
                <CloudSun className="h-4 w-4" />
                {t.weather.title}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xl font-bold">
                <MapPin className="h-4 w-4 text-emerald-200" />
                <span>{weather?.locationLabel || `${taluka}, ${district}`}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={refreshWeather}
              className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
              title="Refresh weather"
            >
              <RefreshCw className={`h-4 w-4 ${weatherLoading ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-white/15 p-3">
              <div className="text-xs text-emerald-100">{t.weather.temp}</div>
              <div className="mt-1 text-2xl font-extrabold">
                {weather ? `${weather.temperature}°C` : "--"}
              </div>
            </div>
            <div className="rounded-xl bg-white/15 p-3">
              <div className="flex items-center gap-1 text-xs text-emerald-100">
                <Droplets className="h-3.5 w-3.5" />
                {t.weather.humidity}
              </div>
              <div className="mt-1 text-2xl font-extrabold">
                {weather ? `${weather.humidity}%` : "--"}
              </div>
            </div>
            <div className="rounded-xl bg-white/15 p-3">
              <div className="flex items-center gap-1 text-xs text-emerald-100">
                <Wind className="h-3.5 w-3.5" />
                {t.weather.wind}
              </div>
              <div className="mt-1 text-2xl font-extrabold">
                {weather ? `${weather.windSpeed} km/h` : "--"}
              </div>
            </div>
            <div className="rounded-xl bg-white/15 p-3">
              <div className="text-xs text-emerald-100">7-Day Rain</div>
              <div className="mt-1 text-2xl font-extrabold">
                {weather?.rain7dForecastMm !== undefined
                  ? `${weather.rain7dForecastMm} mm`
                  : `${weather?.rain ?? 0} mm`}
              </div>
            </div>
          </div>
        </div>

        {/* Farm Overview Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-800">
              Farm Overview
            </h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between border-b border-emerald-50 pb-1.5">
                <dt className="text-emerald-700">Location</dt>
                <dd className="font-bold text-emerald-950">
                  {village || taluka}, {district}
                </dd>
              </div>
              <div className="flex justify-between border-b border-emerald-50 pb-1.5">
                <dt className="text-emerald-700">Land Area</dt>
                <dd className="font-bold text-emerald-950">
                  {user?.landAreaHa ? `${user.landAreaHa} ha` : "Not set"}
                </dd>
              </div>
              <div className="flex justify-between border-b border-emerald-50 pb-1.5">
                <dt className="text-emerald-700">Soil Type</dt>
                <dd className="font-bold text-emerald-950">
                  {user?.soilType || "Black Cotton (Regur)"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-emerald-700">Irrigation</dt>
                <dd className="font-bold text-emerald-950">
                  {user?.irrigationType || "Drip / Sprinkler"}
                </dd>
              </div>
            </dl>
          </div>
          <Link
            href="/dss"
            className="mt-4 inline-flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
          >
            <span>Open District Crop Plan</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Quick Actions */}
      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-emerald-800">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <Link
                key={qa.href}
                href={qa.href}
                className="flex flex-col items-center gap-2 rounded-2xl border border-emerald-200 bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${qa.color} text-white`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-emerald-950">{qa.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Important Alerts & Recent Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-950">
              Important Crop & Weather Alerts
            </h2>
          </div>
          {alerts.length === 0 ? (
            <div className="rounded-xl bg-emerald-50/70 p-4 text-xs text-emerald-800">
              No severe weather alerts for {district} in the next 7 days. Conditions are normal for field operations.
            </div>
          ) : (
            <div className="space-y-2.5">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"
                >
                  <div className="font-bold">{a.title}</div>
                  <div className="mt-0.5 text-amber-900">{a.detail}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Bell className="h-4 w-4 text-emerald-700" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-950">
              Recent Activity
            </h2>
          </div>
          <div className="space-y-2">
            {notifications.slice(0, 4).map((n) => (
              <div
                key={n.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-emerald-950">{n.title}</div>
                  <div className="text-emerald-800/80">{n.message}</div>
                </div>
                <span className="shrink-0 text-[10px] font-semibold text-emerald-700">
                  {n.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recommended Services */}
      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-emerald-800">
          Recommended Services
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recommendedServices.map((svc) => {
            const Icon = svc.icon;
            return (
              <Link
                key={svc.href}
                href={svc.href}
                className="group flex flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm transition hover:border-emerald-400 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      {svc.badge}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-emerald-950 group-hover:text-emerald-700">
                    {svc.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-800/80">
                    {svc.desc}
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <span>Open module</span>
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
