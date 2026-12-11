"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Camera,
  CheckCircle2,
  CloudSun,
  Compass,
  Droplets,
  HelpCircle,
  IndianRupee,
  LogIn,
  MapPin,
  MessageSquareText,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Sprout,
  Tractor,
  TrendingUp,
  User,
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
import { apiFetch } from "@/lib/api";
import { LoadingState } from "@/components/ui/Primitives";

interface PublicOverview {
  verified_equipment_count: number;
  open_jobs_count: number;
  available_workers_count: number;
  districts_supported: number;
  apmc_mandis_supported: number;
}

export default function HomePage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const { district, taluka, village, districtsMap, setLocation } = useLocation();
  const { weather, loading: weatherLoading, refreshWeather } = useWeather();
  const { notifications } = useNotifications();

  const [backendOk, setBackendOk] = useState<boolean | null>(null);
  const [publicStats, setPublicStats] = useState<PublicOverview | null>(null);
  const [recentActivity, setRecentActivity] = useState<{
    bookingsCount: number;
    jobsCount: number;
    requestsCount: number;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      if (user.role === "worker") {
        router.replace("/worker-dashboard");
        return;
      }
      if (user.role === "admin") {
        router.replace("/admin");
        return;
      }
    }
  }, [authLoading, user, router]);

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

    if (!user) {
      fetch(`${API_URL}/public/overview`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d) setPublicStats(d);
        })
        .catch(() => {});
    } else if (user.role === "farmer" || user.role === "owner") {
      apiFetch("/activity/mine")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d) {
            setRecentActivity({
              bookingsCount: (d.bookings || []).length,
              jobsCount: (d.posted_jobs || []).length,
              requestsCount: (d.work_requests || []).length,
            });
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [user]);

  if (authLoading) {
    return <LoadingState label={t.common.loading} />;
  }

  // Redirecting worker/admin cleanly
  if (user && (user.role === "worker" || user.role === "admin")) {
    return <LoadingState label={`Opening ${user.role} dashboard...`} />;
  }

  // ----------------------------- GUEST PUBLIC HOMEPAGE -----------------------------
  if (!user) {
    const features = [
      {
        title: t.tiles.diseaseTitle,
        desc: t.tiles.diseaseDesc,
        icon: Camera,
        img: "/images/banner-disease.jpg",
        badge: "38 PlantVillage Classes",
      },
      {
        title: t.tiles.recommendTitle,
        desc: t.tiles.recommendDesc,
        icon: Sprout,
        img: "/images/banner-soil.jpg",
        badge: "Live Weather + NPK",
      },
      {
        title: t.tiles.yieldTitle,
        desc: t.tiles.yieldDesc,
        icon: TrendingUp,
        img: "/images/banner-yield.jpg",
        badge: "MAE/RMSE Verified",
      },
      {
        title: t.tiles.pricesTitle,
        desc: t.tiles.pricesDesc,
        icon: IndianRupee,
        img: "/images/banner-market.jpg",
        badge: "349 MH APMC Mandis",
      },
      {
        title: t.tiles.rentalTitle,
        desc: t.tiles.rentalDesc,
        icon: Tractor,
        img: "/images/banner-equipment.jpg",
        badge: "GPS + Admin Verified",
      },
      {
        title: t.tiles.jobsTitle,
        desc: t.tiles.jobsDesc,
        icon: Users,
        img: "/images/hero-farmland.jpg",
        badge: "Farmer & Worker Roles",
      },
    ];

    return (
      <div className="space-y-8">
        {/* Public Hero Section */}
        <section className="relative overflow-hidden rounded-2xl border border-emerald-900/20 text-white shadow-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-farmland.jpg"
            alt="Maharashtra Farmland"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/92 via-emerald-900/85 to-emerald-800/65" />

          <div className="relative flex flex-col justify-between gap-6 p-6 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-emerald-100 backdrop-blur-sm">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                Role-Based Digital Agriculture Platform · Maharashtra
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                {t.appName}
              </h1>
              <p className="text-sm leading-relaxed text-emerald-100 sm:text-base">
                Empowering Maharashtra farmers, farm workers, and agri-equipment providers with
                AI crop advisory, APMC price intelligence, machinery rentals, and verified seasonal employment.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-emerald-950 shadow-sm transition hover:bg-emerald-400"
                >
                  <LogIn className="h-4 w-4" />
                  {t.nav.login}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-5 py-2.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/25"
                >
                  <UserPlus className="h-4 w-4" />
                  {t.nav.register} (Farmer / Worker)
                </Link>
              </div>
            </div>

            {publicStats && (
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/15 bg-emerald-950/50 p-4 backdrop-blur-sm sm:min-w-[260px]">
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[11px] text-emerald-200">Districts</div>
                  <div className="text-xl font-extrabold">{publicStats.districts_supported}</div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[11px] text-emerald-200">APMC Mandis</div>
                  <div className="text-xl font-extrabold">{publicStats.apmc_mandis_supported}</div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[11px] text-emerald-200">Open Farm Jobs</div>
                  <div className="text-xl font-extrabold">{publicStats.open_jobs_count}</div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[11px] text-emerald-200">Verified Machines</div>
                  <div className="text-xl font-extrabold">{publicStats.verified_equipment_count}</div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* About KrishiSetu */}
        <section id="about" className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-center">
            <div className="lg:col-span-2 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                About KrishiSetu
              </div>
              <h2 className="text-2xl font-extrabold text-emerald-950">
                Built for Secure Multi-Role Rural Collaboration
              </h2>
              <p className="text-sm leading-relaxed text-emerald-900/85">
                KrishiSetu separates workspaces cleanly by user role so Farmers get end-to-end AI crop
                planning, market forecasting, machinery rentals, and worker hiring; Farm Workers get a
                focused employment portal for daily jobs and work requests; and Administrators verify
                machinery listings and monitor model performance.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 text-xs">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <strong className="text-emerald-950">Farmer Role:</strong> Full access to AI Disease
                Scan, Crop Advisor, Yield, APMC Prices, DSS, Equipment Rental, Jobs & Workers.
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <strong className="text-emerald-950">Farm Worker Role:</strong> Dedicated employment
                workspace — Job Listings, Apply, My Applications, Direct Work Requests & Work History.
              </div>
            </div>
          </div>
        </section>

        {/* Platform Features Overview */}
        <section id="features" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Platform Features Overview
              </div>
              <h2 className="text-xl font-extrabold text-emerald-950">
                Sign In Required to Access Interactive AI & Marketplace Tools
              </h2>
            </div>
            <Link href="/login" className="text-xs font-bold text-emerald-700 hover:underline">
              Sign in to unlock workspace →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="flex flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm"
                >
                  <div className="relative h-28 w-full overflow-hidden bg-emerald-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.img} alt={f.title} className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/80 via-emerald-950/30 to-transparent" />
                    <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                      {f.badge}
                    </span>
                    <span className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-sm">
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="text-base font-bold text-emerald-950">{f.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-emerald-800/80">{f.desc}</p>
                    </div>
                    <Link
                      href="/login"
                      className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                    >
                      Sign in to use module <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-5">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              How It Works
            </div>
            <h2 className="text-xl font-extrabold text-emerald-950">
              Four Steps from Registration to Role-Based Access
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Register & Pick Role",
                desc: "Choose Farmer or Farm Worker during the 5-step registration and verify your mobile number via OTP when SMS is enabled.",
              },
              {
                step: "02",
                title: "Secure Sign-In",
                desc: "Sign in with salted password verification and cryptographically signed, role-scoped sessions.",
              },
              {
                step: "03",
                title: "Automatic Role Redirect",
                desc: "Farmers launch into the full Agri Dashboard; Farm Workers enter a focused Job & Work Request portal.",
              },
              {
                step: "04",
                title: "Collaborate & Track",
                desc: "Book verified equipment, review applicants, accept work offers, and receive role-specific notifications.",
              },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                <div className="text-xs font-extrabold text-emerald-700">STEP {item.step}</div>
                <h3 className="mt-1 text-sm font-bold text-emerald-950">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800/85">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Contact & Help */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-900 p-6 text-white shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-emerald-300">
              <PhoneCall className="h-4 w-4" />
              Contact & Farmer Support
            </div>
            <h3 className="text-lg font-bold">Need help getting started on KrishiSetu?</h3>
            <p className="text-xs text-emerald-100">
              Kisan Call Center 24x7: 1800-180-1551 · Support available in English, हिंदी & मराठी.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/support"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-emerald-950 hover:bg-emerald-50"
            >
              <HelpCircle className="h-4 w-4" />
              Help & Helplines
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-emerald-950 hover:bg-emerald-400"
            >
              <UserPlus className="h-4 w-4" />
              Create Account
            </Link>
          </div>
        </section>
      </div>
    );
  }

  // ----------------------------- AUTHENTICATED FARMER / OWNER DASHBOARD -----------------------------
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
      img: "/images/banner-soil.jpg",
    },
    {
      href: "/prices",
      title: t.tiles.pricesTitle,
      desc: t.tiles.pricesDesc,
      badge: "349 APMC Mandis",
      icon: IndianRupee,
      img: "/images/banner-market.jpg",
    },
    {
      href: "/rental",
      title: t.tiles.rentalTitle,
      desc: t.tiles.rentalDesc,
      badge: "Map + Verified",
      icon: Tractor,
      img: "/images/banner-equipment.jpg",
    },
    {
      href: "/jobs",
      title: t.tiles.jobsTitle,
      desc: t.tiles.jobsDesc,
      badge: "Jobs & Apply",
      icon: Users,
      img: "/images/hero-farmland.jpg",
    },
    {
      href: "/workers",
      title: t.tiles.workersTitle,
      desc: t.tiles.workersDesc,
      badge: "GPS Distance",
      icon: UserCheck,
      img: "/images/banner-yield.jpg",
    },
    {
      href: "/disease",
      title: t.tiles.diseaseTitle,
      desc: t.tiles.diseaseDesc,
      badge: "38 Classes · TTA",
      icon: Camera,
      img: "/images/banner-disease.jpg",
    },
  ];

  const alerts = weather?.alerts || [];
  const districtOptions = Object.keys(districtsMap).sort();

  return (
    <div className="space-y-6">
      {/* Farmland Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-900/20 text-white shadow-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-farmland.jpg"
          alt="Indian Farmland"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/92 via-emerald-900/82 to-emerald-800/60" />

        <div className="relative flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold backdrop-blur-sm ${
                  backendOk === true
                    ? "bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-300/40"
                    : backendOk === false
                    ? "bg-red-500/30 text-red-100 ring-1 ring-red-300/40"
                    : "bg-amber-500/25 text-amber-100"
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
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase text-emerald-100 backdrop-blur-sm">
                {user.role} Account
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-100 backdrop-blur-sm">
                {user.otpVerified ? "Mobile Verified" : "Email Authenticated"}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
              Namaste, {user.firstName || user.name}
            </h1>
            <p className="max-w-2xl text-sm text-emerald-100/90 sm:text-base">
              {t.tagline} · Active region:{" "}
              <strong className="text-white">
                {user.village || village || taluka}, {user.district || district}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {districtOptions.length > 0 && (
              <select
                aria-label="Change active district"
                value={district}
                onChange={(e) => setLocation({ district: e.target.value })}
                className="rounded-xl border border-white/25 bg-white/15 px-3.5 py-2.5 text-xs font-bold text-white backdrop-blur-sm outline-none focus:bg-emerald-950/60"
              >
                {districtOptions.map((d) => (
                  <option key={d} value={d} className="text-emerald-950">
                    {d} District
                  </option>
                ))}
              </select>
            )}
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-emerald-950 shadow-sm transition hover:bg-emerald-400"
            >
              <User className="h-4 w-4" />
              Manage Profile
            </Link>
          </div>
        </div>
      </section>

      {/* Weather Overview + Farm Overview */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-800 via-emerald-700 to-green-700 p-6 text-white shadow-sm lg:col-span-2">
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
              className="rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/25"
              title="Refresh weather"
            >
              <RefreshCw className={`h-4 w-4 ${weatherLoading ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-white/15 p-3.5 backdrop-blur-xs">
              <div className="text-xs text-emerald-100">{t.weather.temp}</div>
              <div className="mt-1 text-2xl font-extrabold">
                {weather ? `${weather.temperature}°C` : "--"}
              </div>
            </div>
            <div className="rounded-xl bg-white/15 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-1 text-xs text-emerald-100">
                <Droplets className="h-3.5 w-3.5" />
                {t.weather.humidity}
              </div>
              <div className="mt-1 text-2xl font-extrabold">
                {weather ? `${weather.humidity}%` : "--"}
              </div>
            </div>
            <div className="rounded-xl bg-white/15 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-1 text-xs text-emerald-100">
                <Wind className="h-3.5 w-3.5" />
                {t.weather.wind}
              </div>
              <div className="mt-1 text-2xl font-extrabold">
                {weather ? `${weather.windSpeed} km/h` : "--"}
              </div>
            </div>
            <div className="rounded-xl bg-white/15 p-3.5 backdrop-blur-xs">
              <div className="text-xs text-emerald-100">7-Day Rain</div>
              <div className="mt-1 text-2xl font-extrabold">
                {weather?.rain7dForecastMm !== undefined
                  ? `${weather.rain7dForecastMm} mm`
                  : `${weather?.rain ?? 0} mm`}
              </div>
            </div>
          </div>
        </div>

        {/* Personalized Farm & Activity Overview */}
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Farm & Account Overview
            </h2>
            <dl className="mt-3.5 space-y-2.5 text-sm">
              <div className="flex justify-between border-b border-emerald-50 pb-2">
                <dt className="text-emerald-700">Location</dt>
                <dd className="font-bold text-emerald-950">
                  {user.village || village || taluka}, {user.district || district}
                </dd>
              </div>
              <div className="flex justify-between border-b border-emerald-50 pb-2">
                <dt className="text-emerald-700">Land Area</dt>
                <dd className="font-bold text-emerald-950">
                  {user.landAreaHa ? `${user.landAreaHa} ha` : "Not set"}
                </dd>
              </div>
              <div className="flex justify-between border-b border-emerald-50 pb-2">
                <dt className="text-emerald-700">Soil Type</dt>
                <dd className="font-bold text-emerald-950">
                  {user.soilType || "Black Cotton (Regur)"}
                </dd>
              </div>
              <div className="flex justify-between border-b border-emerald-50 pb-2">
                <dt className="text-emerald-700">Irrigation</dt>
                <dd className="font-bold text-emerald-950">
                  {user.irrigationType || "Drip / Sprinkler"}
                </dd>
              </div>
              {recentActivity && (
                <div className="flex justify-between text-xs pt-1 text-emerald-800">
                  <span>Jobs Posted: <strong>{recentActivity.jobsCount}</strong></span>
                  <span>Bookings: <strong>{recentActivity.bookingsCount}</strong></span>
                  <span>Offers: <strong>{recentActivity.requestsCount}</strong></span>
                </div>
              )}
            </dl>
          </div>
          <Link
            href="/dss"
            className="mt-4 inline-flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
          >
            <span>Open District Crop Plan</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Quick Actions */}
      {user.role === "farmer" && (
        <section>
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-800">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <Link
                  key={qa.href}
                  href={qa.href}
                  className="flex flex-col items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
                >
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${qa.color} text-white shadow-xs`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-bold text-emerald-950">{qa.label}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Important Alerts & Role Notifications */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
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

        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <Bell className="h-4 w-4 text-emerald-700" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
              Role Notifications & Activity
            </h2>
          </div>
          <div className="space-y-2">
            {notifications.length === 0 ? (
              <div className="rounded-xl bg-emerald-50/50 p-4 text-xs text-emerald-700">
                No recent notifications.
              </div>
            ) : (
              notifications.slice(0, 4).map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-emerald-950">{n.title}</div>
                    <div className="text-emerald-800/80">{n.message}</div>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-emerald-700">
                    {n.timestamp}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Recommended Services */}
      <section>
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-800">
          Recommended Services
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recommendedServices.map((svc) => {
            const Icon = svc.icon;
            return (
              <Link
                key={svc.href}
                href={svc.href}
                className="group flex flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
              >
                <div className="relative h-28 w-full overflow-hidden bg-emerald-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={svc.img}
                    alt={svc.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/80 via-emerald-950/30 to-transparent" />
                  <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 shadow-xs">
                    {svc.badge}
                  </span>
                  <span className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-sm">
                    <Icon className="h-5 w-5" />
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="text-base font-bold text-emerald-950 group-hover:text-emerald-700">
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
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
