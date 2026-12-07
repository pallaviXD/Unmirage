import { NextResponse } from "next/server";
import { applyReplyDeterministic } from "@/lib/deterministic";
import { buildCorsHeaders, handleOptions } from "@/lib/extract";
import { applyGate } from "@/lib/gate";
import { extractPointsWithGemini, GeminiExtractionError } from "@/lib/gemini";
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
    const extracted = await extractPointsWithGemini(reply);
    const gated = applyGate(
      extracted.map((p) => ({
        text: p.text,
        category: p.category,
        quote: p.quote ?? null,
      })),
      reply
    );

    const updated: Point[] = points.map((p) => ({ ...p }));
    const changes: ReplyChange[] = [];

    for (const incoming of gated) {
      const idx = updated.findIndex(
        (p) => p.label !== "confirmed" && p.category === incoming.category
      );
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
