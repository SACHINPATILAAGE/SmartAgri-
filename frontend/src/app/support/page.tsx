"use client";

import Link from "next/link";
import { HelpCircle, PhoneCall, BookOpen, ShieldAlert, ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getRoleHomePath } from "@/lib/api";
import { PageHeader } from "@/components/ui/Primitives";

export default function SupportPage() {
  const { user } = useAuth();
  const canAskExpert = user && (user.role === "farmer" || user.role === "admin");
  return (
    <div className="space-y-6">
      <PageHeader
        category="Support"
        title="Help & Farmer Support Center"
        subtitle="Guidance on using KrishiSetu AI tools, official helplines, and dataset transparency."
        icon={HelpCircle}
        bannerImage="/images/hero-farmland.jpg"
        breadcrumbs={[{ label: "Support" }, { label: "Help & Support" }]}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-base font-bold text-emerald-950">
            <PhoneCall className="h-5 w-5 text-emerald-700" />
            Official Farmer Helplines (India / Maharashtra)
          </div>
          <ul className="mt-4 space-y-3 text-sm text-emerald-900">
            <li className="rounded-xl bg-emerald-50/70 p-3">
              <strong>Kisan Call Center (24x7 Toll-Free):</strong> 1800-180-1551
            </li>
            <li className="rounded-xl bg-emerald-50/70 p-3">
              <strong>PM-KISAN Helpline:</strong> 155261 / 011-24300606
            </li>
            <li className="rounded-xl bg-emerald-50/70 p-3">
              <strong>MahaDBT Farmer Portal:</strong> mahadbt.maharashtra.gov.in
            </li>
            <li className="rounded-xl bg-emerald-50/70 p-3">
              <strong>Agmarknet Official Mandis:</strong> agmarknet.gov.in
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-base font-bold text-emerald-950">
            <BookOpen className="h-5 w-5 text-emerald-700" />
            How to Get the Best Results
          </div>
          <ul className="mt-4 space-y-3 text-xs leading-relaxed text-emerald-900">
            <li className="rounded-xl border border-emerald-100 p-3">
              <strong>Disease Scan:</strong> Photograph a single leaf centered in daylight on a plain background. Supported for 38 PlantVillage classes; unsupported crops are clearly disclosed.
            </li>
            <li className="rounded-xl border border-emerald-100 p-3">
              <strong>Location Reuse:</strong> Set your Maharashtra District/Taluka once in the sidebar or registration profile — Crop Advisor, DSS, Equipment Rental, and Workers reuse it automatically.
            </li>
            <li className="rounded-xl border border-emerald-100 p-3">
              <strong>Voice Advisory:</strong> Works in Google Chrome with Web Speech API in English, हिंदी, and मराठी.
            </li>
          </ul>
          {canAskExpert ? (
            <Link
              href="/advise"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Open Ask Expert Chatbot <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <Link
              href={user ? getRoleHomePath(user.role) : "/login"}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              {user ? "Return to My Dashboard" : "Sign In for Full Access"}{" "}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <strong>AI & Dataset Transparency:</strong> KrishiSetu never fabricates missing taluka/village yield histories or fake OTP approvals. Always confirm chemical pesticide/fungicide dosages with your nearest Krishi Vigyan Kendra (KVK) or Agriculture Officer.
        </div>
      </div>
    </div>
  );
}

