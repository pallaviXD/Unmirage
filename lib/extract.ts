import { NextResponse } from "next/server";
import { getCachedPoints, setCachedPoints } from "@/lib/cache";
import { extractDeterministic } from "@/lib/deterministic";
import { applyGate, QuoteNotFoundError } from "@/lib/gate";
import {
  extractPointsWithGemini,
  GeminiExtractionError,
  type ExtractOptions,
} from "@/lib/gemini";
import { callStructuredLlm } from "@/lib/llm";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { applyChecklist } from "@/lib/rules/checklist";
import {
  ExtractRequestSchema,
  GeminiResponseSchema,
  MAX_REQUEST_CHARS,
} from "@/lib/schema";

export function buildCorsHeaders(
  requestOrigin?: string | null
): Record<string, string> {
  const allowed = process.env.ALLOWED_ORIGIN?.trim();
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };

  if (!allowed) {
    return headers;
  }

  if (allowed === "*") {
    headers["Access-Control-Allow-Origin"] = "*";
    return headers;
  }

  const origins = allowed
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 1) {
    headers["Access-Control-Allow-Origin"] = origins[0];
  } else if (requestOrigin && origins.includes(requestOrigin)) {
    headers["Access-Control-Allow-Origin"] = requestOrigin;
  }

  return headers;
}

export async function handleOptions(request: Request): Promise<Response> {
  const corsHeaders = buildCorsHeaders(request.headers.get("origin"));
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function handleExtract(
  request: Request,
  extractOptions?: ExtractOptions
): Promise<Response> {
  const corsHeaders = buildCorsHeaders(request.headers.get("origin"));
  const ip = getClientIp(request.headers);
  const rateLimit = checkRateLimit(ip);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: {
          ...corsHeaders,
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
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

  const parsed = ExtractRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Request body must include a string 'text' field." },
      { status: 400, headers: corsHeaders }
    );
  }

  const { text, allowFallback } = parsed.data;
  if (text.trim().length === 0) {
    return NextResponse.json(
      { error: "Request text cannot be empty." },
      { status: 400, headers: corsHeaders }
    );
  }

  if (text.length > MAX_REQUEST_CHARS) {
    return NextResponse.json(
      {
        error: `Request text exceeds the ${MAX_REQUEST_CHARS} character limit.`,
      },
      { status: 413, headers: corsHeaders }
    );
  }

  // Only serve from cache when running standard AI mode (or deterministic when no key)
  const cached = getCachedPoints(text);
  if (cached && !allowFallback) {
    return NextResponse.json(
      { points: cached, mode: "ai" },
      { status: 200, headers: corsHeaders }
    );
  }

  const hasAnyKey = Boolean(
    extractOptions?.apiKey ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.LLM_API_KEY?.trim()
  );

  // Explicit Plan B fallback mode (used when no API key is configured or user chooses Plan B)
  if (allowFallback && !hasAnyKey) {
    const points = extractDeterministic(text);
    return NextResponse.json(
      { points, mode: "deterministic_fallback" },
      { status: 200, headers: corsHeaders }
    );
  }

  try {
    const useOpenAiCompatible =
      !extractOptions?.apiKey &&
      !process.env.GEMINI_API_KEY?.trim() &&
      Boolean(process.env.LLM_API_KEY?.trim());

    const gatedPoints = useOpenAiCompatible
      ? await callStructuredLlm({
          systemInstruction:
            'Extract atomic requirements from the request. Return ONLY JSON: { "points": [{ "text": string, "category": "deliverable"|"feature"|"constraint"|"date"|"responsibility", "quote": string | null }] }. Never include a label field. Use exact verbatim substring quotes from the request.',
          userPrompt: text,
          geminiSchema: {},
          zodSchema: GeminiResponseSchema,
          validateResult: (res) => {
            applyGate(res.points, text);
          },
        }).then((res) => applyGate(res.points, text))
      : await extractPointsWithGemini(text, extractOptions);

    const points = applyChecklist(gatedPoints);
    setCachedPoints(text, points);

    return NextResponse.json(
      { points, mode: "ai" },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    if (err instanceof QuoteNotFoundError && allowFallback) {
      const points = extractDeterministic(text);
      return NextResponse.json(
        { points, mode: "deterministic_fallback" },
        { status: 200, headers: corsHeaders }
      );
    }
    if (allowFallback) {
      const points = extractDeterministic(text);
      return NextResponse.json(
        { points, mode: "deterministic_fallback" },
        { status: 200, headers: corsHeaders }
      );
    }

    const message =
      err instanceof GeminiExtractionError
        ? err.message
        : "Failed to extract points from Gemini.";
    return NextResponse.json(
      { error: message, input: text },
      { status: 502, headers: corsHeaders }
    );
  }
}
