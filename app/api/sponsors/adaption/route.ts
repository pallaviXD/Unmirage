import { NextResponse } from "next/server";
import { z } from "zod";
import { buildCorsHeaders, handleOptions } from "@/lib/extract";
import { enforceRateLimit } from "@/lib/llm";
import { BlindTestResponseSchema, PointSchema } from "@/lib/schema";
import { syncDatasetToAdaption } from "@/lib/sponsors/adaption";

const AdaptionRequestSchema = z.object({
  datasetName: z.string().optional(),
  requestText: z.string().min(1),
  points: z.array(PointSchema).min(1),
  blindTest: BlindTestResponseSchema.nullable().optional(),
});

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptions(request);
}

export async function POST(request: Request): Promise<Response> {
  const corsHeaders = buildCorsHeaders(request.headers.get("origin"));
  const rl = enforceRateLimit(request, corsHeaders);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests." },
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

  const parsed = AdaptionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid dataset payload for Adaption Labs sync." },
      { status: 422, headers: corsHeaders }
    );
  }

  const result = await syncDatasetToAdaption(parsed.data);
  const statusCode = result.status === "error" ? 502 : 200;
  return NextResponse.json(result, { status: statusCode, headers: corsHeaders });
}
