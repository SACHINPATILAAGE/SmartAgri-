"use client";

import { useMemo } from "react";
import { MapPin, ExternalLink } from "lucide-react";

export interface MapMarkerItem {
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lon: number;
  badge?: string;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function MaharashtraMap({
  centerLat = 18.5204,
  centerLon = 73.8567,
  markers = [],
  selectedId,
  onSelect,
  heightClass = "h-72",
}: {
  centerLat?: number;
  centerLon?: number;
  markers?: MapMarkerItem[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  heightClass?: string;
}) {
  const active = useMemo(
    () => markers.find((m) => m.id === selectedId) || markers[0] || null,
    [markers, selectedId]
  );

  const focusLat = active?.lat ?? centerLat;
  const focusLon = active?.lon ?? centerLon;
  const delta = 0.28;
  const bbox = `${focusLon - delta},${focusLat - delta},${focusLon + delta},${focusLat + delta}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${focusLat},${focusLon}`;
  const osmFullUrl = `https://www.openstreetmap.org/?mlat=${focusLat}&mlon=${focusLon}#map=10/${focusLat}/${focusLon}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-50/70 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
          <MapPin className="h-4 w-4 text-emerald-700" />
          <span>
            OpenStreetMap · {active ? `${active.title} (${active.subtitle})` : `${focusLat.toFixed(3)}, ${focusLon.toFixed(3)}`}
          </span>
        </div>
        <a
          href={osmFullUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
        >
          Open Full Map <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <iframe
        title="Maharashtra OpenStreetMap"
        src={osmEmbedUrl}
        className={`w-full border-0 ${heightClass}`}
        loading="lazy"
      />

      {markers.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-emerald-100 bg-emerald-50/40 p-2.5">
          {markers.slice(0, 10).map((m) => {
            const isSel = m.id === (active?.id ?? "");
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelect?.(m.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  isSel
                    ? "bg-emerald-600 text-white"
                    : "border border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-50"
                }`}
              >
                {m.title}
                {m.badge ? ` · ${m.badge}` : ""}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

