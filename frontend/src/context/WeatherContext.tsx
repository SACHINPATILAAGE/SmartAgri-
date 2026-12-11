"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useLocation } from "@/context/LocationContext";

export interface WeatherAlert {
  id: string;
  severity: "warning" | "info";
  title: string;
  detail: string;
}

export interface WeatherSnapshot {
  locationLabel: string;
  temperature: number;
  humidity: number;
  windSpeed: number;
  rain: number;
  maxTempToday?: number;
  rain7dForecastMm?: number;
  alerts: WeatherAlert[];
  source: "open-meteo" | "fallback";
}

interface WeatherContextValue {
  weather: WeatherSnapshot | null;
  loading: boolean;
  refreshWeather: () => Promise<void>;
}

const WeatherContext = createContext<WeatherContextValue>({
  weather: null,
  loading: true,
  refreshWeather: async () => {},
});

export function WeatherProvider({ children }: { children: React.ReactNode }) {
  const { lat, lon, district, taluka } = useLocation();
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const cacheRef = useRef<Record<string, WeatherSnapshot>>({});

  const fetchWeather = useCallback(async () => {
    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    if (cacheRef.current[cacheKey]) {
      setWeather(cacheRef.current[cacheKey]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,rain&daily=temperature_2m_max,precipitation_sum&forecast_days=7&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Open-Meteo error");
      const json = await res.json();
      const cur = json?.current ?? {};
      const daily = json?.daily ?? {};

      const temp = Number(cur.temperature_2m ?? 26);
      const hum = Number(cur.relative_humidity_2m ?? 60);
      const wind = Number(cur.wind_speed_10m ?? 10);
      const rain = Number(cur.rain ?? 0);
      const maxTemps: number[] = daily.temperature_2m_max || [];
      const precipSums: number[] = daily.precipitation_sum || [];
      const rain7d = precipSums.reduce((acc, v) => acc + (Number(v) || 0), 0);
      const peakTemp = maxTemps.length > 0 ? Math.max(...maxTemps) : temp;

      const alerts: WeatherAlert[] = [];
      if (precipSums.some((p) => p >= 35)) {
        alerts.push({
          id: "alert-rain",
          severity: "warning",
          title: "Heavy Rain Forecast (Next 7 Days)",
          detail: "Delay foliar spraying & ensure field drainage channels are clear.",
        });
      }
      if (peakTemp >= 38) {
        alerts.push({
          id: "alert-heat",
          severity: "warning",
          title: `Heat Stress Watch (${peakTemp.toFixed(1)}°C peak)`,
          detail: "Schedule irrigation during early morning or evening hours.",
        });
      }
      if (hum >= 82) {
        alerts.push({
          id: "alert-fungal",
          severity: "info",
          title: `High Humidity (${hum}% RH)`,
          detail: "Monitor crops for fungal blight or powdery mildew symptoms.",
        });
      }

      const snap: WeatherSnapshot = {
        locationLabel: `${taluka || district}, ${district}`,
        temperature: Math.round(temp * 10) / 10,
        humidity: Math.round(hum),
        windSpeed: Math.round(wind * 10) / 10,
        rain: Math.round(rain * 10) / 10,
        maxTempToday: Math.round(peakTemp * 10) / 10,
        rain7dForecastMm: Math.round(rain7d * 10) / 10,
        alerts,
        source: "open-meteo",
      };
      cacheRef.current[cacheKey] = snap;
      setWeather(snap);
    } catch {
      setWeather({
        locationLabel: `${taluka || district}, ${district}`,
        temperature: 27.0,
        humidity: 60,
        windSpeed: 10,
        rain: 0,
        alerts: [],
        source: "fallback",
      });
    } finally {
      setLoading(false);
    }
  }, [lat, lon, district, taluka]);

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  return (
    <WeatherContext.Provider value={{ weather, loading, refreshWeather: fetchWeather }}>
      {children}
    </WeatherContext.Provider>
  );
}

export function useWeather() {
  return useContext(WeatherContext);
}

