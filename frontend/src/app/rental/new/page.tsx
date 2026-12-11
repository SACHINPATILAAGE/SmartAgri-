"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload, Tractor } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, ErrorState } from "@/components/ui/Primitives";

function NewEquipmentInner() {
  const router = useRouter();
  const { t } = useLanguage();
  const { user } = useAuth();

  const [name, setName] = useState("");
  const [type, setType] = useState("Tractor");
  const [condition, setCondition] = useState("Excellent");
  const [pricePerDay, setPricePerDay] = useState("1500");
  const [depositAmount, setDepositAmount] = useState("1500");
  const [village, setVillage] = useState(user?.village || "Baramati");
  const [lat, setLat] = useState("18.1516");
  const [lon, setLon] = useState("74.5768");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      let imageUrl: string | null = "/images/banner-equipment.jpg";
      if (photo) {
        imageUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(photo);
        });
      }

      const res = await apiFetch("/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type,
          description,
          condition,
          deposit_amount: Number(depositAmount),
          price_per_day: Number(pricePerDay),
          village,
          latitude: Number(lat),
          longitude: Number(lon),
          image_url: imageUrl,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Failed to publish equipment (${res.status})`);
      }
      router.push("/rental");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="Agriculture Services"
        title={t.rental.listNew}
        subtitle="Upload photo, condition, deposit, and daily rental rate in Rupees."
        icon={Tractor}
        bannerImage="/images/banner-equipment.jpg"
        breadcrumbs={[
          { label: "Agriculture Services" },
          { label: t.nav.rental, href: "/rental" },
          { label: "List Equipment" },
        ]}
      />

      <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        {error && <div className="mb-4"><ErrorState message={error} /></div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-semibold text-emerald-950">
              Equipment Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., John Deere 5050D Tractor"
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-semibold text-emerald-950">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
              >
                {["Tractor", "Rotavator", "Harvester", "Sprayer", "Seeder", "Thresher"].map(
                  (tp) => (
                    <option key={tp} value={tp}>
                      {tp}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-emerald-950">
                Price / Day (₹)
              </label>
              <input
                type="number"
                min={1}
                required
                value={pricePerDay}
                onChange={(e) => setPricePerDay(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-emerald-950">Village</label>
              <input
                type="text"
                required
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-semibold text-emerald-950">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500"
              >
                <option>Excellent</option>
                <option>Good</option>
                <option>Fair</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-emerald-950">Deposit (₹)</label>
              <input
                type="number"
                min={0}
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-emerald-950">Lat</label>
                <input
                  type="number"
                  step="any"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-2 py-2.5 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-emerald-950">Lon</label>
                <input
                  type="number"
                  step="any"
                  value={lon}
                  onChange={(e) => setLon(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-2 py-2.5 text-xs outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-emerald-950">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Condition, HP, operator availability..."
              className="w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-emerald-950">
              Equipment Photo (Optional)
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 px-4 py-4 text-sm font-semibold text-emerald-900 hover:bg-emerald-100">
              <Upload className="h-4 w-4" />
              <span>{photo ? photo.name : "Choose photo to upload"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-base font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-5 w-5 animate-spin" />}
            Publish Equipment
          </button>
        </form>
      </div>
    </div>
  );
}

export default function NewEquipmentPage() {
  return (
    <RouteGuard allowedRoles={["farmer", "owner", "admin"]}>
      <NewEquipmentInner />
    </RouteGuard>
  );
}
