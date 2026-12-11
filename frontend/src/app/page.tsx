"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Camera,
  Sprout,
  TrendingUp,
  Tractor,
  Users,
  MessageSquareText,
  CloudSun,
  Droplets,
  Wind,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  IndianRupee,
  Compass,
  UserCheck,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { API_URL } from "@/lib/config";

interface WeatherData {
  city: string;
  temperature: number;
  humidity: number;
  windSpeed: number;
  rain: number;
}

export default function DashboardPage() {
  const { t } = useLanguage();
  const { user, supabaseReady } = useAuth();

  const [healthStatus, setHealthStatus] = useState<"checking" | "ok" | "down">("checking");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [villageQuery, setVillageQuery] = useState("Pune");

  useEffect(() => {
    if (user?.village) {
      setVillageQuery(user.village);
    }
  }, [user?.village]);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/health`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setHealthStatus(data?.status === "ok" ? "ok" : "down");
      })
      .catch(() => {
        if (!active) return;
        setHealthStatus("down");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadWeather() {
      setWeatherLoading(true);
      try {
        const city = villageQuery || "Pune";
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            city
          )}&count=1&language=en&format=json`
        );
        const geoJson = await geoRes.json();
        const first = geoJson?.results?.[0];
        const lat = first?.latitude ?? 18.5204;
        const lon = first?.longitude ?? 73.8567;
        const displayName = first?.name ?? city;

        const wRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,rain&timezone=auto`
        );
        const wJson = await wRes.json();
        const cur = wJson?.current ?? {};
        if (!active) return;
        setWeather({
          city: displayName,
          temperature: cur.temperature_2m ?? 26,
          humidity: cur.relative_humidity_2m ?? 60,
          windSpeed: cur.wind_speed_10m ?? 10,
          rain: cur.rain ?? 0,
        });
      } catch {
        if (!active) return;
        setWeather({
          city: villageQuery || "Pune",
          temperature: 27.0,
          humidity: 62,
          windSpeed: 11,
          rain: 0,
        });
      } finally {
        if (active) setWeatherLoading(false);
      }
    }
    loadWeather();
    return () => {
      active = false;
    };
  }, [villageQuery]);

  const tiles = [
    {
      href: "/disease",
      title: t.tiles.diseaseTitle,
      desc: t.tiles.diseaseDesc,
      icon: Camera,
      color: "bg-emerald-600",
      badge: "CNN · 38 Classes",
    },
    {
      href: "/recommend",
      title: t.tiles.recommendTitle,
      desc: t.tiles.recommendDesc,
      icon: Sprout,
      color: "bg-lime-600",
      badge: "NPK + Open-Meteo",
    },
    {
      href: "/yield",
      title: t.tiles.yieldTitle,
      desc: t.tiles.yieldDesc,
      icon: TrendingUp,
      color: "bg-teal-600",
      badge: "OHE + RandomForest",
    },
    {
      href: "/prices",
      title: t.tiles.pricesTitle,
      desc: t.tiles.pricesDesc,
      icon: IndianRupee,
      color: "bg-emerald-700",
      badge: "MH APMC · 349 Mandis",
    },
    {
      href: "/dss",
      title: t.tiles.dssTitle,
      desc: t.tiles.dssDesc,
      icon: Compass,
      color: "bg-green-700",
      badge: "35 MH Districts + Map",
    },
    {
      href: "/rental",
      title: t.tiles.rentalTitle,
      desc: t.tiles.rentalDesc,
      icon: Tractor,
      color: "bg-amber-600",
      badge: "Map + Verified",
    },
    {
      href: "/jobs",
      title: t.tiles.jobsTitle,
      desc: t.tiles.jobsDesc,
      icon: Users,
      color: "bg-green-700",
      badge: "Pune Villages",
    },
    {
      href: "/workers",
      title: t.tiles.workersTitle,
      desc: t.tiles.workersDesc,
      icon: UserCheck,
      color: "bg-teal-700",
      badge: "Distance Match",
    },
    {
      href: "/advise",
      title: t.tiles.adviseTitle,
      desc: t.tiles.adviseDesc,
      icon: MessageSquareText,
      color: "bg-emerald-800",
      badge: "EN / हिंदी / मराठी",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              healthStatus === "ok"
                ? "bg-emerald-100 text-emerald-800"
                : healthStatus === "down"
                ? "bg-red-100 text-red-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {healthStatus === "ok" ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {healthStatus === "ok"
              ? `${t.status.backendOk} (ok)`
              : healthStatus === "down"
              ? t.status.backendDown
              : t.status.checking}
          </span>

          {!supabaseReady && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t.status.supabaseMissing}
            </span>
          )}
        </div>
      </div>

      {/* Weather Card */}
      <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-800 via-emerald-700 to-green-700 p-6 text-white shadow-md">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-emerald-100">
              <CloudSun className="h-5 w-5" />
              <span className="text-sm font-semibold uppercase tracking-wide">
                {t.weather.title}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-emerald-200" />
              <h1 className="text-2xl font-bold sm:text-3xl">
                {weatherLoading ? t.weather.loading : weather?.city || villageQuery}
              </h1>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input
                type="text"
                value={villageQuery}
                onChange={(e) => setVillageQuery(e.target.value)}
                placeholder={t.weather.location}
                className="w-44 rounded-xl border border-emerald-400/50 bg-white/15 px-3 py-1.5 text-sm text-white placeholder-emerald-200 outline-none focus:bg-white/25"
              />
            </div>
          </div>

          {weather && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
                <div className="text-xs text-emerald-100">{t.weather.temp}</div>
                <div className="mt-1 text-2xl font-bold">{weather.temperature}°C</div>
              </div>
              <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1 text-xs text-emerald-100">
                  <Droplets className="h-3.5 w-3.5" />
                  {t.weather.humidity}
                </div>
                <div className="mt-1 text-2xl font-bold">{weather.humidity}%</div>
              </div>
              <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1 text-xs text-emerald-100">
                  <Wind className="h-3.5 w-3.5" />
                  {t.weather.wind}
                </div>
                <div className="mt-1 text-2xl font-bold">{weather.windSpeed} km/h</div>
              </div>
              <div className="rounded-xl bg-white/15 p-3 backdrop-blur-sm">
                <div className="text-xs text-emerald-100">{t.weather.rain}</div>
                <div className="mt-1 text-2xl font-bold">{weather.rain} mm</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Six Large Module Tiles */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.href}
              href={tile.href}
              className="group flex flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md active:scale-[0.99]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl ${tile.color} text-white shadow-sm`}
                  >
                    <Icon className="h-7 w-7" />
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    {tile.badge}
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-bold text-emerald-950 group-hover:text-emerald-700">
                  {tile.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-emerald-800/80">
                  {tile.desc}
                </p>
              </div>
              <div className="mt-5 flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                <span>Open</span>
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}

