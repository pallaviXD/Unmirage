import { z } from "zod";
import { GeminiExtractionError } from "./gemini";
import { checkRateLimit, getClientIp } from "./rate-limit";

const MAX_RETRIES = 2;
const DEFAULT_BASE_BACKOFF_MS = 400;

export function hasConfiguredLlmProvider(): boolean {
  return Boolean(
    process.env.LLM_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim()
  );
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface StructuredLlmCallOptions<T> {
  systemInstruction: string;
  userPrompt: string;
  geminiSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  validateResult?: (parsed: T) => void;
  fetchFn?: typeof fetch;
  sleepFn?: (ms: number) => Promise<void>;
  baseBackoffMs?: number;
}

/**
 * Shared structured JSON LLM runner supporting:
 * 1. OpenAI-compatible endpoints (LLM_API_KEY + LLM_BASE_URL + LLM_MODEL — e.g. Inkloom AI, Groq, OpenRouter)
 * 2. Google Gemini API free tier (GEMINI_API_KEY + GEMINI_MODEL)
 * Retries at most 2 times on 429, bad JSON, or custom validation error feedback.
 */
export async function callStructuredLlm<T>(
  options: StructuredLlmCallOptions<T>
): Promise<T> {
  const openAiKey = process.env.LLM_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openAiKey && !geminiKey) {
    throw new GeminiExtractionError(
      "No AI provider key configured (set GEMINI_API_KEY or LLM_API_KEY).",
      502
    );
  }

  const fetchFn = options.fetchFn ?? fetch;
  const sleepFn = options.sleepFn ?? defaultSleep;
  const baseBackoffMs = options.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS;

  let feedback: string | undefined;
  let lastError = "AI call failed.";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0 && baseBackoffMs > 0) {
      await sleepFn(baseBackoffMs * 2 ** (attempt - 1));
    }

    const promptWithFeedback = feedback
      ? `${options.userPrompt}\n\nYour previous output failed validation:\n${feedback}\nFix it and return ONLY valid JSON matching the schema.`
      : options.userPrompt;

    let response: Response;
    try {
      if (openAiKey) {
        const baseUrl = (
          process.env.LLM_BASE_URL?.trim() || "https://api.groq.com/openai/v1"
        ).replace(/\/+$/, "");
        const model = process.env.LLM_MODEL?.trim() || "llama-3.3-70b-versatile";

        response = await fetchFn(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: options.systemInstruction },
              { role: "user", content: promptWithFeedback },
            ],
          }),
        });
      } else {
        const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent`;

        response = await fetchFn(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey!,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: options.systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: promptWithFeedback }] }],
            generationConfig: {
              temperature: 0,
              responseMimeType: "application/json",
              responseSchema: options.geminiSchema,
            },
          }),
        });
      }
    } catch (err) {
      throw new GeminiExtractionError(
        err instanceof Error ? err.message : "Network error calling AI.",
        502
      );
    }

    if (response.status === 429) {
      lastError = "Upstream AI rate limit (429) exceeded.";
      feedback = undefined;
      continue;
    }

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new GeminiExtractionError(
        `AI provider returned status ${response.status}${
          body ? `: ${body.slice(0, 180)}` : ""
        }`,
        502
      );
    }

    let rawText: string;
    try {
      const payload = (await response.json()) as Record<string, unknown>;
      if (openAiKey) {
        const choices = payload.choices as Array<{
          message?: { content?: string };
        }>;
        rawText = choices?.[0]?.message?.content ?? "";
      } else {
        const candidates = payload.candidates as Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
        rawText = candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      }
      if (!rawText.trim()) {
        throw new Error("Empty text content from AI.");
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Invalid AI payload.";
      feedback = lastError;
      continue;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch (err) {
      lastError = `Malformed JSON: ${
        err instanceof Error ? err.message : "parse error"
      }`;
      feedback = lastError;
      continue;
    }

    const zodResult = options.zodSchema.safeParse(parsedJson);
    if (!zodResult.success) {
      lastError = `Schema error: ${zodResult.error.issues
        .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
        .join("; ")}`;
      feedback = lastError;
      continue;
    }

    try {
      options.validateResult?.(zodResult.data);
      return zodResult.data;
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Validation check failed.";
      feedback = lastError;
      continue;
    }
  }

  throw new GeminiExtractionError(lastError, 502);
}

export function enforceRateLimit(request: Request, corsHeaders: Record<string, string>) {
  const ip = getClientIp(request.headers);
  const rl = checkRateLimit(ip);
  if (!rl.allowed) {
    return {
      ok: false as const,
      headers: {
        ...corsHeaders,
        "Retry-After": String(rl.retryAfterSeconds),
      },
    };
  }
  return { ok: true as const };
}
