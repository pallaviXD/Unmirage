import { NextResponse } from "next/server";
import { z } from "zod";
import { buildCorsHeaders, handleOptions } from "@/lib/extract";
import { enforceRateLimit } from "@/lib/llm";
import {
  BriefFieldSchema,
  ChecklistEntrySchema,
  ClientQuestionSchema,
} from "@/lib/schema";
import { publishBriefToInkloom } from "@/lib/sponsors/inkloom";

const InkloomRequestSchema = z.object({
  title: z.string().min(1).default("Unmirage Verified Brief"),
  briefText: z.string().min(1),
  briefFields: z.array(BriefFieldSchema),
  checklist: z.array(ChecklistEntrySchema),
  questions: z.array(ClientQuestionSchema),
  status: z.enum(["READY", "NOT_READY"]).default("NOT_READY"),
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

  const parsed = InkloomRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid brief payload for InkLoom publish." },
      { status: 422, headers: corsHeaders }
    );
  }

  const result = await publishBriefToInkloom(parsed.data);
  const statusCode = result.status === "error" ? 502 : 200;
  return NextResponse.json(result, { status: statusCode, headers: corsHeaders });
}
