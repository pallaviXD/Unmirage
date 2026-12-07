"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Quote,
  Send,
} from "lucide-react";
import { EXAMPLE_BRIEFS } from "@/lib/examples-data";
import { MAX_REQUEST_CHARS, type Point, type PointLabel } from "@/lib/schema";

type FilterTab = "all" | PointLabel;

function highlightQuoteInText(text: string, quote?: string) {
  if (!quote || !quote.trim()) return <span>{text}</span>;
  const idx = text.toLowerCase().indexOf(quote.trim().toLowerCase());
  if (idx < 0) return <span>{text}</span>;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + quote.trim().length);
  const after = text.slice(idx + quote.trim().length);

  return (
    <>
      <span>{before}</span>
      <mark className="bg-venice text-merino px-1.5 py-0.5 rounded font-semibold">
        {match}
      </mark>
      <span>{after}</span>
    </>
  );
}

function AnalyzeContent() {
  const searchParams = useSearchParams();
  const presetParam = searchParams.get("preset");

  const [text, setText] = useState(EXAMPLE_BRIEFS[0].requestText);
  const [points, setPoints] = useState<Point[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [activeQuote, setActiveQuote] = useState<string | undefined>(undefined);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (!presetParam) return;
    const found = EXAMPLE_BRIEFS.find((b) => b.id === presetParam);
    if (found) {
      setText(found.requestText);
      setPoints(null);
      setError(null);
    }
  }, [presetParam]);

  const counts = useMemo(() => {
    const list = points ?? [];
    return {
      all: list.length,
      confirmed: list.filter((p) => p.label === "confirmed").length,
      unclear: list.filter((p) => p.label === "unclear").length,
      missing: list.filter((p) => p.label === "missing").length,
    };
  }, [points]);

  const filteredPoints = useMemo(() => {
    if (!points) return [];
    if (activeTab === "all") return points;
    return points.filter((p) => p.label === activeTab);
  }, [points, activeTab]);

  async function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setActiveQuote(undefined);

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (typeof data.input === "string") {
          setText(data.input);
        }
        setError(data.error || `Request failed with status ${res.status}`);
        return;
      }

      setPoints(data.points ?? []);
      setActiveTab("all");
    } catch {
      setError("Network error while calling /api/extract.");
    } finally {
      setLoading(false);
    }
  }

  function loadSimulatedPreview() {
    const match = EXAMPLE_BRIEFS.find(
      (b) => b.requestText.trim() === text.trim()
    );
    const fallback = match ?? EXAMPLE_BRIEFS[0];
    setText(fallback.requestText);
    setPoints(fallback.previewPoints);
    setError(null);
  }

  async function copyClarificationEmail() {
    if (!points) return;
    const unclear = points.filter((p) => p.label === "unclear");
    const missing = points.filter((p) => p.label === "missing");

    const lines: string[] = [
      "Thanks for sharing your project details! Before we finalize scope and pricing, could you clarify a few items?",
      "",
    ];

    if (unclear.length > 0) {
      lines.push("Items that need concrete detail:");
      for (const u of unclear) {
        lines.push(
          `- ${u.text}${u.quote ? ` (you mentioned "${u.quote}")` : ""}`
        );
      }
      lines.push("");
    }

    if (missing.length > 0) {
      lines.push("Details not yet specified:");
      for (const m of missing) {
        lines.push(`- ${m.text}`);
      }
    }

    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  }

  const charCount = text.length;
  const overLimit = charCount > MAX_REQUEST_CHARS;

  return (
    <div className="pt-28 pb-24 px-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6"
      >
        <div className="space-y-2 max-w-2xl">
          <span className="font-mono text-xs uppercase tracking-[0.22em] text-venice font-semibold">
            Live Extraction Workbench
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-venice tracking-tight">
            Scope Analyzer
          </h1>
          <p className="text-venice-deep/75 text-base">
            Paste any client request below.{" "}
            <code className="font-mono text-xs bg-rock-mist px-1.5 py-0.5 rounded">
              POST /api/extract
            </code>{" "}
            extracts points and verifies every quote through the deterministic
            provenance gate.
          </p>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_BRIEFS.map((brief) => (
            <button
              key={brief.id}
              type="button"
              onClick={() => {
                setText(brief.requestText);
                setPoints(null);
                setError(null);
                setActiveQuote(undefined);
              }}
              className="rounded-full bg-merino-light hover:bg-rock-mist border border-merino-border px-3.5 py-1.5 text-xs font-semibold text-venice transition-colors"
            >
              {brief.title}
            </button>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT: Input Form & Quote Provenance Highlight */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-5 space-y-6"
        >
          <form
            onSubmit={handleExtract}
            className="rounded-3xl bg-merino-light border border-merino-border p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <label
                htmlFor="request-input"
                className="font-mono text-xs uppercase tracking-widest text-venice font-semibold"
              >
                Client Project Request
              </label>
              <span
                className={`font-mono text-xs ${
                  overLimit ? "text-red-700 font-bold" : "text-venice/60"
                }`}
              >
                {charCount} / {MAX_REQUEST_CHARS}
              </span>
            </div>

            <textarea
              id="request-input"
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste an email, Slack message, or RFP snippet..."
              className="w-full rounded-2xl bg-merino border border-merino-border focus:border-venice focus:ring-2 focus:ring-rock/50 outline-none p-4 text-sm text-venice-deep leading-relaxed resize-y transition-all"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={loading || text.trim().length === 0 || overLimit}
                className="inline-flex items-center gap-2 rounded-full bg-venice hover:bg-venice-deep disabled:opacity-50 disabled:cursor-not-allowed text-merino font-semibold px-6 py-3 text-sm shadow-md transition-all hover:-translate-y-0.5"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Running Gate...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Extract &amp; Verify</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={loadSimulatedPreview}
                className="text-xs font-mono text-venice/75 hover:text-venice underline underline-offset-4"
              >
                Preview Sample Output (Offline)
              </button>
            </div>
          </form>

          {/* Error Banner (preserves input!) */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="rounded-2xl bg-rock-mist border border-venice/30 p-4 text-sm text-venice-deep space-y-2"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-venice shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-venice">
                      Extraction failed (your input was preserved)
                    </p>
                    <p className="font-mono text-xs mt-1 text-venice-deep/80">
                      {error}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-venice/75 pl-7">
                  Ensure <code className="font-mono">GEMINI_API_KEY</code> is
                  set in <code className="font-mono">.env.local</code>, or click{" "}
                  <strong>Preview Sample Output</strong> above to inspect the
                  verified sample breakdown.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Quote Provenance Inspector */}
          {points && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl bg-merino-light border border-merino-border p-5 space-y-2"
            >
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                <Quote className="w-3.5 h-3.5" />
                <span>Provenance Highlighter</span>
              </div>
              <p className="text-xs text-venice/70">
                Hover or click any point on the right to highlight its exact
                verbatim quote inside the original request:
              </p>
              <div className="rounded-2xl bg-merino border border-merino-border p-4 text-sm leading-relaxed text-venice-deep">
                {highlightQuoteInText(text, activeQuote)}
              </div>
            </motion.div>
          )}
        </motion.div>

        {/* RIGHT: Refracted Results */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55 }}
          className="lg:col-span-7 space-y-5"
        >
          {!points ? (
            <div className="rounded-3xl border-2 border-dashed border-merino-border bg-merino-light/50 p-12 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rock-mist text-venice flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-venice">
                Ready to dissolve the mirage
              </h2>
              <p className="text-sm text-venice-deep/75 max-w-md mx-auto">
                Click <strong>Extract &amp; Verify</strong> to call the live
                Gemini + Provenance Gate endpoint, or try an offline sample
                preview.
              </p>
            </div>
          ) : (
            <>
              {/* Filter Tabs + Copy Follow-up */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-merino-light border border-merino-border rounded-2xl p-2">
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: "all", label: `All (${counts.all})` },
                      {
                        id: "confirmed",
                        label: `Confirmed (${counts.confirmed})`,
                      },
                      { id: "unclear", label: `Unclear (${counts.unclear})` },
                      { id: "missing", label: `Missing (${counts.missing})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-colors ${
                        activeTab === tab.id
                          ? "bg-venice text-merino"
                          : "text-venice hover:bg-rock-mist/60"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={copyClarificationEmail}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rock-mist hover:bg-rock/50 text-venice text-xs font-semibold px-3.5 py-2 transition-colors"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied Email</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Follow-Up Questions</span>
                    </>
                  )}
                </button>
              </div>

              {/* Points List */}
              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {filteredPoints.map((point, idx) => {
                    const isConfirmed = point.label === "confirmed";
                    const isUnclear = point.label === "unclear";

                    return (
                      <motion.div
                        key={point.id}
                        layout
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ delay: idx * 0.03 }}
                        onMouseEnter={() => setActiveQuote(point.quote)}
                        onClick={() => setActiveQuote(point.quote)}
                        className={`rounded-2xl p-5 border transition-all cursor-pointer ${
                          isConfirmed
                            ? "bg-venice text-merino border-venice-deep shadow-md"
                            : isUnclear
                            ? "bg-rock-mist text-venice-deep border-rock"
                            : "bg-merino-light text-venice-deep border-dashed border-venice/35"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full ${
                                  isConfirmed
                                    ? "bg-merino/15 text-rock"
                                    : isUnclear
                                    ? "bg-venice/15 text-venice"
                                    : "bg-merino border border-merino-border text-venice/75"
                                }`}
                              >
                                {isConfirmed && (
                                  <CheckCircle2 className="w-3 h-3" />
                                )}
                                {isUnclear && (
                                  <AlertTriangle className="w-3 h-3" />
                                )}
                                {!isConfirmed && !isUnclear && (
                                  <HelpCircle className="w-3 h-3" />
                                )}
                                {point.label}
                              </span>

                              <span
                                className={`font-mono text-[11px] px-2 py-0.5 rounded-full ${
                                  isConfirmed
                                    ? "bg-venice-deep/60 text-merino/80"
                                    : "bg-merino/80 text-venice/70"
                                }`}
                              >
                                {point.category}
                              </span>
                            </div>

                            <h3 className="font-semibold text-base">
                              {point.text}
                            </h3>

                            {point.quote ? (
                              <p
                                className={`font-mono text-xs ${
                                  isConfirmed
                                    ? "text-rock"
                                    : "text-venice/80"
                                }`}
                              >
                                quote: &ldquo;{point.quote}&rdquo;
                              </p>
                            ) : (
                              <p className="font-mono text-xs text-venice/60">
                                Missing from request (fixed scope checklist)
                              </p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <Suspense
      fallback={
        <div className="pt-32 pb-24 px-6 max-w-7xl mx-auto text-center font-mono text-sm text-venice">
          Loading Scope Analyzer...
        </div>
      }
    >
      <AnalyzeContent />
    </Suspense>
  );
}
