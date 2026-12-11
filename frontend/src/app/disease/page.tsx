"use client";

import { useEffect, useState, useRef } from "react";
import {
  Camera,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Leaf,
  Info,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useNotifications } from "@/context/NotificationContext";
import { apiFetch } from "@/lib/api";
import RouteGuard from "@/components/RouteGuard";
import { PageHeader, ErrorState, LoadingState } from "@/components/ui/Primitives";

interface DiseasePrediction {
  raw_label: string;
  crop: string;
  disease: string;
  confidence: number;
  confidence_percent: number;
}

interface DiseaseResult extends DiseasePrediction {
  is_healthy: boolean;
  remedy: string;
  top_predictions?: DiseasePrediction[];
}

interface SupportedInfo {
  supported_classes_count: number;
  supported_crops: string[];
  unsupported_maharashtra_crops: string[];
  disclaimer: string;
}

function DiseaseInner() {
  const { t } = useLanguage();
  const { pushNotification } = useNotifications();
  const [supportedInfo, setSupportedInfo] = useState<SupportedInfo | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiseaseResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiFetch("/disease/supported")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SupportedInfo | null) => {
        if (data) setSupportedInfo(data);
      })
      .catch(() => { });
  }, []);

  const handleFileChange = (selected: File | null) => {
    if (!selected) return;
    setFile(selected);
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(selected);
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch("/disease", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Server error (${res.status})`);
      }
      const data = (await res.json()) as DiseaseResult;
      setResult(data);
      pushNotification({
        title: `Disease Scan: ${data.crop}`,
        message: `${data.disease} (${data.confidence_percent}% confidence)`,
        category: "ai",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        category="AI Agriculture"
        title={t.disease.title}
        subtitle={t.disease.subtitle}
        icon={Leaf}
        bannerImage="/images/banner-disease.jpg"
        breadcrumbs={[{ label: "AI Agriculture" }, { label: t.nav.disease }]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Upload & Preview Panel */}
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm lg:col-span-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
          />

          <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 p-5 text-center">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt="Selected leaf preview"
                className="mx-auto max-h-64 rounded-xl object-contain"
              />
            ) : (
              <div className="py-8">
                <Leaf className="mx-auto h-10 w-10 text-emerald-500" />
                <p className="mt-2 text-xs font-medium text-emerald-800">
                  Center a single affected leaf on a plain background in daylight.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <Upload className="h-4 w-4" />
              {t.disease.uploadBtn}
            </button>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <Camera className="h-4 w-4" />
              {t.disease.cameraBtn}
            </button>
          </div>

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={!file || loading}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? t.disease.analyzing : t.disease.analyzeBtn}
          </button>

          {supportedInfo && (
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-[11px] text-emerald-900">
              <div className="flex items-center gap-1 font-bold">
                <Info className="h-3.5 w-3.5 text-emerald-700" />
                Model Scope ({supportedInfo.supported_classes_count} Classes)
              </div>
              <div className="mt-1 text-emerald-800">
                <strong>Supported:</strong> {supportedInfo.supported_crops.join(", ")}
              </div>
              <div className="mt-1 text-amber-800">
                <strong>Not supported:</strong>{" "}
                {supportedInfo.unsupported_maharashtra_crops.join(", ")}
              </div>
            </div>
          )}
        </div>

        {/* Diagnosis & Remedy Panel */}
        <div className="space-y-4 lg:col-span-3">
          {error && <ErrorState message={error} onRetry={handleAnalyze} />}
          {loading && <LoadingState label={t.disease.analyzing} />}

          {!loading && !result && !error && (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
              <Leaf className="h-10 w-10 text-emerald-400" />
              <h2 className="mt-3 text-base font-bold text-emerald-950">
                Upload a Leaf Photo to Start Diagnosis
              </h2>
              <p className="mt-1 max-w-sm text-xs text-emerald-700">
                ResNet9 analyzes 3 aspect-preserved views (TTA) and returns confidence, top 3 candidates, and actionable prevention/treatment.
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
              {result.confidence_percent < 70 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{t.disease.lowConfWarning}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-emerald-50/70 p-4">
                  <div className="text-[11px] font-bold uppercase text-emerald-700">
                    {t.disease.crop}
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-emerald-950">
                    {result.crop}
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50/70 p-4">
                  <div className="text-[11px] font-bold uppercase text-emerald-700">
                    {t.disease.detected}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xl font-extrabold text-emerald-950">
                    {result.is_healthy ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-amber-600" />
                    )}
                    {result.disease}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-100 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-950">
                  <span>{t.disease.confidence}</span>
                  <span>{result.confidence_percent}%</span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-emerald-100">
                  <div
                    className={`h-full rounded-full ${result.confidence_percent >= 70
                        ? "bg-emerald-600"
                        : "bg-amber-500"
                      }`}
                    style={{ width: `${Math.min(100, result.confidence_percent)}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-emerald-100 p-4">
                <h3 className="text-sm font-bold text-emerald-950">
                  {t.disease.remedy}
                </h3>
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-emerald-900">
                  {result.remedy}
                </p>
              </div>

              {result.top_predictions && result.top_predictions.length > 1 && (
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
                  <h3 className="text-xs font-bold uppercase text-emerald-800">
                    Top 3 Model Candidates
                  </h3>
                  <div className="mt-2 space-y-1.5">
                    {result.top_predictions.map((cand) => (
                      <div
                        key={cand.raw_label}
                        className="flex items-center justify-between text-xs text-emerald-900"
                      >
                        <span>
                          <strong>{cand.crop}</strong> — {cand.disease}
                        </span>
                        <span className="font-bold">{cand.confidence_percent}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DiseasePage() {
  return (
    <RouteGuard allowedRoles={["farmer", "admin"]}>
      <DiseaseInner />
    </RouteGuard>
  );
}
