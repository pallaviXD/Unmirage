import { NextResponse } from "next/server";
import { getCachedPoints, setCachedPoints } from "@/lib/cache";
import {
  extractPointsWithGemini,
  GeminiExtractionError,
  type ExtractOptions,
} from "@/lib/gemini";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { applyChecklist } from "@/lib/rules/checklist";
import { ExtractRequestSchema, MAX_REQUEST_CHARS } from "@/lib/schema";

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

  const { text } = parsed.data;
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

  const cached = getCachedPoints(text);
  if (cached) {
    return NextResponse.json(
      { points: cached },
      { status: 200, headers: corsHeaders }
    );
  }

  try {
    const gatedPoints = await extractPointsWithGemini(text, extractOptions);
    const points = applyChecklist(gatedPoints);
    setCachedPoints(text, points);

    return NextResponse.json(
      { points },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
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
