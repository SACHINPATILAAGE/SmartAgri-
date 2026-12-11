"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export type UserRole = "farmer" | "worker" | "owner" | "admin";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  firstName?: string;
  middleName?: string;
  surname?: string;
  dob?: string;
  address?: string;
  role: UserRole;
  state: string;
  district: string;
  taluka: string;
  village: string;
  phone: string;
  landAreaHa?: number;
  soilType?: string;
  irrigationType?: string;
  otpVerified?: boolean;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  supabaseReady: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  setDemoUser: (profile: UserProfile | null) => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  supabaseReady: false,
  refreshProfile: async () => {},
  signOut: async () => {},
  setDemoUser: () => {},
});

const DEMO_USER_STORAGE_KEY = "smart_agri_demo_user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const supabaseReady = isSupabaseConfigured();

  const refreshProfile = useCallback(async () => {
    if (!supabaseReady) {
      const saved = window.localStorage.getItem(DEMO_USER_STORAGE_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as Partial<UserProfile>;
          setUser({
            id: parsed.id || "demo-farmer-1",
            email: parsed.email || "farmer@krishisetu.demo",
            name: parsed.name || "Sachin Aage (Demo)",
            firstName: parsed.firstName || "Sachin",
            middleName: parsed.middleName || "Patil",
            surname: parsed.surname || "Aage",
            role: parsed.role || "farmer",
            state: parsed.state || "Maharashtra",
            district: parsed.district || "PUNE",
            taluka: parsed.taluka || "Baramati",
            village: parsed.village || "Baramati",
            phone: parsed.phone || "9876543210",
            landAreaHa: parsed.landAreaHa ?? 2.5,
            soilType: parsed.soilType || "Black Cotton (Regur)",
            irrigationType: parsed.irrigationType || "Drip / Sprinkler",
            otpVerified: parsed.otpVerified ?? false,
            dob: parsed.dob,
            address: parsed.address,
          });
          setLoading(false);
          return;
        } catch {
          setUser(null);
        }
      }
      const defaultFarmer: UserProfile = {
        id: "demo-farmer-1",
        email: "farmer@krishisetu.demo",
        name: "Sachin Aage (Demo)",
        firstName: "Sachin",
        middleName: "Patil",
        surname: "Aage",
        role: "farmer",
        state: "Maharashtra",
        district: "PUNE",
        taluka: "Baramati",
        village: "Baramati",
        phone: "9876543210",
        landAreaHa: 2.5,
        soilType: "Black Cotton (Regur)",
        irrigationType: "Drip / Sprinkler",
        otpVerified: false,
      };
      setUser(defaultFarmer);
      window.localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(defaultFarmer));
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      setUser(null);
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .maybeSingle();

    const { data: farmerProf } = await supabase
      .from("farmer_profiles")
      .select("land_area_ha, irrigation_type, primary_soil_type")
      .eq("id", authUser.id)
      .maybeSingle();

    const meta = authUser.user_metadata || {};
    setUser({
      id: authUser.id,
      email: authUser.email || "",
      name: profile?.name || meta.name || authUser.email?.split("@")[0] || "User",
      firstName: profile?.first_name || meta.first_name || "",
      middleName: profile?.middle_name || meta.middle_name || "",
      surname: profile?.surname || meta.surname || "",
      dob: profile?.dob || meta.dob || "",
      address: profile?.address || meta.address || "",
      role: (profile?.role || meta.role || "farmer") as UserRole,
      state: profile?.state || meta.state || "Maharashtra",
      district: profile?.district || meta.district || "PUNE",
      taluka: profile?.taluka || meta.taluka || "Baramati",
      village: profile?.village || meta.village || "Pune",
      phone: profile?.phone || meta.phone || "",
      landAreaHa: farmerProf?.land_area_ha ?? meta.land_area_ha ?? undefined,
      soilType: farmerProf?.primary_soil_type || meta.soil_type || undefined,
      irrigationType: farmerProf?.irrigation_type || meta.irrigation_type || undefined,
      otpVerified: Boolean(profile?.otp_verified ?? meta.otp_verified ?? false),
    });
    setLoading(false);
  }, [supabaseReady]);

  useEffect(() => {
    refreshProfile();
    if (!supabaseReady) return;

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      refreshProfile();
    });
    return () => subscription.unsubscribe();
  }, [refreshProfile, supabaseReady]);

  const signOut = async () => {
    if (!supabaseReady) {
      window.localStorage.removeItem(DEMO_USER_STORAGE_KEY);
      setUser(null);
      return;
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
  };

  const setDemoUser = (profile: UserProfile | null) => {
    if (profile) {
      window.localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(profile));
    } else {
      window.localStorage.removeItem(DEMO_USER_STORAGE_KEY);
    }
    setUser(profile);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, supabaseReady, refreshProfile, signOut, setDemoUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
