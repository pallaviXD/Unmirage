import { NextResponse } from "next/server";
import { z } from "zod";
import { interpretDeterministic } from "@/lib/deterministic";
import { buildCorsHeaders, handleOptions } from "@/lib/extract";
import { GeminiExtractionError } from "@/lib/gemini";
import {
  callStructuredLlm,
  enforceRateLimit,
  hasConfiguredLlmProvider,
} from "@/lib/llm";
import {
  BLOCK_TYPES,
  InterpretRequestSchema,
  ReadingSchema,
  type Reading,
} from "@/lib/schema";

const AiInterpretSchema = z.object({
  readings: z.tuple([ReadingSchema, ReadingSchema, ReadingSchema]),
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

  const parsed = InterpretRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Request must include a valid points[] array." },
      { status: 422, headers: corsHeaders }
    );
  }

  const { points, allowFallback } = parsed.data;
  const confirmed = points.filter((p) => p.label === "confirmed");
  if (confirmed.length === 0) {
    return NextResponse.json(
      { error: "At least one confirmed point is required to generate readings." },
      { status: 422, headers: corsHeaders }
    );
  }

  if (!hasConfiguredLlmProvider()) {
    const readings = interpretDeterministic(points);
    return NextResponse.json(
      { readings, mode: "deterministic_fallback" },
      { status: 200, headers: corsHeaders }
    );
  }

  try {
    const aiResult = await callStructuredLlm<{
      readings: [Reading, Reading, Reading];
    }>({
      systemInstruction: `You are the Interpreter stage of Unmirage. Given confirmed points, return EXACTLY 3 distinct website readings made from these block types ONLY: ${BLOCK_TYPES.join(
        ", "
      )}. Every confirmed point must appear in every reading with origin "said" and decision "keep". Speculative blocks must have origin "assumed" and decision "undecided". Ensure the 3 readings differ in block combinations.`,
      userPrompt: JSON.stringify({ confirmedPoints: confirmed }),
      geminiSchema: {
        type: "OBJECT",
        properties: {
          readings: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                id: { type: "STRING" },
                name: { type: "STRING" },
                subtitle: { type: "STRING" },
                blocks: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      id: { type: "STRING" },
                      type: { type: "STRING", enum: [...BLOCK_TYPES] },
                      title: { type: "STRING" },
                      content: { type: "STRING" },
                      origin: { type: "STRING", enum: ["said", "chosen", "assumed"] },
                      decision: {
                        type: "STRING",
                        enum: ["keep", "remove", "undecided"],
                      },
                      linkedQuote: { type: "STRING" },
                    },
                    required: ["id", "type", "title", "content", "origin", "decision"],
                  },
                },
              },
              required: ["id", "name", "subtitle", "blocks"],
            },
          },
        },
        required: ["readings"],
      },
      zodSchema: AiInterpretSchema,
      validateResult: (res) => {
        const sigs = res.readings.map((r) =>
          r.blocks
            .map((b) => b.type)
            .sort()
            .join(",")
        );
        if (new Set(sigs).size < 2) {
          throw new Error("Readings must differ from each other.");
        }
        for (const r of res.readings) {
          if (!r.blocks.some((b) => b.origin === "said")) {
            throw new Error("Each reading must preserve at least one said block.");
          }
        }
      },
    });

    return NextResponse.json(
      { readings: aiResult.readings, mode: "ai" },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    if (allowFallback) {
      const readings = interpretDeterministic(points);
      return NextResponse.json(
        { readings, mode: "deterministic_fallback" },
        { status: 200, headers: corsHeaders }
      );
    }
    const message =
      err instanceof GeminiExtractionError
        ? err.message
        : "Failed to generate readings.";
    return NextResponse.json(
      { error: message },
      { status: 502, headers: corsHeaders }
    );
  }
}
