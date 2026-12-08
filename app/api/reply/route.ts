import { NextResponse } from "next/server";
import { applyReplyDeterministic } from "@/lib/deterministic";
import {
  buildCorsHeaders,
  extractGatedPoints,
  handleOptions,
} from "@/lib/extract";
import { GeminiExtractionError } from "@/lib/gemini";
import { enforceRateLimit, hasConfiguredLlmProvider } from "@/lib/llm";
import {
  MAX_REQUEST_CHARS,
  ReplyRequestSchema,
  type Point,
  type ReplyChange,
} from "@/lib/schema";

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptions(request);
}

function findBestTargetIndex(updated: Point[], incoming: Point): number {
  const iText = `${incoming.text} ${incoming.quote ?? ""}`.toLowerCase();

  // Pass 1: exact semantic/checklist target match
  const exactIdx = updated.findIndex((existing) => {
    if (existing.label === "confirmed") return false;
    const eText = existing.text.toLowerCase();

    if (eText.includes("deadline") || /quickly|asap|quick|january|dec|date/i.test(eText)) {
      return (
        incoming.category === "date" ||
        /\b(?:by|dec|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|friday|monday|week|date|launch)\b/i.test(
          iText
        )
      );
    }
    if (eText.includes("budget")) {
      return /budget|[$€£₹]|usd|inr|eur/i.test(iText);
    }
    if (eText.includes("pages")) {
      return /page|home|about|menu|contact|shop|services/i.test(iText);
    }
    if (eText.includes("content")) {
      return (
        incoming.category === "responsibility" ||
        /content|photo|logo|copy|supply|send|provide|bio/i.test(iText)
      );
    }
    if (/modern|clean|simple|nice|good|user-friendly/i.test(eText)) {
      return /style|reference|like|look|design|minimal|warm|clean|modern|http/i.test(
        iText
      );
    }
    if (eText.includes("definition of done")) {
      return /done|finish|launch|accept|work|test/i.test(iText);
    }
    return false;
  });

  if (exactIdx >= 0) return exactIdx;

  // Pass 2: category fallback
  return updated.findIndex(
    (existing) =>
      existing.label !== "confirmed" && existing.category === incoming.category
  );
}

export async function POST(request: Request): Promise<Response> {
  const corsHeaders = buildCorsHeaders(request.headers.get("origin"));
  const rl = enforceRateLimit(request, corsHeaders);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: rl.headers }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400, headers: corsHeaders }
    );
  }

  const parsed = ReplyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Request must include points[] and a reply string." },
      { status: 400, headers: corsHeaders }
    );
  }

  const { points, reply, allowFallback } = parsed.data;
  if (reply.trim().length === 0) {
    return NextResponse.json(
      { error: "Client reply cannot be empty." },
      { status: 400, headers: corsHeaders }
    );
  }
  if (reply.length > MAX_REQUEST_CHARS) {
    return NextResponse.json(
      { error: `Reply exceeds the ${MAX_REQUEST_CHARS} character limit.` },
      { status: 413, headers: corsHeaders }
    );
  }

  if (!hasConfiguredLlmProvider()) {
    const result = applyReplyDeterministic(points, reply);
    return NextResponse.json(
      { ...result, mode: "deterministic_fallback" },
      { status: 200, headers: corsHeaders }
    );
  }

  try {
    const gated = await extractGatedPoints(reply);
    const updated: Point[] = points.map((p) => ({ ...p }));
    const changes: ReplyChange[] = [];

    for (const incoming of gated) {
      const idx = findBestTargetIndex(updated, incoming);
      if (idx >= 0) {
        const prev = updated[idx];
        updated[idx] = {
          ...prev,
          text: incoming.text,
          label: incoming.label,
          quote: incoming.quote,
        };
        changes.push({
          pointId: prev.id,
          field: prev.text,
          previousLabel: prev.label,
          newLabel: incoming.label,
          newValue: incoming.text,
          quote: incoming.quote,
        });
      } else if (incoming.label === "confirmed") {
        const added: Point = {
          ...incoming,
          id: `reply-${updated.length + 1}`,
        };
        updated.push(added);
        changes.push({
          pointId: added.id,
          field: added.text,
          previousLabel: "missing",
          newLabel: added.label,
          newValue: added.text,
          quote: added.quote,
        });
      }
    }

    return NextResponse.json(
      { points: updated, changes, mode: "ai" },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    if (allowFallback) {
      const result = applyReplyDeterministic(points, reply);
      return NextResponse.json(
        { ...result, mode: "deterministic_fallback" },
        { status: 200, headers: corsHeaders }
      );
    }
    const message =
      err instanceof GeminiExtractionError
        ? err.message
        : "Failed to process client reply.";
    return NextResponse.json(
      { error: message, input: reply },
      { status: 502, headers: corsHeaders }
    );
  }
}
