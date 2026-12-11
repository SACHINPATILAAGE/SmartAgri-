"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  IndianRupee,
  Loader2,
  MapPin,
  Tractor,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { DEMO_EQUIPMENT, DemoEquipment } from "@/lib/config";
import { PageHeader, LoadingState, ErrorState } from "@/components/ui/Primitives";

const DEMO_EQ_KEY = "smart_agri_demo_equipment";
const DEMO_BOOKINGS_KEY = "smart_agri_demo_bookings";

interface BookingRow {
  id: string;
  equipment_id: string;
  start_date: string;
  end_date: string;
  total_price: number;
  status: string;
}

export default function EquipmentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { t } = useLanguage();
  const { user, supabaseReady } = useAuth();

  const [item, setItem] = useState<DemoEquipment | null>(null);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(tomorrow);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      setLoading(true);
      if (!supabaseReady) {
        const stored = window.localStorage.getItem(DEMO_EQ_KEY);
        const list: DemoEquipment[] = stored ? JSON.parse(stored) : DEMO_EQUIPMENT;
        const found = list.find((x) => x.id === id) || null;
        const bRaw = window.localStorage.getItem(DEMO_BOOKINGS_KEY);
        const allB: BookingRow[] = bRaw ? JSON.parse(bRaw) : [];
        if (active) {
          setItem(found);
          setBookings(allB.filter((b) => b.equipment_id === id));
          setLoading(false);
        }
        return;
      }

      try {
        const supabase = createClient();
        const { data, error: dbErr } = await supabase
          .from("equipment")
          .select("*")
          .eq("id", id)
          .single();
        if (dbErr) throw dbErr;
        if (!active) return;
        setItem(data as DemoEquipment);

        if (user) {
          const { data: bData } = await supabase
            .from("bookings")
            .select("*")
            .eq("equipment_id", id)
            .order("created_at", { ascending: false });
          if (active && bData) setBookings(bData as BookingRow[]);
        }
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
  }, [id, supabaseReady, user, t.common.error]);

  const totalDays = useMemo(() => {
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
    const diff = Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
    return Math.max(1, diff);
  }, [startDate, endDate]);

  const totalPrice = item ? totalDays * Number(item.price_per_day) : 0;

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    if (!user) {
      setError(t.common.loginRequired);
      return;
    }
    if (totalDays <= 0) {
      setError("End date must be on or after start date.");
      return;
    }

    setBookingLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (!supabaseReady) {
        const bRaw = window.localStorage.getItem(DEMO_BOOKINGS_KEY);
        const allB: BookingRow[] = bRaw ? JSON.parse(bRaw) : [];
        const newB: BookingRow = {
          id: `demo-bk-${Date.now()}`,
          equipment_id: item.id,
          start_date: startDate,
          end_date: endDate,
          total_price: totalPrice,
          status: "confirmed",
        };
        const updated = [newB, ...allB];
        window.localStorage.setItem(DEMO_BOOKINGS_KEY, JSON.stringify(updated));
        setBookings((prev) => [newB, ...prev]);
        setSuccessMsg(`Booking confirmed for ${totalDays} day(s) · ₹${totalPrice}`);
        return;
      }

      const supabase = createClient();
      const { data: inserted, error: insertErr } = await supabase
        .from("bookings")
        .insert({
          equipment_id: item.id,
          farmer_id: user.id,
          start_date: startDate,
          end_date: endDate,
          total_price: totalPrice,
          status: "confirmed",
        })
        .select()
        .single();
      if (insertErr) throw insertErr;
      setBookings((prev) => [inserted as BookingRow, ...prev]);
      setSuccessMsg(`Booking confirmed for ${totalDays} day(s) · ₹${totalPrice}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return <LoadingState label={t.common.loading} />;
  }

  if (!item) {
    return (
      <div className="space-y-6">
        <PageHeader
          category="Agriculture Services"
          title="Equipment Not Found"
          icon={Tractor}
          bannerImage="/images/banner-equipment.jpg"
          breadcrumbs={[
            { label: "Agriculture Services" },
            { label: t.nav.rental, href: "/rental" },
            { label: "Details" },
          ]}
        />
        <ErrorState message="Equipment listing not found." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        category="Agriculture Services"
        title={item.name}
        subtitle={`${item.type} · ${item.village} · Owner: ${item.owner_name}`}
        icon={Tractor}
        bannerImage="/images/banner-equipment.jpg"
        breadcrumbs={[
          { label: "Agriculture Services" },
          { label: t.nav.rental, href: "/rental" },
          { label: item.name },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm md:grid-cols-2">
        <div className="space-y-4">
          <div className="h-64 overflow-hidden rounded-2xl bg-emerald-100">
            {item.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.image_url}
                alt={item.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-emerald-500">
                <Tractor className="h-16 w-16" />
              </div>
            )}
          </div>
          <div>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
              {item.type}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-emerald-950">{item.name}</h1>
            <div className="mt-1 flex items-center gap-1.5 text-sm text-emerald-700">
              <MapPin className="h-4 w-4" />
              {item.village} · Owner: {item.owner_name}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-emerald-900">
              {item.description}
            </p>
            <div className="mt-4 flex items-center text-2xl font-extrabold text-emerald-900">
              <IndianRupee className="h-5 w-5" />
              {item.price_per_day}
              <span className="ml-1 text-sm font-medium text-emerald-700">
                {t.rental.perDay}
              </span>
            </div>
          </div>
        </div>

        {/* Booking Form */}
        <div className="flex flex-col justify-between rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5">
          <form onSubmit={handleBook} className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950">
              <Calendar className="h-5 w-5 text-emerald-700" />
              {t.rental.confirmBooking}
            </h2>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-100 p-3 text-sm font-bold text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                {successMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  {t.rental.startDate}
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  {t.rental.endDate}
                </label>
                <input
                  type="date"
                  required
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-xl bg-white p-4 text-sm shadow-sm">
              <div className="flex justify-between text-emerald-800">
                <span>{t.rental.totalDays}</span>
                <strong>{totalDays}</strong>
              </div>
              <div className="flex justify-between border-t border-emerald-100 pt-2 text-base font-extrabold text-emerald-950">
                <span>{t.rental.totalPrice}</span>
                <span>₹{totalPrice.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={bookingLoading || totalDays <= 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-base font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {bookingLoading && <Loader2 className="h-5 w-5 animate-spin" />}
              {t.rental.confirmBooking}
            </button>
          </form>

          {bookings.length > 0 && (
            <div className="mt-6 border-t border-emerald-200 pt-4">
              <h3 className="text-xs font-bold uppercase text-emerald-800">
                {t.rental.myBookings}
              </h3>
              <div className="mt-2 space-y-2">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-sm"
                  >
                    <span>
                      {b.start_date} → {b.end_date}
                    </span>
                    <span className="font-bold text-emerald-800">
                      ₹{b.total_price} · {b.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

