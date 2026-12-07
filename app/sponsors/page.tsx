"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  BookOpen,
  Database,
  Globe,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Cpu,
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
    inkloom: {
      configured: boolean;
      baseUrl: string;
      hasApiKey: boolean;
      hasProjectId: boolean;
    };
    adaption: {
      configured: boolean;
      baseUrl: string;
      hasApiKey: boolean;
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
          CodeAstra India 2026 | Sponsor Integrations
        </span>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-venice tracking-tight">
          Sponsors &amp; Live Diagnostics
        </h1>
        <p className="text-venice-deep/80 text-base sm:text-lg">
          Unmirage integrates directly with the hackathon sponsor stack:
          InkLoom Docs REST API for verified brief publishing, Adaption Labs for
          provenance evaluation datasets, and multi-provider LLM + deterministic
          Plan B execution.
        </p>
      </motion.div>

      {/* Live /api/health Diagnostics Banner */}
      <div className="rounded-3xl bg-venice text-merino p-6 sm:p-8 shadow-lg space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Activity className="w-6 h-6 text-rock" />
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-rock">
                GET /api/health
              </p>
              <h2 className="font-display text-2xl font-bold">
                Live Backend &amp; Provider Telemetry
              </h2>
            </div>
          </div>
          <Link
            href="/analyze"
            className="inline-flex items-center gap-2 rounded-full bg-merino text-venice font-semibold text-xs px-4 py-2.5"
          >
            <span>Open Workbench</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading || !health ? (
          <p className="font-mono text-xs text-merino/75">
            Probing /api/health...
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-merino/10 border border-merino/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-xs text-rock">
                <Cpu className="w-4 h-4" />
                <span>AI / Extraction Engine</span>
              </div>
              <p className="font-semibold text-base">{health.llm.provider}</p>
              <p className="font-mono text-xs text-merino/75">
                model: {health.llm.model}
              </p>
            </div>

            <div className="rounded-2xl bg-merino/10 border border-merino/15 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-xs text-rock">
                <BookOpen className="w-4 h-4" />
                <span>InkLoom Docs API</span>
              </div>
              <p className="font-semibold text-base flex items-center gap-2">
                {health.sponsors.inkloom.configured ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-rock" />
                    <span>Live Key Connected</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-rock" />
                    <span>MDX Preview Mode</span>
                  </>
                )}
              </p>
              <p className="font-mono text-xs text-merino/75 truncate">
                {health.sponsors.inkloom.baseUrl}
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
                    <span>Live Key Connected</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-rock" />
                    <span>JSONL Export Mode</span>
                  </>
                )}
              </p>
              <p className="font-mono text-xs text-merino/75 truncate">
                {health.sponsors.adaption.baseUrl}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Sponsor Architecture Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-merino-light border border-merino-border p-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-venice text-merino font-semibold">
              Title Sponsor
            </span>
            <BookOpen className="w-5 h-5 text-venice" />
          </div>
          <h3 className="font-display text-2xl font-bold text-venice">
            InkLoom Docs Publishing
          </h3>
          <p className="text-sm text-venice-deep/80 leading-relaxed">
            In Stage 3 of the Workbench, verified Unmirage briefs are formatted
            into structured MDX (provenance table, deliverables checklist, and
            ranked client questions) and published via{" "}
            <code className="font-mono text-xs bg-rock-mist px-1.5 py-0.5 rounded">
              POST /api/sponsors/inkloom
            </code>{" "}
            to InkLoom&apos;s REST API (`POST /projects/:id/pages`, `PUT
            /content`, `POST /publish`).
          </p>
          <div className="rounded-2xl bg-merino border border-merino-border p-3.5 font-mono text-xs text-venice">
            Env vars: INKLOOM_API_KEY, INKLOOM_PROJECT_ID
          </div>
        </div>

        <div className="rounded-3xl bg-merino-light border border-merino-border p-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-rock-mist text-venice font-semibold">
              AI Technology Partner
            </span>
            <Database className="w-5 h-5 text-venice" />
          </div>
          <h3 className="font-display text-2xl font-bold text-venice">
            Adaption Labs Eval Datasets
          </h3>
          <p className="text-sm text-venice-deep/80 leading-relaxed">
            In Stage 4 of the Workbench, verified `(request, confirmed, unclear,
            missing, blind_match_score)` traces are exported into JSONL training
            and evaluation datasets via{" "}
            <code className="font-mono text-xs bg-rock-mist px-1.5 py-0.5 rounded">
              POST /api/sponsors/adaption
            </code>{" "}
            to `POST /api/v1/datasets` so lightweight models can be adapted on
            provenance-checked scope data.
          </p>
          <div className="rounded-2xl bg-merino border border-merino-border p-3.5 font-mono text-xs text-venice">
            Env var: ADAPTION_API_KEY
          </div>
        </div>

        <div className="rounded-3xl bg-merino-light border border-merino-border p-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-rock-mist text-venice font-semibold">
              Free AI &amp; Plan B Resilience
            </span>
            <Cpu className="w-5 h-5 text-venice" />
          </div>
          <h3 className="font-display text-2xl font-bold text-venice">
            Multi-Provider LLM + Deterministic Engine
          </h3>
          <p className="text-sm text-venice-deep/80 leading-relaxed">
            Supports Google Gemini free tier, Groq / OpenRouter /
            OpenAI-compatible keys, or local Ollama (`OLLAMA_BASE_URL`). When
            no key is available or quota runs out, Unmirage seamlessly drops to
            its deterministic rule engine (`lib/deterministic.ts`) through the
            exact same provenance gate.
          </p>
        </div>

        <div className="rounded-3xl bg-merino-light border border-merino-border p-7 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-rock-mist text-venice font-semibold">
              Event &amp; Domain Partners
            </span>
            <Globe className="w-5 h-5 text-venice" />
          </div>
          <h3 className="font-display text-2xl font-bold text-venice">
            Lufolio, We Code Coders &amp; .XYZ
          </h3>
          <p className="text-sm text-venice-deep/80 leading-relaxed">
            Configured for zero-database Vercel deployment with `ALLOWED_ORIGIN`
            CORS support and custom `.xyz` domain binding. Team: Slaygency
            (Pallavi M).
          </p>
        </div>
      </div>
    </div>
  );
}
