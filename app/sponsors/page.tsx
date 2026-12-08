"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  Database,
  Globe,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Cpu,
  Sparkles,
  FileText,
} from "lucide-react";

interface HealthPayload {
  ok: boolean;
  llm: {
    provider: string;
    model: string;
    configured: boolean;
  };
  cache: {
    entries: number;
    maxEntries: number;
  };
  sponsors: {
    adaption: {
      configured: boolean;
      baseUrl: string;
      hasApiKey: boolean;
    };
    inkloom: {
      name: string;
      url: string;
      role: string;
      generationStatus: string;
      creditsReserved: string;
    };
    lufolio: {
      eventUrl: string;
      teamName: string;
    };
  };
}

export default function SponsorsPage() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => setHealth(data))
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="pt-28 pb-24 px-6 max-w-7xl mx-auto space-y-12">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl space-y-3"
      >
        <span className="font-mono text-xs uppercase tracking-[0.22em] text-venice font-semibold">
          Connected Ecosystem &amp; System Health
        </span>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-venice tracking-tight">
          Integrations &amp; Diagnostics
        </h1>
        <p className="text-venice-deep/80 text-base sm:text-lg">
          Unmirage runs on live LLM inference paired with a deterministic
          verification gate, portable Markdown brief exports, and direct dataset
          synchronization with Adaption Labs.
        </p>
      </motion.div>

      {/* Live Telemetry Banner */}
      <div className="rounded-3xl bg-venice text-merino p-6 sm:p-8 shadow-lg space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Activity className="w-6 h-6 text-rock" />
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-rock">
                Live System Telemetry
              </p>
              <h2 className="font-display text-2xl font-bold">
                Active Engines &amp; Partner Status
              </h2>
            </div>
          </div>
          <Link
            href="/analyze"
            className="inline-flex items-center gap-2 rounded-full bg-merino text-venice font-semibold text-xs px-4 py-2.5"
          >
            <span>Open Brief Workspace</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading || !health ? (
          <p className="font-mono text-xs text-merino/75">
            Checking backend status...
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-merino/10 border border-merino/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-xs text-rock">
                <Cpu className="w-4 h-4" />
                <span>AI Extraction Engine</span>
              </div>
              <p className="font-semibold text-base flex items-center gap-2">
                {health.llm.configured ? (
                  <CheckCircle2 className="w-4 h-4 text-rock" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rock" />
                )}
                <span>
                  {health.llm.configured
                    ? "Connected (Live LLM)"
                    : "Deterministic Fallback"}
                </span>
              </p>
              <p className="font-mono text-xs text-merino/75">
                {health.llm.provider} | {health.llm.model}
              </p>
            </div>

            <div className="rounded-2xl bg-merino/10 border border-merino/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-xs text-rock">
                <Database className="w-4 h-4" />
                <span>Adaption Labs API</span>
              </div>
              <p className="font-semibold text-base flex items-center gap-2">
                {health.sponsors.adaption.configured ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-rock" />
                    <span>API Key Connected</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-rock" />
                    <span>JSONL Download Ready</span>
                  </>
                )}
              </p>
              <p className="font-mono text-xs text-merino/75 truncate">
                {health.sponsors.adaption.baseUrl}
              </p>
            </div>

            <div className="rounded-2xl bg-merino/10 border border-merino/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-xs text-rock">
                <Sparkles className="w-4 h-4" />
                <span>Inkloom AI Partner</span>
              </div>
              <p className="font-semibold text-base">
                {health.sponsors.inkloom.creditsReserved} Early-Access Credits
              </p>
              <p className="font-mono text-xs text-merino/75">
                inkloom.art | Brand generation upcoming
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Integration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-merino-light border border-merino-border p-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-venice text-merino font-semibold">
              AI Partner Integration
            </span>
            <Database className="w-5 h-5 text-venice" />
          </div>
          <h3 className="font-display text-2xl font-bold text-venice">
            Adaption Labs Eval Datasets
          </h3>
          <p className="text-sm text-venice-deep/80 leading-relaxed">
            In Stage 4 of the Workspace, verified scope extractions and Blind
            Builder match scores are exported as structured JSONL evaluation
            records and can be pushed directly to{" "}
            <code className="font-mono text-xs bg-rock-mist px-1.5 py-0.5 rounded">
              api.prod.adaptionlabs.ai/api/v1/datasets
            </code>{" "}
            using an Adaption API key.
          </p>
          <a
            href="https://adaptionlabs.ai/app/settings?tab=api_keys"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-venice underline underline-offset-4"
          >
            <span>Generate key in Adaption Labs Settings</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="rounded-3xl bg-merino-light border border-merino-border p-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-rock-mist text-venice font-semibold">
              Title Sponsor &amp; Credits
            </span>
            <Sparkles className="w-5 h-5 text-venice" />
          </div>
          <h3 className="font-display text-2xl font-bold text-venice">
            Inkloom AI (inkloom.art)
          </h3>
          <p className="text-sm text-venice-deep/80 leading-relaxed">
            CodeAstra India Title Sponsor and Round 3 evaluation partner. Once
            logo and brand-asset generation opens on{" "}
            <code className="font-mono text-xs bg-rock-mist px-1.5 py-0.5 rounded">
              inkloom.art
            </code>
            , confirmed client visual-style choices from Unmirage briefs can
            feed directly into brand exploration.
          </p>
        </div>

        <div className="rounded-3xl bg-merino-light border border-merino-border p-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-rock-mist text-venice font-semibold">
              High-Speed Inference
            </span>
            <Cpu className="w-5 h-5 text-venice" />
          </div>
          <h3 className="font-display text-2xl font-bold text-venice">
            Multi-Provider LLM + Rule Fallback
          </h3>
          <p className="text-sm text-venice-deep/80 leading-relaxed">
            Supports Groq (<code className="font-mono text-xs">llama-3.3-70b-versatile</code>),
            Google Gemini, OpenRouter, and local Ollama, backed by SHA-256
            request caching, IP rate limiting, and deterministic fallback if any
            upstream provider rate-limits.
          </p>
        </div>

        <div className="rounded-3xl bg-merino-light border border-merino-border p-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-rock-mist text-venice font-semibold">
              Portable Deliverables
            </span>
            <FileText className="w-5 h-5 text-venice" />
          </div>
          <h3 className="font-display text-2xl font-bold text-venice">
            Markdown Briefs &amp; Domain Readiness
          </h3>
          <p className="text-sm text-venice-deep/80 leading-relaxed">
            Download any finalized brief as clean Markdown (<code className="font-mono text-xs">.md</code>)
            with provenance citations and ranked client questions, ready for
            Notion, Linear, GitHub, or email handoff.
          </p>
          <div className="flex items-center gap-2 text-xs font-mono text-venice/75">
            <Globe className="w-3.5 h-3.5" />
            <span>CORS + Vercel + .XYZ custom domain ready</span>
          </div>
        </div>
      </div>
    </div>
  );
}
