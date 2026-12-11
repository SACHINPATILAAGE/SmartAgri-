"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  apiFetch,
  getStoredToken,
  setStoredToken,
  UserRole,
} from "@/lib/api";

export type { UserRole };

export interface WorkerProfileInfo {
  skills: string[];
  experienceYears: number;
  expectedWagePerDay: number;
  available: boolean;
}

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
  isActive?: boolean;
  state: string;
  district: string;
  taluka: string;
  village: string;
  phone: string;
  landAreaHa?: number;
  soilType?: string;
  irrigationType?: string;
  otpVerified?: boolean;
  workerProfile?: WorkerProfileInfo;
}

export interface RegisterPayload {
  email: string;
  password: string;
  role: "farmer" | "worker" | "owner";
  first_name: string;
  middle_name?: string;
  surname: string;
  phone: string;
  dob?: string;
  address?: string;
  state: string;
  district: string;
  taluka: string;
  village: string;
  land_area_ha?: number;
  soil_type?: string;
  irrigation_type?: string;
  skills?: string[];
  experience_years?: number;
  expected_wage_per_day?: number;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  supabaseReady: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  refreshProfile: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  updateProfile: (payload: Record<string, unknown>) => Promise<UserProfile>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  supabaseReady: false,
  sessionExpired: false,
  clearSessionExpired: () => {},
  refreshProfile: async () => {},
  login: async () => {
    throw new Error("AuthProvider not mounted");
  },
  register: async () => {
    throw new Error("AuthProvider not mounted");
  },
  updateProfile: async () => {
    throw new Error("AuthProvider not mounted");
  },
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const supabaseReady = isSupabaseConfigured();

  const refreshProfile = useCallback(async () => {
    // Always remove any legacy client-side demo auto-login state
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("smart_agri_demo_user");
    }

    const token = getStoredToken();
    if (token) {
      try {
        const res = await apiFetch("/auth/me");
        if (res.ok) {
          const data = (await res.json()) as UserProfile;
          setUser(data);
          setSessionExpired(false);
          setLoading(false);
          return;
        }
        setStoredToken(null);
      } catch {
        // Backend unreachable or token invalid
      }
    }

    if (supabaseReady) {
      try {
        const supabase = createClient();
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();
        if (authUser) {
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
          return;
        }
      } catch {
        // fallback to guest
      }
    }

    // Unauthenticated users strictly remain Guest (null)
    setUser(null);
    setLoading(false);
  }, [supabaseReady]);

  useEffect(() => {
    refreshProfile();

    const onExpired = () => {
      setUser(null);
      setSessionExpired(true);
    };
    window.addEventListener("krishisetu:session-expired", onExpired);

    let subUnsub: (() => void) | undefined;
    if (supabaseReady) {
      const supabase = createClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(() => {
        refreshProfile();
      });
      subUnsub = () => subscription.unsubscribe();
    }

    return () => {
      window.removeEventListener("krishisetu:session-expired", onExpired);
      if (subUnsub) subUnsub();
    };
  }, [refreshProfile, supabaseReady]);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const res = await apiFetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || "Invalid credentials");
    }
    setStoredToken(data.access_token);
    setSessionExpired(false);
    setUser(data.user as UserProfile);
    return data.user as UserProfile;
  };

  const register = async (payload: RegisterPayload): Promise<UserProfile> => {
    const res = await apiFetch("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || "Registration failed");
    }
    setStoredToken(data.access_token);
    setSessionExpired(false);
    setUser(data.user as UserProfile);
    return data.user as UserProfile;
  };

  const updateProfile = async (payload: Record<string, unknown>): Promise<UserProfile> => {
    const res = await apiFetch("/auth/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || "Failed to update profile");
    }
    setUser(data.user as UserProfile);
    return data.user as UserProfile;
  };

  const signOut = async () => {
    const token = getStoredToken();
    if (token) {
      try {
        await apiFetch("/auth/logout", { method: "POST" });
      } catch {
        // ignore network errors during logout
      }
    }
    setStoredToken(null);
    if (supabaseReady) {
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // ignore
      }
    }
    setUser(null);
    setSessionExpired(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        supabaseReady,
        sessionExpired,
        clearSessionExpired: () => setSessionExpired(false),
        refreshProfile,
        login,
        register,
        updateProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
