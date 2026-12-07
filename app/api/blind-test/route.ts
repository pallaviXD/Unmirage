import { NextResponse } from "next/server";
import { z } from "zod";
import { compareBlindBuild } from "@/lib/compare";
import { blindBuildDeterministic } from "@/lib/deterministic";
import { buildCorsHeaders, handleOptions } from "@/lib/extract";
import { GeminiExtractionError } from "@/lib/gemini";
import {
  callStructuredLlm,
  enforceRateLimit,
  hasConfiguredLlmProvider,
} from "@/lib/llm";
import {
  BLOCK_TYPES,
  BlindTestRequestSchema,
  BlockTypeSchema,
  type BlockType,
} from "@/lib/schema";

const AiBlindBuildSchema = z.object({
  blockTypes: z.array(BlockTypeSchema),
});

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

  const parsed = BlindTestRequestSchema.safeParse(body);
  if (!parsed.success || parsed.data.briefText.trim().length === 0) {
    return NextResponse.json(
      { error: "briefText and blockTypes[] are required." },
      { status: 422, headers: corsHeaders }
    );
  }

  const { briefText, blockTypes, allowFallback } = parsed.data;

  if (!hasConfiguredLlmProvider()) {
    const rebuilt = blindBuildDeterministic(briefText);
    return NextResponse.json(
      compareBlindBuild(blockTypes, rebuilt, "deterministic_fallback"),
      { status: 200, headers: corsHeaders }
    );
  }

  try {
    const result = await callStructuredLlm<{ blockTypes: BlockType[] }>({
      systemInstruction: `You are the Blind Builder agent. You ONLY see the brief text below (no original client request, no previews). Infer which of these UI block types are clearly specified in the CONFIRMED section of the brief: ${BLOCK_TYPES.join(
        ", "
      )}. Ignore lines marked "To be confirmed". Return JSON { "blockTypes": [...] }.`,
      userPrompt: briefText,
      geminiSchema: {
        type: "OBJECT",
        properties: {
          blockTypes: {
            type: "ARRAY",
            items: { type: "STRING", enum: [...BLOCK_TYPES] },
          },
        },
        required: ["blockTypes"],
      },
      zodSchema: AiBlindBuildSchema,
    });

    return NextResponse.json(
      compareBlindBuild(blockTypes, result.blockTypes, "ai"),
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    if (allowFallback) {
      const rebuilt = blindBuildDeterministic(briefText);
      return NextResponse.json(
        compareBlindBuild(blockTypes, rebuilt, "deterministic_fallback"),
        { status: 200, headers: corsHeaders }
      );
    }
    const message =
      err instanceof GeminiExtractionError
        ? err.message
        : "Blind builder test failed.";
    return NextResponse.json(
      { error: message },
      { status: 502, headers: corsHeaders }
    );
  }
}
