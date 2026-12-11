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
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { apiFetch, getRoleHomePath } from "@/lib/api";
import { PageHeader, ErrorState } from "@/components/ui/Primitives";

const STEPS = [
  "Role & Mobile",
  "Mobile OTP",
  "Profile & Location",
  "Role Details",
  "Review & Submit",
];

type PublicRole = "farmer" | "worker" | "owner";

export default function RegisterWizardPage() {
  const router = useRouter();
  const { register } = useAuth();
  const { districtsMap, setLocation } = useLocation();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState<PublicRole>("farmer");

  // Step 1
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [surname, setSurname] = useState("");
  const [mobile, setMobile] = useState("");

  // Step 2 (Real backend SMS OTP — never faked!)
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

  // Step 4 (Farmer fields)
  const [landAreaHa, setLandAreaHa] = useState("2.0");
  const [soilType, setSoilType] = useState("Black Cotton (Regur)");
  const [irrigationType, setIrrigationType] = useState("Drip / Sprinkler");

  // Step 4 (Worker fields)
  const [skillsText, setSkillsText] = useState("Harvesting, Weeding, Spraying");
  const [experienceYears, setExperienceYears] = useState("3");
  const [expectedWage, setExpectedWage] = useState("550");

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
    try {
      const res = await apiFetch("/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: mobile }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpNotice(
          data.detail ||
            "Real SMS OTP provider not configured on server. You can complete registration using email verification."
        );
        return;
      }
      setOtpSent(true);
      setOtpNotice(
        `Real SMS OTP dispatched via ${data.provider} to ${data.phone}. Enter the 6-digit code below.`
      );
    } catch {
      setOtpNotice("Unable to reach OTP service right now. Proceed with Email Registration.");
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    try {
      const res = await apiFetch("/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: mobile, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "OTP verification failed");
      setOtpVerified(true);
      setOtpNotice("Mobile number verified cryptographically!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP verification failed");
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
    if (s === 4 && role === "farmer" && Number(landAreaHa) <= 0) {
      setError("Please enter a valid land area (> 0 ha).");
      return false;
    }
    if (s === 4 && role === "worker" && Number(expectedWage) <= 0) {
      setError("Please enter a valid expected daily wage (> ₹0).");
      return false;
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
    try {
      const createdUser = await register({
        email: email.trim(),
        password,
        role,
        first_name: firstName.trim(),
        middle_name: middleName.trim(),
        surname: surname.trim(),
        phone: mobile.trim(),
        dob,
        address,
        state: stateName,
        district,
        taluka,
        village: village.trim(),
        land_area_ha: role === "farmer" ? Number(landAreaHa) : undefined,
        soil_type: role === "farmer" ? soilType : undefined,
        irrigation_type: role === "farmer" ? irrigationType : undefined,
        skills:
          role === "worker"
            ? skillsText
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : [],
        experience_years: role === "worker" ? Number(experienceYears) : 0,
        expected_wage_per_day: role === "worker" ? Number(expectedWage) : 550,
      });
      setLocation({ stateName, district, taluka, village: village.trim() });
      router.push(getRoleHomePath(createdUser.role));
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
        title="5-Step KrishiSetu Registration"
        subtitle="Select Farmer or Farm Worker role, complete your location profile, and launch directly into your role dashboard."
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

        <div className="space-y-5 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          {error && <ErrorState message={error} />}

          {/* Step 1: Role, Name & Mobile */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-emerald-950">
                Step 1: Select Role, Identity & Mobile Number
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  {
                    id: "farmer" as PublicRole,
                    label: "Farmer",
                    desc: "Full AI tools, Market Prices, DSS, Equipment & Hire",
                    icon: Sprout,
                  },
                  {
                    id: "worker" as PublicRole,
                    label: "Farm Worker",
                    desc: "Job Listings, Applications, Work Offers & History",
                    icon: Users,
                  },
                  {
                    id: "owner" as PublicRole,
                    label: "Equipment Owner",
                    desc: "List tractors & implements for farmers",
                    icon: Tractor,
                  },
                ].map((rc) => {
                  const Icon = rc.icon;
                  return (
                    <button
                      key={rc.id}
                      type="button"
                      onClick={() => setRole(rc.id)}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition ${
                        role === rc.id
                          ? "border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/20"
                          : "border-emerald-200 text-emerald-800 hover:bg-emerald-50/40"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <Icon className="h-4 w-4 text-emerald-700" />
                        <span>{rc.label}</span>
                      </div>
                      <p className="text-[11px] font-normal text-emerald-700">{rc.desc}</p>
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
                Mobile: <strong>{formattedPhone}</strong>. OTP verification sends only via real SMS
                gateways (Twilio / Fast2SMS) and is never simulated.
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
                Step 3: Email, Password & Location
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

          {/* Step 4: Role-Specific Details */}
          {step === 4 && (
            <div className="space-y-4">
              {role === "worker" ? (
                <>
                  <h2 className="text-lg font-bold text-emerald-950">
                    Step 4: Farm Worker Skills & Expected Wage
                  </h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                        Agricultural Skills (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                        className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                        Experience (Years)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                        Expected Daily Wage (₹/day)
                      </label>
                      <input
                        type="number"
                        min="100"
                        value={expectedWage}
                        onChange={(e) => setExpectedWage(e.target.value)}
                        className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-lg font-bold text-emerald-950">
                    Step 4: {role === "farmer" ? "Farm Information" : "Partner Details"}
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
                </>
              )}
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
                  {role === "worker" ? (
                    <>
                      <strong>Work Profile:</strong> ₹{expectedWage}/day · {experienceYears} yrs · {skillsText}
                    </>
                  ) : (
                    <>
                      <strong>Farm:</strong> {landAreaHa} ha · {soilType} · {irrigationType}
                    </>
                  )}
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
