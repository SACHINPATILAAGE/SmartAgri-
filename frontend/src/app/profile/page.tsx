"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLocation } from "@/context/LocationContext";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, ErrorState } from "@/components/ui/Primitives";

function ProfileInner() {
  const { user, updateProfile, refreshProfile } = useAuth();
  const { districtsMap, setLocation } = useLocation();

  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [middleName, setMiddleName] = useState(user?.middleName || "");
  const [surname, setSurname] = useState(user?.surname || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [dob, setDob] = useState(user?.dob || "");
  const [address, setAddress] = useState(user?.address || "");
  const [district, setDistrict] = useState(user?.district || "PUNE");
  const [taluka, setTaluka] = useState(user?.taluka || "Baramati");
  const [village, setVillage] = useState(user?.village || "");

  // Farmer fields
  const [landAreaHa, setLandAreaHa] = useState(String(user?.landAreaHa || "2.0"));
  const [soilType, setSoilType] = useState(user?.soilType || "Black Cotton (Regur)");
  const [irrigationType, setIrrigationType] = useState(user?.irrigationType || "Drip / Sprinkler");

  // Worker fields
  const [skillsText, setSkillsText] = useState(
    (user?.workerProfile?.skills || ["Harvesting", "Spraying"]).join(", ")
  );
  const [expYears, setExpYears] = useState(String(user?.workerProfile?.experienceYears ?? 2));
  const [wage, setWage] = useState(String(user?.workerProfile?.expectedWagePerDay ?? 550));
  const [available, setAvailable] = useState(user?.workerProfile?.available ?? true);

  // OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpMessage, setOtpMessage] = useState<string | null>(null);

  // Password state
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.firstName || "");
    setMiddleName(user.middleName || "");
    setSurname(user.surname || "");
    setPhone(user.phone || "");
    setDob(user.dob || "");
    setAddress(user.address || "");
    setDistrict(user.district || "PUNE");
    setTaluka(user.taluka || "Baramati");
    setVillage(user.village || "");
    if (user.landAreaHa) setLandAreaHa(String(user.landAreaHa));
    if (user.soilType) setSoilType(user.soilType);
    if (user.irrigationType) setIrrigationType(user.irrigationType);
    if (user.workerProfile) {
      setSkillsText(user.workerProfile.skills.join(", "));
      setExpYears(String(user.workerProfile.experienceYears));
      setWage(String(user.workerProfile.expectedWagePerDay));
      setAvailable(user.workerProfile.available);
    }
  }, [user]);

  const districtKeys = Object.keys(districtsMap).sort();
  const talukas = districtsMap[district]?.talukas || [];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await updateProfile({
        first_name: firstName,
        middle_name: middleName,
        surname,
        phone,
        dob,
        address,
        district,
        taluka,
        village,
        ...(user?.role === "farmer"
          ? {
              land_area_ha: Number(landAreaHa),
              soil_type: soilType,
              irrigation_type: irrigationType,
            }
          : {}),
        ...(user?.role === "worker"
          ? {
              skills: skillsText
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              experience_years: Number(expYears),
              expected_wage_per_day: Number(wage),
              available,
            }
          : {}),
      });
      setLocation({ district, taluka, village });
      setSuccess("Profile saved and synced across KrishiSetu modules.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const handleSendOtp = async () => {
    setError(null);
    setOtpMessage(null);
    const res = await apiFetch("/auth/otp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    const d = await res.json();
    if (!res.ok) {
      setOtpMessage(d.detail || "Real SMS OTP provider is not configured on backend.");
      return;
    }
    setOtpSent(true);
    setOtpMessage(`Real SMS OTP sent to ${d.phone} via ${d.provider}.`);
  };

  const handleVerifyOtp = async () => {
    setError(null);
    const res = await apiFetch("/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, code: otpCode }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.detail || "OTP verification failed");
      return;
    }
    setOtpMessage("Mobile number verified!");
    await refreshProfile();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch("/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: curPass, new_password: newPass }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "Password update failed");
      setCurPass("");
      setNewPass("");
      setSuccess("Password changed securely. Other active sessions revoked.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to change password");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="Account & Security"
        title="Complete Profile Management"
        subtitle={`Manage your ${user?.role.toUpperCase()} identity, Maharashtra location, mobile OTP status, and password.`}
        icon={User}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: "Profile" }]}
      />

      {error && <ErrorState message={error} />}
      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-5 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm lg:col-span-2"
        >
          <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
            <h2 className="text-base font-bold text-emerald-950">Personal & Role Information</h2>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase text-emerald-900">
              {user?.role}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                First Name
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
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
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Surname
              </label>
              <input
                type="text"
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Phone
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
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
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                District
              </label>
              <select
                value={district}
                onChange={(e) => {
                  const d = e.target.value;
                  setDistrict(d);
                  const firstT = districtsMap[d]?.talukas?.[0] || "";
                  if (firstT) setTaluka(firstT);
                }}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold"
              >
                {districtKeys.length > 0 ? (
                  districtKeys.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))
                ) : (
                  <option value={district}>{district}</option>
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Taluka
              </label>
              {talukas.length > 0 ? (
                <select
                  value={taluka}
                  onChange={(e) => setTaluka(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold"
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
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                />
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                Village
              </label>
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {user?.role === "farmer" && (
            <div className="grid grid-cols-1 gap-3 border-t border-emerald-100 pt-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Land Area (ha)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={landAreaHa}
                  onChange={(e) => setLandAreaHa(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Soil Type
                </label>
                <select
                  value={soilType}
                  onChange={(e) => setSoilType(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option>Black Cotton (Regur)</option>
                  <option>Red Lateritic</option>
                  <option>Alluvial / Loamy</option>
                  <option>Medium Clay Loam</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Irrigation
                </label>
                <select
                  value={irrigationType}
                  onChange={(e) => setIrrigationType(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option>Drip / Sprinkler</option>
                  <option>Canal / Well Irrigated</option>
                  <option>Rainfed</option>
                </select>
              </div>
            </div>
          )}

          {user?.role === "worker" && (
            <div className="space-y-3 border-t border-emerald-100 pt-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                    Experience (yrs)
                  </label>
                  <input
                    type="number"
                    value={expYears}
                    onChange={(e) => setExpYears(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-emerald-900">
                    Expected Wage (₹/day)
                  </label>
                  <input
                    type="number"
                    value={wage}
                    onChange={(e) => setWage(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-end gap-2 pb-2 text-xs font-bold text-emerald-900">
                  <input
                    type="checkbox"
                    checked={available}
                    onChange={(e) => setAvailable(e.target.checked)}
                  />
                  Available for Work Requests
                </label>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>

        {/* Security Sidebar: OTP Verification + Change Password */}
        <div className="space-y-6">
          <div className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase text-emerald-950">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Mobile OTP Verification
            </h2>
            {user?.otpVerified ? (
              <div className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
                Mobile {user.phone} is OTP verified.
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                <p className="text-emerald-800">
                  Verify <strong>{phone || "your mobile"}</strong> via configured SMS gateway.
                </p>
                {otpMessage && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
                    {otpMessage}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleSendOtp}
                  className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
                >
                  Send Real OTP
                </button>
                {otpSent && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit code"
                      className="flex-1 rounded-xl border border-emerald-200 px-2.5 py-1.5"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      className="rounded-xl bg-emerald-700 px-3 py-1.5 font-bold text-white"
                    >
                      Verify
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={handleChangePassword}
            className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm"
          >
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase text-emerald-950">
              <KeyRound className="h-4 w-4 text-emerald-700" />
              Change Password
            </h2>
            <input
              type="password"
              required
              value={curPass}
              onChange={(e) => setCurPass(e.target.value)}
              placeholder="Current password"
              className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="w-full rounded-xl border border-emerald-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-700 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              Update Password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RouteGuard>
      <ProfileInner />
    </RouteGuard>
  );
}

