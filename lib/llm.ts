import { z } from "zod";
import { GeminiExtractionError } from "./gemini";
import { checkRateLimit, getClientIp } from "./rate-limit";

const MAX_RETRIES = 2;
const DEFAULT_BASE_BACKOFF_MS = 400;

export type ActiveProvider = "openai_compatible" | "gemini" | "ollama" | "deterministic_fallback";

export function getProviderInfo(): {
  provider: ActiveProvider;
  model: string;
  configured: boolean;
} {
  if (process.env.LLM_API_KEY?.trim()) {
    return {
      provider: "openai_compatible",
      model: process.env.LLM_MODEL?.trim() || "openai/gpt-oss-20b",
      configured: true,
    };
  }
  if (process.env.GEMINI_API_KEY?.trim()) {
    return {
      provider: "gemini",
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
      configured: true,
    };
  }
  if (process.env.OLLAMA_BASE_URL?.trim()) {
    return {
      provider: "ollama",
      model: process.env.OLLAMA_MODEL?.trim() || "llama3.2",
      configured: true,
    };
  }
  return {
    provider: "deterministic_fallback",
    model: "unmirage-rule-engine-v2",
    configured: false,
  };
}

export function hasConfiguredLlmProvider(): boolean {
  return getProviderInfo().configured;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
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
 * 1. OpenAI-compatible endpoints (LLM_API_KEY + LLM_BASE_URL + LLM_MODEL, e.g. Groq, OpenRouter)
 * 2. Google Gemini API free tier (GEMINI_API_KEY + GEMINI_MODEL)
 * 3. Local Ollama OpenAI-compatible endpoint (OLLAMA_BASE_URL + OLLAMA_MODEL)
 * Retries at most 2 times on 429, bad JSON, or custom validation error feedback.
 */
export async function callStructuredLlm<T>(
  options: StructuredLlmCallOptions<T>
): Promise<T> {
  const openAiKey = process.env.LLM_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const ollamaUrl = process.env.OLLAMA_BASE_URL?.trim();

  if (!openAiKey && !geminiKey && !ollamaUrl) {
    throw new GeminiExtractionError(
      "No AI provider key configured (set GEMINI_API_KEY, LLM_API_KEY, or OLLAMA_BASE_URL).",
      502
    );
  }

  const fetchFn = options.fetchFn ?? fetch;
  const sleepFn = options.sleepFn ?? defaultSleep;
  const baseBackoffMs = options.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS;

  let feedback: string | undefined;
  let lastError = "AI call failed.";
  let disableResponseFormat = false;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0 && baseBackoffMs > 0) {
      await sleepFn(baseBackoffMs * 2 ** (attempt - 1));
    }

    const promptWithFeedback = feedback
      ? `${options.userPrompt}\n\nYour previous output failed validation:\n${feedback}\nFix it and return ONLY valid JSON matching the schema.`
      : options.userPrompt;

    let response: Response;
    const isOpenAiStyle = Boolean(openAiKey || ollamaUrl);

    try {
      if (openAiKey) {
        const baseUrl = (
          process.env.LLM_BASE_URL?.trim() || "https://api.groq.com/openai/v1"
        ).replace(/\/+$/, "");
        const model = process.env.LLM_MODEL?.trim() || "openai/gpt-oss-20b";

        const requestBody: Record<string, unknown> = {
          model,
          temperature: 0,
          messages: [
            { role: "system", content: options.systemInstruction },
            { role: "user", content: promptWithFeedback },
          ],
        };
        if (!disableResponseFormat) {
          requestBody.response_format = { type: "json_object" };
        }

        response = await fetchFn(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify(requestBody),
        });
      } else if (geminiKey) {
        const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent`;

        response = await fetchFn(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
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
      } else {
        const baseUrl = ollamaUrl!.replace(/\/+$/, "");
        const model = process.env.OLLAMA_MODEL?.trim() || "llama3.2";

        response = await fetchFn(`${baseUrl}/v1/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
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
      if (response.status === 400 && /json_validate_failed/i.test(body)) {
        disableResponseFormat = true;
        lastError = "Provider rejected strict json_object; retrying with plain JSON prompt.";
        feedback = "Return ONLY raw valid JSON with no markdown or extra text.";
        continue;
      }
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
      if (isOpenAiStyle && !geminiKey) {
        const choices = payload.choices as Array<{
          message?: { content?: string };
        }>;
        rawText = choices?.[0]?.message?.content ?? "";
      } else if (openAiKey) {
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
      parsedJson = JSON.parse(extractJsonString(rawText));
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

export function enforceRateLimit(
  request: Request,
  corsHeaders: Record<string, string>
) {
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
