"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  ShieldAlert,
  HelpCircle,
  XCircle,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  gate,
  normalise,
  sentenceAround,
  QuoteNotFoundError,
} from "@/lib/gate";
import { MirageScene } from "@/components/three/MirageScene";

const GATE_PRESETS = [
  {
    label: "Confirmed Quote",
    request:
      "I need a modern website for my bakery, with online ordering, quickly.",
    pointText: "Online ordering",
    quote: "online ordering",
  },
  {
    label: "Vague Word ('modern')",
    request:
      "I need a modern website for my bakery, with online ordering, quickly.",
    pointText: "Modern design",
    quote: "modern",
  },
  {
    label: "Hedged ('maybe ... later')",
    request: "Build a bakery site. Maybe a blog later.",
    pointText: "Blog",
    quote: "blog",
  },
  {
    label: "Fake Quote (Rejected)",
    request: "I need a bakery website with online ordering.",
    pointText: "Native iOS mobile app",
    quote: "native iOS app",
  },
  {
    label: "No Keyword Overlap",
    request: "I need a website for my bakery.",
    pointText: "Stripe payment integration",
    quote: "website for my bakery",
  },
];

export default function GateExplorerPage() {
  const [request, setRequest] = useState(GATE_PRESETS[0].request);
  const [pointText, setPointText] = useState(GATE_PRESETS[0].pointText);
  const [quote, setQuote] = useState(GATE_PRESETS[0].quote);

  const inspection = useMemo(() => {
    const normReq = normalise(request);
    const normQuote = normalise(quote);
    const hasQuote = normQuote.length > 0;
    const matchIndex = hasQuote ? normReq.indexOf(normQuote) : -1;
    const sentence =
      matchIndex >= 0 ? sentenceAround(request, matchIndex, normQuote.length) : "";

    let result: "confirmed" | "unclear" | "missing" | "quote_not_found" =
      "missing";
    let errorMsg: string | null = null;

    try {
      result = gate({ text: pointText, quote: quote || null }, request);
    } catch (err) {
      if (err instanceof QuoteNotFoundError) {
        result = "quote_not_found";
        errorMsg = err.message;
      }
    }

    return {
      normReq,
      normQuote,
      hasQuote,
      matchIndex,
      sentence,
      result,
      errorMsg,
    };
  }, [request, pointText, quote]);

  const clarityScore =
    inspection.result === "confirmed"
      ? 1
      : inspection.result === "unclear"
      ? 0.4
      : 0.1;

  return (
    <div className="pt-28 pb-24 px-6 max-w-7xl mx-auto space-y-12">
      {/* Header + Mini 3D Prism */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-7 space-y-4"
        >
          <span className="font-mono text-xs uppercase tracking-[0.22em] text-venice font-semibold">
            lib/gate.ts &middot; Plain Code, Zero AI
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-venice tracking-tight">
            Provenance Gate Explorer
          </h1>
          <p className="text-venice-deep/80 text-base sm:text-lg max-w-2xl leading-relaxed">
            Test the exact deterministic TypeScript gate running inside{" "}
            <code className="font-mono text-xs bg-rock-mist px-1.5 py-0.5 rounded">
              lib/gate.ts
            </code>
            . Edit the request, point, or quote below and watch the 3D crystal
            and pipeline rules react instantaneously.
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            {GATE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setRequest(preset.request);
                  setPointText(preset.pointText);
                  setQuote(preset.quote);
                }}
                className="rounded-full bg-merino-light hover:bg-rock-mist border border-merino-border px-3.5 py-1.5 text-xs font-semibold text-venice transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </motion.div>

        <div className="lg:col-span-5 h-64 rounded-3xl bg-gradient-to-b from-rock-mist/60 to-merino-light border border-venice/15 overflow-hidden relative">
          <MirageScene clarity={clarityScore} compact />
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between font-mono text-[11px] text-venice bg-merino/85 backdrop-blur px-3 py-1.5 rounded-full border border-merino-border">
            <span>Gate Verdict</span>
            <span className="font-bold uppercase">{inspection.result}</span>
          </div>
        </div>
      </div>

      {/* Interactive Inputs + Step-by-Step Trace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-6 rounded-3xl bg-merino-light border border-merino-border p-6 space-y-5"
        >
          <div className="space-y-2">
            <label className="font-mono text-xs uppercase tracking-widest text-venice font-semibold">
              1. Original Request
            </label>
            <textarea
              rows={4}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              className="w-full rounded-2xl bg-merino border border-merino-border focus:border-venice outline-none p-3.5 text-sm text-venice-deep"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                2. Extracted Point Text
              </label>
              <input
                type="text"
                value={pointText}
                onChange={(e) => setPointText(e.target.value)}
                className="w-full rounded-2xl bg-merino border border-merino-border focus:border-venice outline-none px-3.5 py-2.5 text-sm text-venice-deep"
              />
            </div>

            <div className="space-y-2">
              <label className="font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                3. AI-Quoted Substring
              </label>
              <input
                type="text"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Leave blank to test null quote"
                className="w-full rounded-2xl bg-merino border border-merino-border focus:border-venice outline-none px-3.5 py-2.5 text-sm font-mono text-venice-deep"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-merino border border-merino-border p-4 space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-venice/65">
              Normalised Request (case, spaces, curly quotes flattened)
            </p>
            <p className="font-mono text-xs text-venice-deep break-words">
              {inspection.normReq || "(empty)"}
            </p>
          </div>
        </motion.div>

        {/* Gate Trace */}
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-6 space-y-4"
        >
          {/* Verdict Banner */}
          <div
            className={`rounded-3xl p-6 border shadow-sm flex items-center justify-between gap-4 ${
              inspection.result === "confirmed"
                ? "bg-venice text-merino border-venice-deep"
                : inspection.result === "unclear"
                ? "bg-rock-mist text-venice-deep border-rock"
                : inspection.result === "quote_not_found"
                ? "bg-red-950 text-merino border-red-800"
                : "bg-merino-light text-venice border-dashed border-venice/35"
            }`}
          >
            <div className="flex items-center gap-3">
              {inspection.result === "confirmed" && (
                <ShieldCheck className="w-8 h-8 text-rock" />
              )}
              {inspection.result === "unclear" && (
                <ShieldAlert className="w-8 h-8 text-venice" />
              )}
              {inspection.result === "quote_not_found" && (
                <XCircle className="w-8 h-8 text-red-300" />
              )}
              {inspection.result === "missing" && (
                <HelpCircle className="w-8 h-8 text-venice" />
              )}
              <div>
                <p className="font-mono text-xs uppercase tracking-widest opacity-80">
                  Final Gate Decision
                </p>
                <p className="font-display text-3xl font-bold capitalize">
                  {inspection.result.replace(/_/g, " ")}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs px-3 py-1 rounded-full bg-black/15">
              gate(point, request)
            </span>
          </div>

          {/* Pipeline Checklist Steps */}
          <div className="rounded-3xl bg-merino-light border border-merino-border p-6 space-y-3">
            {[
              {
                title: "Step 1 — Quote provided",
                pass: inspection.hasQuote,
                detail: inspection.hasQuote
                  ? `Normalised quote: "${inspection.normQuote}"`
                  : "No quote provided -> returns missing",
              },
              {
                title: "Step 2 — Verbatim indexOf check",
                pass: inspection.matchIndex >= 0,
                detail:
                  inspection.matchIndex >= 0
                    ? `Matched at index ${inspection.matchIndex}`
                    : inspection.hasQuote
                    ? `Rejected: quote_not_found (triggers Gemini retry)`
                    : "Skipped (no quote)",
              },
              {
                title: "Step 3 — Sentence negation / hedge check",
                pass:
                  inspection.matchIndex >= 0 &&
                  inspection.result === "confirmed",
                warn:
                  inspection.matchIndex >= 0 &&
                  inspection.result === "unclear",
                detail: inspection.sentence
                  ? `Sentence: "${inspection.sentence}"`
                  : "Awaiting valid quote match",
              },
              {
                title: "Step 4 — Vague word & keyword overlap check",
                pass: inspection.result === "confirmed",
                warn: inspection.result === "unclear",
                detail:
                  inspection.result === "confirmed"
                    ? "No vague words in quote and shared key words verified"
                    : inspection.result === "unclear"
                    ? "Downgraded to unclear (hedge, vague word, or zero keyword overlap)"
                    : "Did not reach confirmation",
              },
            ].map((step) => (
              <div
                key={step.title}
                className="rounded-2xl bg-merino border border-merino-border px-4 py-3 flex items-start gap-3"
              >
                {step.pass ? (
                  <CheckCircle2 className="w-4 h-4 text-venice shrink-0 mt-0.5" />
                ) : step.warn ? (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-venice/45 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-sm font-semibold text-venice">
                    {step.title}
                  </p>
                  <p className="font-mono text-xs text-venice-deep/75 mt-0.5">
                    {step.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
