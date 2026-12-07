import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/cache";
import { handleExtract, handleOptions } from "@/lib/extract";
import { resetRateLimits } from "@/lib/rate-limit";

function makeGeminiSuccessResponse(points: unknown[]) {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify({ points }) }],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

function makeRequest(
  body: unknown,
  headers: Record<string, string> = {}
): Request {
  return new Request("http://localhost:3000/api/extract", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.10",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/extract", () => {
  beforeEach(() => {
    clearCache();
    resetRateLimits();
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_MODEL = "gemini-2.5-flash";
    process.env.ALLOWED_ORIGIN = "http://localhost:3000";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 for empty text", async () => {
    const res = await handleExtract(makeRequest({ text: "   " }));
    expect(res.status).toBe(400);
  });

  it("returns 413 when text exceeds 4000 characters", async () => {
    const res = await handleExtract(makeRequest({ text: "a".repeat(4001) }));
    expect(res.status).toBe(413);
  });

  it("6. returns 502 and keeps the input when Gemini fails", async () => {
    const input = "I need a website for my bakery.";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("upstream error", { status: 500 })
    );

    const res = await handleExtract(makeRequest({ text: input }), {
      fetchFn: fetchMock,
      baseBackoffMs: 0,
    });

    expect(res.status).toBe(502);
    const data = await res.json();
    expect(data.input).toBe(input);
    expect(data.points).toBeUndefined();
  });

  it("retries up to 2 times on 429 or bad JSON or quote_not_found, sending validation error back", async () => {
    const input = "I need a website for my bakery.";
    const fetchMock = vi
      .fn()
      // Attempt 1: 429
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      // Attempt 2: quote_not_found
      .mockResolvedValueOnce(
        makeGeminiSuccessResponse([
          {
            text: "Website for bakery",
            category: "deliverable",
            quote: "hallucinated quote",
          },
        ])
      )
      // Attempt 3: valid quote
      .mockResolvedValueOnce(
        makeGeminiSuccessResponse([
          {
            text: "Website for the bakery",
            category: "deliverable",
            quote: "website for my bakery",
          },
        ])
      );

    const sleepMock = vi.fn().mockResolvedValue(undefined);
    const res = await handleExtract(makeRequest({ text: input }), {
      fetchFn: fetchMock,
      sleepFn: sleepMock,
      baseBackoffMs: 10,
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sleepMock).toHaveBeenCalledTimes(2);

    // Check that attempt 3 sent the quote_not_found validation error back to Gemini
    const thirdCallBody = JSON.parse(fetchMock.mock.calls[2][1].body as string);
    const promptSent = thirdCallBody.contents[0].parts[0].text as string;
    expect(promptSent).toContain("quote_not_found");

    const data = await res.json();
    expect(data.points[0].label).toBe("confirmed");
  });

  it("fails with 502 and keeps input after 2 retries on persistent bad JSON", async () => {
    const input = "I need a website for my bakery.";
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "{not valid json" }] } }],
          }),
          { status: 200 }
        )
      )
    );

    const res = await handleExtract(makeRequest({ text: input }), {
      fetchFn: fetchMock,
      baseBackoffMs: 0,
    });

    expect(fetchMock).toHaveBeenCalledTimes(3); // 1 initial + 2 retries
    expect(res.status).toBe(502);
    const data = await res.json();
    expect(data.input).toBe(input);
  });

  it("caches results in memory by sha256 of normalised input", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      makeGeminiSuccessResponse([
        {
          text: "Website for the bakery",
          category: "deliverable",
          quote: "website for my bakery",
        },
      ])
    );

    const res1 = await handleExtract(
      makeRequest({ text: "I need a Website for my bakery." }),
      { fetchFn: fetchMock, baseBackoffMs: 0 }
    );
    expect(res1.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Same text after normalisation (case + extra spaces)
    const res2 = await handleExtract(
      makeRequest({ text: "  i need a   website for my bakery. " }),
      { fetchFn: fetchMock, baseBackoffMs: 0 }
    );
    expect(res2.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("enforces per-IP rate limiting with 429", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        makeGeminiSuccessResponse([
          {
            text: "Website for the bakery",
            category: "deliverable",
            quote: "website for my bakery",
          },
        ])
      )
    );

    for (let i = 0; i < 15; i++) {
      const res = await handleExtract(
        makeRequest({ text: `Website for my bakery #${i}` }),
        { fetchFn: fetchMock, baseBackoffMs: 0 }
      );
      expect(res.status).toBe(200);
    }

    const blocked = await handleExtract(
      makeRequest({ text: "Website for my bakery #16" }),
      { fetchFn: fetchMock, baseBackoffMs: 0 }
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });

  it("includes CORS headers from ALLOWED_ORIGIN on POST and OPTIONS", async () => {
    const optsRes = await handleOptions(
      new Request("http://localhost:3000/api/extract", {
        method: "OPTIONS",
        headers: { origin: "http://localhost:3000" },
      })
    );
    expect(optsRes.status).toBe(204);
    expect(optsRes.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://localhost:3000"
    );

    const postRes = await handleExtract(makeRequest({ text: "" }));
    expect(postRes.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://localhost:3000"
    );
  });
});
