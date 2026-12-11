"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Sprout,
  Tractor,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth, UserRole } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { useNotifications } from "@/context/NotificationContext";
import { createClient } from "@/lib/supabase/client";
import { PageHeader, ErrorState } from "@/components/ui/Primitives";

const STEPS = [
  "Identity & Mobile",
  "Mobile OTP",
  "Profile & Location",
  "Farm Details",
  "Review & Submit",
];

export default function RegisterWizardPage() {
  const router = useRouter();
  const { supabaseReady, refreshProfile, setDemoUser } = useAuth();
  const { districtsMap, setLocation } = useLocation();
  const { pushNotification } = useNotifications();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState<UserRole>("farmer");

  // Step 1
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [surname, setSurname] = useState("");
  const [mobile, setMobile] = useState("");

  // Step 2 (Real OTP only — never faked!)
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);

  // Step 3
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [dob, setDob] = useState("");
  const [address, setAddress] = useState("");
  const [stateName, setStateName] = useState("Maharashtra");
  const [district, setDistrict] = useState("PUNE");
  const [taluka, setTaluka] = useState("Baramati");
  const [village, setVillage] = useState("");

  // Step 4
  const [landAreaHa, setLandAreaHa] = useState("2.0");
  const [soilType, setSoilType] = useState("Black Cotton (Regur)");
  const [irrigationType, setIrrigationType] = useState("Drip / Sprinkler");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const districtKeys = Object.keys(districtsMap).sort();
  const talukas = districtsMap[district]?.talukas || [];

  const handleDistrictChange = (nextD: string) => {
    setDistrict(nextD);
    const firstT = districtsMap[nextD]?.talukas?.[0] || "";
    setTaluka(firstT);
  };

  const formattedPhone = mobile.startsWith("+")
    ? mobile.trim()
    : `+91${mobile.replace(/\D/g, "")}`;

  const handleSendOtp = async () => {
    setError(null);
    setOtpNotice(null);
    if (!supabaseReady) {
      setOtpNotice(
        "Supabase Phone OTP is not configured in .env.local. OTP cannot be verified without a real SMS provider — you may proceed via Email Signup (OTP Unverified)."
      );
      return;
    }
    try {
      const supabase = createClient();
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        phone: formattedPhone,
      });
      if (otpErr) throw otpErr;
      setOtpSent(true);
      setOtpNotice(`Real SMS OTP sent to ${formattedPhone}. Enter the 6-digit code below.`);
    } catch (err) {
      setOtpNotice(
        `Real SMS OTP unavailable (${err instanceof Error ? err.message : "provider not configured"}). OTP is NOT verified; you may continue using Email Signup instead.`
      );
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (!supabaseReady) {
      setError("Cannot verify OTP without an active Supabase SMS provider.");
      return;
    }
    try {
      const supabase = createClient();
      const { error: vErr } = await supabase.auth.verifyOtp({
        phone: formattedPhone,
        token: otpCode.trim(),
        type: "sms",
      });
      if (vErr) throw vErr;
      setOtpVerified(true);
      setOtpNotice("Mobile number verified via Supabase SMS OTP!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP verification failed.");
    }
  };

  const validateStep = (s: number): boolean => {
    setError(null);
    if (s === 1) {
      if (!firstName.trim() || !surname.trim()) {
        setError("Please enter your First Name and Surname.");
        return false;
      }
      if (mobile.replace(/\D/g, "").length < 10) {
        setError("Please enter a valid 10-digit mobile number.");
        return false;
      }
    }
    if (s === 3) {
      if (!email.trim() || password.length < 6) {
        setError("Please provide a valid Email and a password (min 6 characters).");
        return false;
      }
      if (!village.trim()) {
        setError("Please enter your Village name.");
        return false;
      }
    }
    if (s === 4) {
      if (Number(landAreaHa) <= 0) {
        setError("Please enter a valid land area (> 0 ha).");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(5, s + 1));
  };

  const handleFinalSubmit = async () => {
    setSubmitting(true);
    setError(null);
    const fullName = [firstName, middleName, surname]
      .map((x) => x.trim())
      .filter(Boolean)
      .join(" ");

    try {
      if (!supabaseReady) {
        setDemoUser({
          id: `demo-${role}-${Date.now()}`,
          email,
          name: fullName,
          firstName,
          middleName,
          surname,
          dob,
          address,
          role,
          state: stateName,
          district,
          taluka,
          village,
          phone: mobile,
          landAreaHa: Number(landAreaHa),
          soilType,
          irrigationType,
          otpVerified,
        });
        setLocation({ stateName, district, taluka, village });
        pushNotification({
          title: "Profile Registered",
          message: `Welcome ${fullName} (${district} · ${taluka})`,
          category: "system",
        });
        router.push("/");
        return;
      }

      const supabase = createClient();
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: fullName,
            first_name: firstName,
            middle_name: middleName,
            surname,
            dob: dob || null,
            address,
            role,
            state: stateName,
            district,
            taluka,
            village,
            phone: mobile,
            land_area_ha: Number(landAreaHa),
            soil_type: soilType,
            irrigation_type: irrigationType,
            otp_verified: otpVerified,
          },
        },
      });
      if (signUpErr) throw signUpErr;

      if (data.user && data.session) {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          name: fullName,
          first_name: firstName,
          middle_name: middleName,
          surname,
          dob: dob || null,
          address,
          role,
          state: stateName,
          district,
          taluka,
          village,
          phone: mobile,
          otp_verified: otpVerified,
        });
        if (role === "farmer") {
          await supabase.from("farmer_profiles").upsert({
            id: data.user.id,
            land_area_ha: Number(landAreaHa),
            primary_soil_type: soilType,
            irrigation_type: irrigationType,
          });
        }
        await refreshProfile();
        setLocation({ stateName, district, taluka, village });
        router.push("/");
      } else {
        setOtpNotice(
          "Account created in Supabase! Please confirm your email link to sign in."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="Account Onboarding"
        title="5-Step Farmer & Partner Registration"
        subtitle="Complete your identity, location, and farm profile once — reused automatically across all modules."
        icon={UserPlus}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: "Registration" }]}
      />

      <div className="mx-auto max-w-3xl space-y-6">

      {/* Stepper */}
      <div className="grid grid-cols-5 gap-2">
        {STEPS.map((label, idx) => {
          const num = idx + 1;
          const active = step === num;
          const done = step > num;
          return (
            <div
              key={label}
              className={`rounded-xl border px-2 py-2.5 text-center text-[11px] font-bold transition ${
                active
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : done
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-emerald-100 bg-white text-emerald-600"
              }`}
            >
              <div>Step {num}</div>
              <div className="mt-0.5 hidden truncate sm:block">{label}</div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-5">
        {error && <ErrorState message={error} />}

        {/* Step 1: Name & Mobile */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-emerald-950">
              Step 1: Name, Mobile Number & Role
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { id: "farmer" as UserRole, label: "Farmer", icon: Sprout },
                { id: "worker" as UserRole, label: "Agricultural Worker", icon: Users },
                { id: "owner" as UserRole, label: "Equipment Owner", icon: Tractor },
              ].map((rc) => {
                const Icon = rc.icon;
                return (
                  <button
                    key={rc.id}
                    type="button"
                    onClick={() => setRole(rc.id)}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-bold ${
                      role === rc.id
                        ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                        : "border-emerald-200 text-emerald-800"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{rc.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  First Name *
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Middle Name
                </label>
                <input
                  type="text"
                  value={middleName}
                  onChange={(e) => setMiddleName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Surname *
                </label>
                <input
                  type="text"
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Mobile Number (10 digits) *
              </label>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="9876543210"
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}

        {/* Step 2: Real Mobile OTP Verification */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-emerald-950">
              Step 2: Mobile OTP Verification
            </h2>
            <p className="text-xs text-emerald-800">
              Mobile: <strong>{formattedPhone}</strong>. OTP verification uses Supabase Phone Auth and is never simulated.
            </p>

            {otpNotice && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{otpNotice}</span>
              </div>
            )}

            {otpVerified ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm font-bold text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Mobile Verified via Real SMS OTP
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleSendOtp}
                  className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Send Real SMS OTP
                </button>
                {otpSent && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="Enter 6-digit OTP"
                      className="flex-1 rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
                    >
                      Verify OTP
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Complete Profile & Maharashtra Location */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-emerald-950">
              Step 3: Email, Personal Details & Location
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Password (min 6 chars) *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  State
                </label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  District *
                </label>
                {districtKeys.length > 0 ? (
                  <select
                    value={district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold"
                  >
                    {districtKeys.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                  />
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Taluka *
                </label>
                {talukas.length > 0 ? (
                  <select
                    value={taluka}
                    onChange={(e) => setTaluka(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold"
                  >
                    {talukas.map((tk) => (
                      <option key={tk} value={tk}>
                        {tk}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={taluka}
                    onChange={(e) => setTaluka(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                  />
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Village *
                </label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="e.g., Malegaon Bk"
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Full Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        {/* Step 4: Farm Details */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-emerald-950">
              Step 4: Farm Information
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Land Area (Hectares)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={landAreaHa}
                  onChange={(e) => setLandAreaHa(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Primary Soil Type
                </label>
                <select
                  value={soilType}
                  onChange={(e) => setSoilType(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold"
                >
                  <option>Black Cotton (Regur)</option>
                  <option>Red Lateritic</option>
                  <option>Alluvial / Loamy</option>
                  <option>Medium Clay Loam</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Irrigation Availability
                </label>
                <select
                  value={irrigationType}
                  onChange={(e) => setIrrigationType(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-semibold"
                >
                  <option>Drip / Sprinkler</option>
                  <option>Canal / Well Irrigated</option>
                  <option>Rainfed</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Review & Submit */}
        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-emerald-950">
              Step 5: Review & Submit
            </h2>
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-xs sm:grid-cols-2">
              <div>
                <strong>Full Name:</strong> {firstName} {middleName} {surname}
              </div>
              <div>
                <strong>Role:</strong> {role.toUpperCase()}
              </div>
              <div>
                <strong>Mobile:</strong> {formattedPhone} ({otpVerified ? "OTP Verified" : "Email Auth / OTP Unverified"})
              </div>
              <div>
                <strong>Email:</strong> {email}
              </div>
              <div>
                <strong>Location:</strong> {village}, {taluka}, {district}, {stateName}
              </div>
              <div>
                <strong>Farm:</strong> {landAreaHa} ha · {soilType} · {irrigationType}
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between border-t border-emerald-100 pt-4">
          <div className="flex items-center gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => s - 1);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
              >
                <ChevronLeft className="h-4 w-4" /> Back
              </button>
            )}
            <Link href="/login" className="text-xs font-semibold text-emerald-700 hover:underline">
              Already registered? Sign In
            </Link>
          </div>

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              {step === 2 && !otpVerified ? "Continue with Email Signup" : "Next Step"}
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinalSubmit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting ? "Creating Account..." : "Complete Registration"}
            </button>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

