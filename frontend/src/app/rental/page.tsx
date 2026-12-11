"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  MapPin,
  Plus,
  Search,
  Tractor,
  IndianRupee,
  ShieldCheck,
  Clock,
  XCircle,
  Navigation,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { DEMO_EQUIPMENT, DemoEquipment } from "@/lib/config";
import MaharashtraMap, { haversineKm } from "@/components/MaharashtraMap";

const EQUIPMENT_TYPES = ["All", "Tractor", "Rotavator", "Harvester", "Sprayer", "Seeder", "Thresher"];
const DEMO_EQ_KEY = "smart_agri_demo_equipment";

export default function RentalListPage() {
  const { t } = useLanguage();
  const { supabaseReady } = useAuth();
  const [items, setItems] = useState<DemoEquipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("All");
  const [maxDistanceKm, setMaxDistanceKm] = useState<string>("all");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [userLat, setUserLat] = useState(18.5204);
  const [userLon, setUserLon] = useState(73.8567);
  const [gpsStatus, setGpsStatus] = useState("Pune center (18.52, 73.86)");
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      if (!supabaseReady) {
        const stored = window.localStorage.getItem(DEMO_EQ_KEY);
        if (stored) {
          try {
            setItems(JSON.parse(stored));
            setLoading(false);
            return;
          } catch {
            // fallback
          }
        }
        window.localStorage.setItem(DEMO_EQ_KEY, JSON.stringify(DEMO_EQUIPMENT));
        setItems(DEMO_EQUIPMENT);
        setLoading(false);
        return;
      }

      try {
        const supabase = createClient();
        const { data, error: dbErr } = await supabase
          .from("equipment")
          .select("*")
          .order("created_at", { ascending: false });
        if (dbErr) throw dbErr;
        if (!active) return;
        setItems((data as DemoEquipment[]) || []);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : t.common.error);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [supabaseReady, t.common.error]);

  const detectGps = () => {
    if (!("geolocation" in navigator)) {
      setGpsStatus("Geolocation unavailable; using Pune default");
      return;
    }
    setGpsStatus("Detecting GPS...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLat(pos.coords.latitude);
        setUserLon(pos.coords.longitude);
        setGpsStatus(`GPS (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`);
      },
      () => {
        setGpsStatus("GPS permission denied; using Pune default");
      }
    );
  };

  const enriched = useMemo(() => {
    return items.map((item) => {
      const lat = item.latitude ?? 18.5204;
      const lon = item.longitude ?? 73.8567;
      const distanceKm = haversineKm(userLat, userLon, lat, lon);
      return { ...item, latitude: lat, longitude: lon, distanceKm };
    });
  }, [items, userLat, userLon]);

  const filtered = useMemo(() => {
    return enriched
      .filter((item) => {
        const matchesType =
          selectedType === "All" ||
          item.type.toLowerCase() === selectedType.toLowerCase();
        const q = search.trim().toLowerCase();
        const matchesSearch =
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.village.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q);
        const matchesDist =
          maxDistanceKm === "all" || item.distanceKm <= Number(maxDistanceKm);
        const matchesPrice =
          !maxPrice.trim() || Number(item.price_per_day) <= Number(maxPrice);
        return matchesType && matchesSearch && matchesDist && matchesPrice;
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [enriched, selectedType, search, maxDistanceKm, maxPrice]);

  const mapMarkers = filtered.map((m) => ({
    id: m.id,
    title: m.name,
    subtitle: `${m.village} · ₹${m.price_per_day}/day`,
    lat: m.latitude,
    lon: m.longitude,
    badge: `${m.distanceKm.toFixed(1)} km`,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.common.backHome}
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={detectGps}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
          >
            <Navigation className="h-3.5 w-3.5 text-emerald-700" />
            {gpsStatus}
          </button>
          <Link
            href="/rental/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            {t.rental.listNew}
          </Link>
        </div>
      </div>

      {/* Interactive Map */}
      {!loading && filtered.length > 0 && (
        <MaharashtraMap
          centerLat={userLat}
          centerLon={userLon}
          markers={mapMarkers}
          selectedId={selectedMapId}
          onSelect={(id) => setSelectedMapId(id)}
          heightClass="h-64"
        />
      )}

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-600 text-white">
            <Tractor className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-emerald-950">{t.rental.title}</h1>
            <p className="text-sm text-emerald-700">{t.rental.subtitle}</p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-emerald-600" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.rental.searchPlaceholder}
              className="w-full rounded-xl border border-emerald-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <select
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(e.target.value)}
            className="rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
          >
            <option value="all">Any Distance</option>
            <option value="25">Within 25 km</option>
            <option value="50">Within 50 km</option>
            <option value="100">Within 100 km</option>
          </select>
          <input
            type="number"
            min={100}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₹/day (e.g. 2000)"
            className="rounded-xl border border-emerald-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {EQUIPMENT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType(type)}
              className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                selectedType === type
                  ? "bg-emerald-600 text-white"
                  : "border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
              }`}
            >
              {type === "All" ? t.rental.allTypes : type}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-8 flex items-center justify-center gap-2 py-10 text-emerald-700">
            <Loader2 className="h-5 w-5 animate-spin" />
            {t.common.loading}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const vStatus = item.verification_status || "pending";
              return (
                <div
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  <div className="relative h-44 w-full bg-emerald-100">
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-emerald-500">
                        <Tractor className="h-12 w-12" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-emerald-900 shadow-sm">
                      {item.type} · {item.distanceKm.toFixed(1)} km
                    </span>
                    <span
                      className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${
                        vStatus === "verified"
                          ? "bg-emerald-600 text-white"
                          : vStatus === "rejected"
                          ? "bg-red-600 text-white"
                          : "bg-amber-500 text-white"
                      }`}
                    >
                      {vStatus === "verified" ? (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      ) : vStatus === "rejected" ? (
                        <XCircle className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      {vStatus}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h2 className="text-lg font-bold text-emerald-950">{item.name}</h2>
                      <div className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <MapPin className="h-3.5 w-3.5" />
                        {item.village} · {item.owner_name}
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs text-emerald-800/80">
                        {item.description}
                        {item.condition ? ` · Condition: ${item.condition}` : ""}
                        {item.deposit_amount ? ` · Deposit ₹${item.deposit_amount}` : ""}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-emerald-100 pt-3">
                      <div className="flex items-center text-lg font-extrabold text-emerald-900">
                        <IndianRupee className="h-4 w-4" />
                        {item.price_per_day}
                        <span className="ml-1 text-xs font-medium text-emerald-700">
                          {t.rental.perDay}
                        </span>
                      </div>
                      <Link
                        href={`/rental/${item.id}`}
                        className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        {t.rental.bookNow}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
