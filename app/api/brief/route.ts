import { NextResponse } from "next/server";
import { buildCorsHeaders, handleOptions } from "@/lib/extract";
import { enforceRateLimit } from "@/lib/llm";
import { buildBrief } from "@/lib/merge";
import { BriefRequestSchema } from "@/lib/schema";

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

  const parsed = BriefRequestSchema.safeParse(body);
  if (!parsed.success || parsed.data.points.length === 0) {
    return NextResponse.json(
      { error: "Invalid state: points[] must be non-empty." },
      { status: 422, headers: corsHeaders }
    );
  }

  const brief = buildBrief(parsed.data.points, parsed.data.blocks);
  return NextResponse.json(brief, { status: 200, headers: corsHeaders });
}
