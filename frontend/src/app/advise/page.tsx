"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  Send,
  Volume2,
  Square,
} from "lucide-react";
import { useLanguage, Lang } from "@/context/LanguageContext";
import { API_URL } from "@/lib/config";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  lang: Lang;
  fallback?: boolean;
}

const SPEECH_LOCALES: Record<Lang, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

const SAMPLE_QUESTIONS: Record<Lang, string[]> = {
  en: [
    "How do I control whitefly on cotton?",
    "What is the best time and NPK dose for soyabean in Kharif?",
    "How to prevent early blight in tomato plants?",
  ],
  hi: [
    "कपास में सफेद मक्खी (whitefly) को कैसे नियंत्रित करें?",
    "खरीफ सोयाबीन के लिए सही खाद और बुवाई का समय क्या है?",
    "टमाटर में झुलसा रोग से बचाव कैसे करें?",
  ],
  mr: [
    "कापसावरील पांढऱ्या माशीचे नियंत्रण कसे करावे?",
    "खरीप सोयाबीनसाठी योग्य खत आणि पेरणीची वेळ कोणती?",
    "टोमॅटोवरील करपा रोग कसा रोखावा?",
  ],
};

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export default function AdvisePage() {
  const { lang, setLang, t } = useLanguage();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const askQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      lang,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/advise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, lang }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Server error (${res.status})`);
      }
      const data = await res.json();
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.answer,
        lang,
        fallback: Boolean(data.fallback),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askQuestion(question);
  };

  const handleVoiceInput = () => {
    setError(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setError(
        "Voice recognition is not supported in this browser. Please use Google Chrome or type your question."
      );
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = SPEECH_LOCALES[lang];
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = (ev) => {
      setError(`Voice input error: ${ev.error}. You can type your question instead.`);
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognition.start();
  };

  const handleSpeak = (msg: ChatMessage) => {
    if (!("speechSynthesis" in window)) {
      setError("Text-to-speech is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    if (speakingId === msg.id) {
      setSpeakingId(null);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(msg.text);
    utterance.lang = SPEECH_LOCALES[msg.lang];
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <MessageSquareText className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-emerald-950">{t.advise.title}</h1>
              <p className="text-sm text-emerald-700">{t.advise.subtitle}</p>
            </div>
          </div>

          <div className="flex rounded-xl border border-emerald-200 bg-emerald-50 p-1">
            {(["en", "hi", "mr"] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  lang === code
                    ? "bg-emerald-600 text-white"
                    : "text-emerald-900 hover:bg-emerald-100"
                }`}
              >
                {code === "en" ? "English" : code === "hi" ? "हिंदी" : "मराठी"}
              </button>
            ))}
          </div>
        </div>

        {/* Sample Questions */}
        <div className="mt-5">
          <div className="text-xs font-bold uppercase text-emerald-800">
            {t.advise.sampleTitle}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {SAMPLE_QUESTIONS[lang].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-left text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Chat Messages */}
        <div className="mt-6 min-h-[260px] max-h-[420px] space-y-3 overflow-y-auto rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4">
          {messages.length === 0 && (
            <div className="py-12 text-center text-sm text-emerald-700">
              {t.advise.subtitle}
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                  msg.role === "user"
                    ? "bg-emerald-600 text-white"
                    : "border border-emerald-200 bg-white text-emerald-950"
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>
                {msg.role === "assistant" && (
                  <div className="mt-2 flex items-center justify-between gap-3 border-t border-emerald-100 pt-2">
                    <button
                      type="button"
                      onClick={() => handleSpeak(msg)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      {speakingId === msg.id ? (
                        <>
                          <Square className="h-3.5 w-3.5" />
                          {t.advise.stopAudio}
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          {t.advise.listenBtn}
                        </>
                      )}
                    </button>
                    {msg.fallback && (
                      <span className="text-[11px] font-medium text-amber-700">
                        Offline KVK Advisory Cache
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-sm text-emerald-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t.common.loading}
            </div>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={listening ? t.advise.listening : t.advise.placeholder}
            className="flex-1 rounded-xl border border-emerald-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleVoiceInput}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-bold transition ${
                listening
                  ? "bg-red-600 text-white animate-pulse"
                  : "border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {t.advise.micBtn}
            </button>
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {t.advise.send}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

