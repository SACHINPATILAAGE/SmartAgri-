"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Camera,
  Upload,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  Leaf,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { API_URL } from "@/lib/config";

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

export default function DiseasePage() {
  const { t } = useLanguage();
  const [supportedInfo, setSupportedInfo] = useState<SupportedInfo | null>(null);
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/disease/supported`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SupportedInfo | null) => {
        if (data) setSupportedInfo(data);
      })
      .catch(() => { });
  }, []);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiseaseResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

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
      const res = await fetch(`${API_URL}/disease`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Server error (${res.status})`);
      }
      const data = (await res.json()) as DiseaseResult;
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.common.backHome}
      </Link>

      <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Leaf className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-emerald-950">{t.disease.title}</h1>
            <p className="text-sm text-emerald-700">{t.disease.subtitle}</p>
          </div>
        </div>

        {/* Hidden file inputs */}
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

        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
          <strong>Tip for highest accuracy:</strong> Photograph a <strong>single affected leaf centered</strong> against a plain, uncluttered background in clear daylight.
          {supportedInfo && (
            <div className="mt-2 border-t border-emerald-200 pt-2 text-[11px] text-emerald-800">
              <div>
                <strong>Supported ({supportedInfo.supported_classes_count} PlantVillage classes):</strong>{" "}
                {supportedInfo.supported_crops.join(", ")}
              </div>
              <div className="mt-0.5 text-amber-800">
                <strong>Not supported by current model:</strong>{" "}
                {supportedInfo.unsupported_maharashtra_crops.join(", ")}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 px-4 py-4 text-base font-bold text-emerald-900 transition hover:bg-emerald-100"
          >
            <Upload className="h-5 w-5 text-emerald-700" />
            {t.disease.uploadBtn}
          </button>
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 px-4 py-4 text-base font-bold text-emerald-900 transition hover:bg-emerald-100"
          >
            <Camera className="h-5 w-5 text-emerald-700" />
            {t.disease.cameraBtn}
          </button>
        </div>

        {preview && (
          <div className="mt-6 flex flex-col items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="Selected leaf preview"
              className="max-h-72 rounded-2xl border border-emerald-200 object-contain shadow-sm"
            />
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
            >
              {loading && <Loader2 className="h-5 w-5 animate-spin" />}
              {loading ? t.disease.analyzing : t.disease.analyzeBtn}
            </button>
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
            {result.confidence_percent < 70 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-900">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <span>{t.disease.lowConfWarning}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-white p-4 shadow-sm">
                <div className="text-xs font-semibold uppercase text-emerald-700">
                  {t.disease.crop}
                </div>
                <div className="mt-1 text-xl font-bold text-emerald-950">
                  {result.crop}
                </div>
              </div>
              <div className="rounded-xl bg-white p-4 shadow-sm">
                <div className="text-xs font-semibold uppercase text-emerald-700">
                  {t.disease.detected}
                </div>
                <div className="mt-1 flex items-center gap-2 text-xl font-bold text-emerald-950">
                  {result.is_healthy ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                  )}
                  {result.disease}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between text-sm font-semibold text-emerald-950">
                <span>{t.disease.confidence}</span>
                <span>{result.confidence_percent}%</span>
              </div>
              <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-emerald-100">
                <div
                  className={`h-full rounded-full transition-all ${result.confidence_percent >= 70
                      ? "bg-emerald-600"
                      : "bg-amber-500"
                    }`}
                  style={{ width: `${Math.min(100, result.confidence_percent)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl bg-white p-4 shadow-sm">
              <h2 className="text-base font-bold text-emerald-950">
                {t.disease.remedy}
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-emerald-900">
                {result.remedy}
              </p>
            </div>

            {result.top_predictions && result.top_predictions.length > 1 && (
              <div className="rounded-xl bg-white p-4 shadow-sm">
                <h3 className="text-xs font-bold uppercase text-emerald-800">
                  Top 3 Model Candidates
                </h3>
                <div className="mt-2 space-y-2">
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
  );
}

