"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { API_URL } from "@/lib/config";
import { useAuth } from "@/context/AuthContext";

export interface DistrictMeta {
  lat: number;
  lon: number;
  talukas: string[];
}

interface LocationContextValue {
  stateName: string;
  district: string;
  taluka: string;
  village: string;
  lat: number;
  lon: number;
  gpsActive: boolean;
  gpsStatus: string;
  districtsMap: Record<string, DistrictMeta>;
  setLocation: (next: {
    stateName?: string;
    district?: string;
    taluka?: string;
    village?: string;
    lat?: number;
    lon?: number;
  }) => void;
  detectGps: () => void;
}

const LocationContext = createContext<LocationContextValue>({
  stateName: "Maharashtra",
  district: "PUNE",
  taluka: "Baramati",
  village: "Baramati",
  lat: 18.5204,
  lon: 73.8567,
  gpsActive: false,
  gpsStatus: "District center",
  districtsMap: {},
  setLocation: () => {},
  detectGps: () => {},
});

const LOC_STORAGE_KEY = "krishisetu_location";

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [districtsMap, setDistrictsMap] = useState<Record<string, DistrictMeta>>({});
  const [stateName, setStateName] = useState("Maharashtra");
  const [district, setDistrict] = useState("PUNE");
  const [taluka, setTaluka] = useState("Baramati");
  const [village, setVillage] = useState("Baramati");
  const [lat, setLat] = useState(18.5204);
  const [lon, setLon] = useState(73.8567);
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsStatus, setGpsStatus] = useState("Pune District");

  // Fetch Maharashtra 35-district reference once (public geographic index)
  useEffect(() => {
    fetch(`${API_URL}/public/locations`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { districts?: Record<string, DistrictMeta> } | null) => {
        if (data?.districts) setDistrictsMap(data.districts);
      })
      .catch(() => {});
  }, []);

  // Load saved location or initialize from farmer profile
  useEffect(() => {
    const saved = window.localStorage.getItem(LOC_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.district) setDistrict(parsed.district);
        if (parsed.taluka) setTaluka(parsed.taluka);
        if (parsed.village) setVillage(parsed.village);
        if (parsed.lat) setLat(parsed.lat);
        if (parsed.lon) setLon(parsed.lon);
        return;
      } catch {
        // ignore
      }
    }
    if (user) {
      if (user.state) setStateName(user.state);
      if (user.district) setDistrict(user.district.toUpperCase());
      if (user.taluka) setTaluka(user.taluka);
      if (user.village) setVillage(user.village);
    }
  }, [user]);

  const setLocation = useCallback(
    (next: {
      stateName?: string;
      district?: string;
      taluka?: string;
      village?: string;
      lat?: number;
      lon?: number;
    }) => {
      const nextDist = (next.district ?? district).toUpperCase();
      const meta = districtsMap[nextDist];
      const nextTal =
        next.taluka ??
        (next.district && meta?.talukas?.[0] ? meta.talukas[0] : taluka);
      const nextVil = next.village ?? (next.taluka ? next.taluka : village);
      const nextLat = next.lat ?? meta?.lat ?? lat;
      const nextLon = next.lon ?? meta?.lon ?? lon;
      const nextState = next.stateName ?? stateName;

      setStateName(nextState);
      setDistrict(nextDist);
      setTaluka(nextTal);
      setVillage(nextVil);
      setLat(nextLat);
      setLon(nextLon);
      setGpsActive(Boolean(next.lat && next.lon));
      setGpsStatus(`${nextDist} · ${nextTal}`);

      window.localStorage.setItem(
        LOC_STORAGE_KEY,
        JSON.stringify({
          stateName: nextState,
          district: nextDist,
          taluka: nextTal,
          village: nextVil,
          lat: nextLat,
          lon: nextLon,
        })
      );
    },
    [district, taluka, village, lat, lon, stateName, districtsMap]
  );

  const detectGps = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGpsStatus("GPS unavailable");
      return;
    }
    setGpsStatus("Detecting GPS...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLon(pos.coords.longitude);
        setGpsActive(true);
        setGpsStatus(
          `GPS (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`
        );
      },
      () => {
        setGpsStatus("GPS denied · using district center");
      }
    );
  }, []);

  return (
    <LocationContext.Provider
      value={{
        stateName,
        district,
        taluka,
        village,
        lat,
        lon,
        gpsActive,
        gpsStatus,
        districtsMap,
        setLocation,
        detectGps,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  return useContext(LocationContext);
}

