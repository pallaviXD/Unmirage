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
  Eye,
  Layers,
  FileText,
  GitCompare,
  ArrowRight,
  Edit3,
  MessageSquarePlus,
  RotateCcw,
  BookOpen,
  Database,
  Activity,
} from "lucide-react";
import { EXAMPLE_BRIEFS } from "@/lib/examples-data";
import { XRayBlockCard } from "@/components/XRayBlockCard";
import {
  MAX_REQUEST_CHARS,
  type BlindTestResponse,
  type Block,
  type BlockDecision,
  type BriefResponse,
  type Point,
  type PointLabel,
  type Reading,
  type ReplyChange,
} from "@/lib/schema";

type Stage = 1 | 2 | 3 | 4;
type FilterTab = "all" | PointLabel;

const STORAGE_KEY = "unmirage_workbench_v1";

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

function AnalyzeWorkbench() {
  const searchParams = useSearchParams();
  const presetParam = searchParams.get("preset");

  const [stage, setStage] = useState<Stage>(1);
  const [text, setText] = useState(EXAMPLE_BRIEFS[0].requestText);
  const [allowFallback, setAllowFallback] = useState(true);
  const [modeUsed, setModeUsed] = useState<"ai" | "deterministic_fallback" | null>(
    null
  );
  const [backendHealth, setBackendHealth] = useState<{
    provider: string;
    model: string;
    inkloomConfigured: boolean;
    adaptionConfigured: boolean;
  } | null>(null);

  // Stage 1 state
  const [points, setPoints] = useState<Point[] | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [activeQuote, setActiveQuote] = useState<string | undefined>(undefined);
  const [editingPointId, setEditingPointId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  // Stage 2 state
  const [readings, setReadings] = useState<[Reading, Reading, Reading] | null>(
    null
  );
  const [xray, setXray] = useState(true);

  // Stage 3 state + InkLoom sponsor publish
  const [briefData, setBriefData] = useState<BriefResponse | null>(null);
  const [editableBriefText, setEditableBriefText] = useState("");
  const [copiedType, setCopiedType] = useState<
    "brief" | "questions" | "mdx" | null
  >(null);
  const [inkloomResult, setInkloomResult] = useState<{
    status: string;
    message: string;
    mdx: string;
    pageId?: string;
  } | null>(null);

  // Stage 4 state + Adaption Labs sponsor sync
  const [blindResult, setBlindResult] = useState<BlindTestResponse | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyChanges, setReplyChanges] = useState<ReplyChange[] | null>(null);
  const [adaptionResult, setAdaptionResult] = useState<{
    status: string;
    message: string;
    jsonl: string;
    datasetId?: string;
  } | null>(null);

  // Shared UI status
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        if (data?.llm) {
          setBackendHealth({
            provider: data.llm.provider,
            model: data.llm.model,
            inkloomConfigured: Boolean(data.sponsors?.inkloom?.configured),
            adaptionConfigured: Boolean(data.sponsors?.adaption?.configured),
          });
        }
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (presetParam) {
      const found = EXAMPLE_BRIEFS.find((b) => b.id === presetParam);
      if (found) {
        setText(found.requestText);
        setPoints(null);
        setReadings(null);
        setBriefData(null);
        setBlindResult(null);
        setInkloomResult(null);
        setAdaptionResult(null);
        setStage(1);
        return;
      }
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (typeof parsed.text === "string") setText(parsed.text);
      if (Array.isArray(parsed.points)) setPoints(parsed.points);
      if (Array.isArray(parsed.readings) && parsed.readings.length === 3) {
        setReadings(parsed.readings);
      }
      if (parsed.briefData) {
        setBriefData(parsed.briefData);
        setEditableBriefText(parsed.briefData.briefText ?? "");
      }
      if (parsed.blindResult) setBlindResult(parsed.blindResult);
      if (parsed.modeUsed) setModeUsed(parsed.modeUsed);
    } catch {
      // Ignore corrupt storage
    }
  }, [presetParam]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          text,
          points,
          readings,
          briefData,
          blindResult,
          modeUsed,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [text, points, readings, briefData, blindResult, modeUsed]);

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

  const allBlocks = useMemo(() => {
    if (!readings) return [];
    return readings.flatMap((r) => r.blocks);
  }, [readings]);

  // Stage 1: Extract
  async function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setActiveQuote(undefined);

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, allowFallback }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (typeof data.input === "string") setText(data.input);
        setError(data.error || `Request failed (${res.status})`);
        return;
      }
      setPoints(data.points ?? []);
      setModeUsed(data.mode ?? null);
      setReadings(null);
      setBriefData(null);
      setBlindResult(null);
      setReplyChanges(null);
      setInkloomResult(null);
      setAdaptionResult(null);
      setActiveTab("all");
    } catch {
      setError("Network error while calling /api/extract.");
    } finally {
      setLoading(false);
    }
  }

  function saveClientChoice(pointId: string) {
    if (!points || !editValue.trim()) return;
    setPoints(
      points.map((p) =>
        p.id === pointId
          ? {
              ...p,
              text: editValue.trim(),
              label: "confirmed",
              source: "client_choice",
              quote: undefined,
            }
          : p
      )
    );
    setEditingPointId(null);
    setEditValue("");
  }

  // Stage 2: Interpret (3 Readings)
  async function handleGenerateReadings() {
    if (!points) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points, allowFallback }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Interpret failed (${res.status})`);
        return;
      }
      setReadings(data.readings);
      if (data.mode) setModeUsed(data.mode);
      setStage(2);
    } catch {
      setError("Network error while calling /api/interpret.");
    } finally {
      setLoading(false);
    }
  }

  function updateBlockDecision(
    readingId: string,
    blockId: string,
    decision: BlockDecision
  ) {
    if (!readings) return;
    setReadings(
      readings.map((r) =>
        r.id === readingId
          ? {
              ...r,
              blocks: r.blocks.map((b) =>
                b.id === blockId ? { ...b, decision } : b
              ),
            }
          : r
      ) as [Reading, Reading, Reading]
    );
  }

  function clearAssumedSelections() {
    if (!readings) return;
    setReadings(
      readings.map((r) => ({
        ...r,
        blocks: r.blocks.map((b) =>
          b.origin === "assumed" ? { ...b, decision: "undecided" } : b
        ),
      })) as [Reading, Reading, Reading]
    );
  }

  // Stage 3: Smart Merge & Brief
  async function handleBuildBrief(overrideBlocks?: Block[]) {
    if (!points) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          points,
          blocks: overrideBlocks ?? allBlocks,
          allowFallback,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Brief failed (${res.status})`);
        return;
      }
      setBriefData(data);
      setEditableBriefText(data.briefText);
      setInkloomResult(null);
      setStage(3);
    } catch {
      setError("Network error while calling /api/brief.");
    } finally {
      setLoading(false);
    }
  }

  function restoreAllSaidBlocks() {
    if (!readings) return;
    const nextReadings = readings.map((r) => ({
      ...r,
      blocks: r.blocks.map((b) =>
        b.origin === "said" && b.decision === "remove"
          ? { ...b, decision: "keep" as const }
          : b
      ),
    })) as [Reading, Reading, Reading];
    setReadings(nextReadings);
    handleBuildBrief(nextReadings.flatMap((r) => r.blocks));
  }

  async function handlePublishInkloom() {
    if (!briefData) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/sponsors/inkloom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Unmirage Verified Project Brief",
          briefText: editableBriefText,
          briefFields: briefData.briefFields,
          checklist: briefData.checklist,
          questions: briefData.questions,
          status: briefData.status,
        }),
      });
      const data = await res.json();
      setInkloomResult(data);
    } catch {
      setError("Failed to call /api/sponsors/inkloom.");
    } finally {
      setLoading(false);
    }
  }

  // Stage 4: Blind Builder Test & Reply + Adaption Sync
  async function handleRunBlindTest() {
    if (!editableBriefText.trim()) return;
    setLoading(true);
    setError(null);

    const chosenBlockTypes = Array.from(
      new Set(
        allBlocks.filter((b) => b.decision === "keep").map((b) => b.type)
      )
    );

    try {
      const res = await fetch("/api/blind-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          briefText: editableBriefText,
          blockTypes: chosenBlockTypes,
          allowFallback,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Blind test failed (${res.status})`);
        return;
      }
      setBlindResult(data);
      setStage(4);
    } catch {
      setError("Network error while calling /api/blind-test.");
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyReply(e: React.FormEvent) {
    e.preventDefault();
    if (!points || !replyText.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points, reply: replyText, allowFallback }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Reply update failed (${res.status})`);
        return;
      }
      setPoints(data.points);
      setReplyChanges(data.changes ?? []);
    } catch {
      setError("Network error while calling /api/reply.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSyncAdaption() {
    if (!points) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/sponsors/adaption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestText: text,
          points,
          blindTest: blindResult,
        }),
      });
      const data = await res.json();
      setAdaptionResult(data);
    } catch {
      setError("Failed to call /api/sponsors/adaption.");
    } finally {
      setLoading(false);
    }
  }

  async function copyContent(kind: "brief" | "questions" | "mdx") {
    if (kind === "mdx" && inkloomResult) {
      await navigator.clipboard.writeText(inkloomResult.mdx);
      setCopiedType("mdx");
      setTimeout(() => setCopiedType(null), 2000);
      return;
    }
    if (!briefData) return;
    const payload =
      kind === "brief"
        ? editableBriefText
        : briefData.questions
            .map((q) => `${q.priority}. ${q.question} (${q.reason})`)
            .join("\n");
    await navigator.clipboard.writeText(payload);
    setCopiedType(kind);
    setTimeout(() => setCopiedType(null), 2000);
  }

  function resetAll() {
    localStorage.removeItem(STORAGE_KEY);
    setPoints(null);
    setReadings(null);
    setBriefData(null);
    setBlindResult(null);
    setReplyChanges(null);
    setInkloomResult(null);
    setAdaptionResult(null);
    setError(null);
    setStage(1);
  }

  const charCount = text.length;
  const overLimit = charCount > MAX_REQUEST_CHARS;

  return (
    <div className="pt-28 pb-24 px-6 max-w-7xl mx-auto space-y-8">
      {/* Header + Live Backend Diagnostics Pill */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-[0.22em] text-venice font-semibold">
              End-to-End Scope Workbench
            </span>
            {backendHealth && (
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-venice text-merino">
                <Activity className="w-3 h-3 text-rock" />
                Backend: {backendHealth.provider} ({backendHealth.model})
              </span>
            )}
            {modeUsed && (
              <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-rock-mist text-venice font-semibold border border-rock">
                {modeUsed === "ai"
                  ? "Last Run: Live AI + Gate"
                  : "Last Run: Plan B Deterministic"}
              </span>
            )}
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-venice tracking-tight">
            Unmirage Studio
          </h1>
          <p className="text-venice-deep/75 text-sm sm:text-base">
            Move from raw request &rarr; verified labels &rarr; 3 X-Ray readings
            &rarr; InkLoom-ready brief &rarr; Blind Builder &amp; Adaption evals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {EXAMPLE_BRIEFS.map((brief) => (
            <button
              key={brief.id}
              type="button"
              onClick={() => {
                setText(brief.requestText);
                setPoints(null);
                setReadings(null);
                setBriefData(null);
                setBlindResult(null);
                setInkloomResult(null);
                setAdaptionResult(null);
                setError(null);
                setStage(1);
              }}
              className="rounded-full bg-merino-light hover:bg-rock-mist border border-merino-border px-3.5 py-1.5 text-xs font-semibold text-venice transition-colors"
            >
              {brief.title}
            </button>
          ))}
          <button
            type="button"
            onClick={resetAll}
            title="Reset saved session"
            className="rounded-full p-2 text-venice/70 hover:bg-rock-mist/60 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4-Stage Pipeline Stepper */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(
          [
            {
              s: 1 as Stage,
              title: "01 | Paste & Review",
              icon: Sparkles,
              unlocked: true,
            },
            {
              s: 2 as Stage,
              title: "02 | 3 Readings + X-Ray",
              icon: Eye,
              unlocked: Boolean(readings),
            },
            {
              s: 3 as Stage,
              title: "03 | Merge & InkLoom",
              icon: FileText,
              unlocked: Boolean(briefData),
            },
            {
              s: 4 as Stage,
              title: "04 | Blind Test & Adaption",
              icon: GitCompare,
              unlocked: Boolean(blindResult || briefData),
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = stage === item.s;
          return (
            <button
              key={item.s}
              type="button"
              disabled={!item.unlocked}
              onClick={() => setStage(item.s)}
              className={`rounded-2xl px-4 py-3 text-left border transition-all flex items-center gap-3 ${
                active
                  ? "bg-venice text-merino border-venice-deep shadow-md"
                  : item.unlocked
                  ? "bg-merino-light hover:bg-rock-mist/60 text-venice border-merino-border"
                  : "bg-merino-light/40 text-venice/40 border-merino-border/50 cursor-not-allowed"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="font-mono text-xs font-semibold truncate">
                {item.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Global Error Banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-2xl bg-rock-mist border border-venice/30 p-4 text-sm text-venice-deep flex items-start gap-3"
          >
            <AlertCircle className="w-5 h-5 text-venice shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-venice">
                Notice (your input &amp; progress are preserved)
              </p>
              <p className="font-mono text-xs">{error}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STAGE 1: PASTE & REVIEW */}
      {stage === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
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
                placeholder="Paste an email, WhatsApp message, or brief..."
                className="w-full rounded-2xl bg-merino border border-merino-border focus:border-venice outline-none p-4 text-sm text-venice-deep leading-relaxed resize-y"
              />

              <label className="flex items-center gap-2 text-xs text-venice-deep/80 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allowFallback}
                  onChange={(e) => setAllowFallback(e.target.checked)}
                  className="accent-[#14537B] rounded"
                />
                <span>
                  Enable <strong>Plan B Deterministic Fallback</strong> if no AI
                  key / quota is configured
                </span>
              </label>

              <button
                type="submit"
                disabled={loading || text.trim().length === 0 || overLimit}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-venice hover:bg-venice-deep disabled:opacity-50 text-merino font-semibold px-6 py-3.5 text-sm shadow-md transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Extracting &amp; Running Gate...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Analyse Request</span>
                  </>
                )}
              </button>
            </form>

            {points && (
              <div className="rounded-3xl bg-merino-light border border-merino-border p-5 space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                  <Quote className="w-3.5 h-3.5" />
                  <span>Provenance Highlighter</span>
                </div>
                <p className="text-xs text-venice/70">
                  Hover or tap any point on the right to highlight its verbatim
                  quote:
                </p>
                <div className="rounded-2xl bg-merino border border-merino-border p-4 text-sm leading-relaxed text-venice-deep">
                  {highlightQuoteInText(text, activeQuote)}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-5">
            {!points ? (
              <div className="rounded-3xl border-2 border-dashed border-merino-border bg-merino-light/50 p-12 text-center space-y-3">
                <Sparkles className="w-8 h-8 mx-auto text-venice" />
                <h2 className="font-display text-2xl font-bold text-venice">
                  Step 1: Expose assumptions first
                </h2>
                <p className="text-sm text-venice-deep/75 max-w-md mx-auto">
                  Click <strong>Analyse Request</strong> to separate Confirmed,
                  Unclear, and Missing items.
                </p>
              </div>
            ) : (
              <>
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
                        className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-colors ${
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
                    disabled={loading || counts.confirmed === 0}
                    onClick={handleGenerateReadings}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-venice hover:bg-venice-deep disabled:opacity-45 text-merino text-xs font-semibold px-4 py-2"
                  >
                    <span>Show 3 Readings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-3">
                  {filteredPoints.map((point) => {
                    const isConfirmed = point.label === "confirmed";
                    const isUnclear = point.label === "unclear";
                    const isEditing = editingPointId === point.id;

                    return (
                      <div
                        key={point.id}
                        onMouseEnter={() => setActiveQuote(point.quote)}
                        onClick={() => setActiveQuote(point.quote)}
                        className={`rounded-2xl p-4 border transition-all ${
                          isConfirmed
                            ? "bg-venice text-merino border-venice-deep"
                            : isUnclear
                            ? "bg-rock-mist text-venice-deep border-rock"
                            : "bg-merino-light text-venice-deep border-dashed border-venice/35"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full ${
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
                                className={`font-mono text-[10px] px-2 py-0.5 rounded-full ${
                                  isConfirmed
                                    ? "bg-venice-deep/60 text-merino/80"
                                    : "bg-merino/80 text-venice/70"
                                }`}
                              >
                                {point.category}
                              </span>
                              {point.source === "client_choice" && (
                                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-rock text-venice-deep font-bold">
                                  client_choice
                                </span>
                              )}
                            </div>

                            <p className="font-semibold text-sm sm:text-base">
                              {point.text}
                            </p>

                            {point.quote && (
                              <p
                                className={`font-mono text-xs ${
                                  isConfirmed ? "text-rock" : "text-venice/80"
                                }`}
                              >
                                quote: &ldquo;{point.quote}&rdquo;
                              </p>
                            )}
                          </div>

                          {!isConfirmed && !isEditing && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingPointId(point.id);
                                setEditValue(point.text);
                              }}
                              className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-merino hover:bg-venice hover:text-merino text-venice border border-merino-border px-2.5 py-1.5 text-[11px] font-semibold transition-colors"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Set Choice</span>
                            </button>
                          )}
                        </div>

                        {isEditing && (
                          <div
                            className="mt-3 flex gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              placeholder="Enter confirmed decision (e.g. Budget $1,500)"
                              className="flex-1 rounded-xl bg-merino border border-venice/30 px-3 py-1.5 text-xs text-venice-deep outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => saveClientChoice(point.id)}
                              className="rounded-xl bg-venice text-merino text-xs font-semibold px-3 py-1.5"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPointId(null)}
                              className="rounded-xl bg-merino text-venice text-xs px-3 py-1.5 border border-merino-border"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* STAGE 2: 3 READINGS + X-RAY */}
      {stage === 2 && readings && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-merino-light border border-merino-border p-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-venice">
                Three Concrete Readings
              </h2>
              <p className="text-xs text-venice-deep/75">
                Toggle <strong>X-Ray</strong> to see what was{" "}
                <strong>SAID</strong> (solid), <strong>CHOSEN</strong> (filled),
                or <strong>ASSUMED</strong> (dashed). Only kept blocks enter your
                brief.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setXray((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-mono font-bold border transition-colors ${
                  xray
                    ? "bg-venice text-merino border-venice-deep"
                    : "bg-merino text-venice border-merino-border"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>X-Ray: {xray ? "ON" : "OFF"}</span>
              </button>

              <button
                type="button"
                onClick={clearAssumedSelections}
                className="rounded-full bg-merino border border-merino-border hover:bg-rock-mist px-4 py-2 text-xs font-semibold text-venice"
              >
                None of the Assumed
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleBuildBrief()}
                className="inline-flex items-center gap-2 rounded-full bg-venice hover:bg-venice-deep text-merino font-semibold text-xs px-5 py-2.5 shadow"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Smart Merge &amp; Build Brief</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {readings.map((reading) => (
              <div
                key={reading.id}
                className="rounded-3xl bg-merino-light border border-merino-border p-5 space-y-4"
              >
                <div className="border-b border-merino-border pb-3">
                  <h3 className="font-display text-xl font-bold text-venice">
                    {reading.name}
                  </h3>
                  <p className="text-xs text-venice-deep/75 mt-0.5">
                    {reading.subtitle}
                  </p>
                </div>

                <div className="space-y-3">
                  {reading.blocks.map((block) => (
                    <XRayBlockCard
                      key={block.id}
                      block={block}
                      xray={xray}
                      onDecision={(dec) =>
                        updateBlockDecision(reading.id, block.id, dec)
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STAGE 3: SMART MERGE, BRIEF & INKLOOM PUBLISH */}
      {stage === 3 && briefData && (
        <div className="space-y-6">
          {briefData.conflicts.length > 0 && (
            <div className="space-y-2">
              {briefData.conflicts.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
                    c.severity === "error"
                      ? "bg-red-950 text-merino border-red-800"
                      : "bg-rock-mist text-venice-deep border-rock"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-xs font-mono">{c.message}</p>
                  </div>
                  {c.id.startsWith("conflict-said-removed-") && (
                    <button
                      type="button"
                      onClick={restoreAllSaidBlocks}
                      className="rounded-xl bg-merino text-venice text-xs font-bold px-3 py-1.5"
                    >
                      Restore Said Facts
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="rounded-3xl bg-merino-light border border-merino-border p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-xs uppercase tracking-widest text-venice/70">
                      Status: {briefData.status}
                    </span>
                    <h2 className="font-display text-2xl font-bold text-venice">
                      Source-Traced Brief
                    </h2>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copyContent("brief")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-rock-mist hover:bg-rock/50 text-venice text-xs font-semibold px-4 py-2"
                    >
                      {copiedType === "brief" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedType === "brief" ? "Copied" : "Copy Brief"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={handlePublishInkloom}
                      className="inline-flex items-center gap-1.5 rounded-full bg-merino border border-venice/30 hover:bg-rock-mist text-venice text-xs font-semibold px-4 py-2"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Publish to InkLoom Docs</span>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleRunBlindTest}
                      className="inline-flex items-center gap-1.5 rounded-full bg-venice hover:bg-venice-deep text-merino text-xs font-semibold px-4 py-2"
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>Run Blind Builder Test</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={9}
                  value={editableBriefText}
                  onChange={(e) => setEditableBriefText(e.target.value)}
                  className="w-full rounded-2xl bg-merino border border-merino-border p-4 font-mono text-xs text-venice-deep leading-relaxed outline-none focus:border-venice"
                />

                {/* InkLoom Sponsor Output Drawer */}
                {inkloomResult && (
                  <div className="rounded-2xl bg-merino border border-venice/25 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-venice">
                        InkLoom Sponsor Integration ({inkloomResult.status})
                      </span>
                      <button
                        type="button"
                        onClick={() => copyContent("mdx")}
                        className="font-mono text-xs text-venice underline"
                      >
                        {copiedType === "mdx" ? "Copied MDX!" : "Copy MDX"}
                      </button>
                    </div>
                    <p className="text-xs text-venice-deep/80">
                      {inkloomResult.message}
                    </p>
                    <pre className="rounded-xl bg-venice-deep text-merino p-3 text-[11px] font-mono overflow-x-auto max-h-48">
                      {inkloomResult.mdx}
                    </pre>
                  </div>
                )}

                <div className="space-y-2 pt-2">
                  <h3 className="font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                    Deliverables Checklist
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {briefData.checklist.map((item, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl px-3 py-2 text-xs flex items-center justify-between border ${
                          item.confirmed
                            ? "bg-venice text-merino border-venice-deep"
                            : "bg-merino text-venice-deep border-dashed border-venice/35"
                        }`}
                      >
                        <span className="font-semibold truncate">
                          {item.confirmed ? "☑ " : "◌ "}
                          {item.label}
                        </span>
                        <span className="font-mono text-[10px] opacity-80 ml-2 shrink-0">
                          {item.confirmed ? "confirmed" : "open"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-venice text-merino p-6 space-y-4 shadow-lg">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs uppercase tracking-widest text-rock">
                    Highest Priority First
                  </span>
                  <h2 className="font-display text-2xl font-bold">
                    Client Questions
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => copyContent("questions")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-merino text-venice text-xs font-bold px-3.5 py-2"
                >
                  {copiedType === "questions" ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedType === "questions" ? "Copied" : "Copy Questions"}
                  </span>
                </button>
              </div>

              {briefData.questions.length === 0 ? (
                <p className="text-sm text-merino/80">
                  All scope questions resolved!
                </p>
              ) : (
                <ol className="space-y-3">
                  {briefData.questions.map((q, idx) => (
                    <li
                      key={q.id}
                      className="rounded-2xl bg-merino/10 border border-merino/15 p-3.5 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-rock">
                        <span>#{idx + 1}</span>
                        <span>{q.reason}</span>
                      </div>
                      <p className="text-sm font-medium">{q.question}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STAGE 4: BLIND BUILDER TEST, CLIENT REPLY & ADAPTION LABS SYNC */}
      {stage === 4 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 rounded-3xl bg-merino-light border border-merino-border p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                    Blind Builder Comparison
                  </span>
                  <h2 className="font-display text-2xl font-bold text-venice">
                    Rebuilt From Brief Alone
                  </h2>
                </div>
                {blindResult && (
                  <span className="font-mono text-lg font-bold px-3.5 py-1 rounded-full bg-venice text-merino">
                    {blindResult.matchScore}% match
                  </span>
                )}
              </div>

              {!blindResult ? (
                <button
                  type="button"
                  onClick={handleRunBlindTest}
                  className="rounded-full bg-venice text-merino font-semibold text-sm px-6 py-3"
                >
                  Run Blind Builder Test
                </button>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-venice-deep/85 bg-merino rounded-2xl p-4 border border-merino-border">
                    {blindResult.summary}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-venice text-merino p-4 space-y-2">
                      <p className="font-mono text-xs uppercase text-rock">
                        Rebuilt Block Types ({blindResult.rebuiltBlocks.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {blindResult.rebuiltBlocks.map((b) => (
                          <span
                            key={b}
                            className="font-mono text-[11px] bg-merino/15 px-2.5 py-1 rounded-lg"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-rock-mist border border-rock p-4 space-y-2">
                      <p className="font-mono text-xs uppercase text-venice font-semibold">
                        Differences (Missing / Guessed)
                      </p>
                      {blindResult.missing.length === 0 &&
                      blindResult.guessed.length === 0 ? (
                        <p className="text-xs text-venice">
                          Zero missing or guessed blocks.
                        </p>
                      ) : (
                        <div className="space-y-1.5 text-xs font-mono">
                          {blindResult.missing.map((m) => (
                            <div key={m} className="text-red-800">
                              - missing: {m}
                            </div>
                          ))}
                          {blindResult.guessed.map((g) => (
                            <div key={g} className="text-venice">
                              + guessed: {g} (builder guessed)
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Adaption Labs Sponsor Sync */}
              <div className="pt-2 border-t border-merino-border space-y-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSyncAdaption}
                  className="inline-flex items-center gap-2 rounded-full bg-merino border border-venice/30 hover:bg-rock-mist text-venice font-semibold text-xs px-4 py-2.5"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Export Eval Dataset to Adaption Labs</span>
                </button>

                {adaptionResult && (
                  <div className="rounded-2xl bg-merino border border-venice/25 p-3.5 space-y-2">
                    <p className="font-mono text-xs font-bold text-venice">
                      Adaption Labs ({adaptionResult.status})
                    </p>
                    <p className="text-xs text-venice-deep/80">
                      {adaptionResult.message}
                    </p>
                    <pre className="rounded-xl bg-venice-deep text-merino p-3 text-[11px] font-mono overflow-x-auto max-h-40">
                      {adaptionResult.jsonl}
                    </pre>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-3xl bg-merino-light border border-merino-border p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs uppercase tracking-widest text-venice font-semibold">
                    Client Reply Update
                  </span>
                  <h2 className="font-display text-2xl font-bold text-venice">
                    Paste Client Answer
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setReplyText(
                      "Launch by Dec 20. Budget is $1,500. Pages: Home, Menu, Contact. Our team will send all photos and prices by Friday."
                    )
                  }
                  className="text-xs font-mono text-venice underline underline-offset-4"
                >
                  Fill Sample Reply
                </button>
              </div>

              <form onSubmit={handleApplyReply} className="space-y-3">
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Paste the client's reply to your questions..."
                  className="w-full rounded-2xl bg-merino border border-merino-border p-3.5 text-sm text-venice-deep outline-none focus:border-venice"
                />
                <button
                  type="submit"
                  disabled={loading || !replyText.trim()}
                  className="inline-flex items-center gap-2 rounded-full bg-venice hover:bg-venice-deep disabled:opacity-50 text-merino font-semibold text-xs px-5 py-2.5"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>Apply Reply &amp; Re-Verify</span>
                </button>
              </form>

              {replyChanges && (
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-xs uppercase text-venice font-semibold">
                      Updated Lines ({replyChanges.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => handleBuildBrief()}
                      className="text-xs font-semibold text-venice underline"
                    >
                      Refresh Brief &rarr;
                    </button>
                  </div>

                  {replyChanges.length === 0 ? (
                    <p className="text-xs text-venice-deep/75">
                      No unclear/missing items matched in that reply.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {replyChanges.map((ch, idx) => (
                        <li
                          key={idx}
                          className="rounded-xl bg-merino border border-merino-border p-3 text-xs space-y-1"
                        >
                          <div className="font-mono text-venice font-bold">
                            {ch.previousLabel.toUpperCase()} &rarr;{" "}
                            {ch.newLabel.toUpperCase()}
                          </div>
                          <div className="font-semibold text-venice-deep">
                            {ch.newValue}
                          </div>
                          {ch.quote && (
                            <div className="font-mono text-[11px] text-venice/70">
                              quote: &ldquo;{ch.quote}&rdquo;
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <Suspense
      fallback={
        <div className="pt-32 pb-24 px-6 max-w-7xl mx-auto text-center font-mono text-sm text-venice">
          Loading Unmirage Studio...
        </div>
      }
    >
      <AnalyzeWorkbench />
    </Suspense>
  );
}
