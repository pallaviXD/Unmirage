import type { GeminiPoint, Point, PointLabel } from "./schema";

export class QuoteNotFoundError extends Error {
  readonly code = "quote_not_found" as const;
  readonly quote: string;

  constructor(quote: string) {
    super(`quote_not_found: "${quote}"`);
    this.name = "QuoteNotFoundError";
    this.quote = quote;
  }
}

const HEDGE_OR_NEGATION_RE =
  /\b(?:no|not|maybe|if\s+possible|later|might|perhaps|don't|won't|can't|couldn't|shouldn't|wouldn't|isn't|aren't|doesn't|didn't)\b/i;

const VAGUE_WORD_RE =
  /\b(?:modern|simple|clean|quick|quickly|asap|nice|good|professional|user[-\s]+friendly)\b/i;

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "for",
  "with",
  "without",
  "of",
  "to",
  "in",
  "on",
  "at",
  "by",
  "from",
  "as",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "am",
  "my",
  "our",
  "your",
  "their",
  "his",
  "her",
  "its",
  "this",
  "that",
  "these",
  "those",
  "it",
  "i",
  "we",
  "you",
  "they",
]);

function baseNormalise(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/\u00A0/g, " ")
    .toLowerCase()
    .trim();
}

/**
 * Normalise text for quote matching and cache keying:
 * lowercase, straight quotes, collapsed whitespace.
 */
export function normalise(text: string): string {
  return baseNormalise(text).replace(/\s+/g, " ");
}

/**
 * Normalise text while preserving newlines as 1-char sentence delimiters.
 * Character indices match `normalise(text)` 1-to-1.
 */
function normalisePreservingNewlines(text: string): string {
  return baseNormalise(text).replace(/\s+/g, (ws) =>
    ws.includes("\n") || ws.includes("\r") ? "\n" : " "
  );
}

function isSentenceBoundary(text: string, idx: number): boolean {
  const ch = text[idx];
  if (ch === "\n" || ch === "!" || ch === "?" || ch === ";") {
    return true;
  }
  if (ch === ".") {
    const next = text[idx + 1];
    return next === undefined || next === " " || next === "\n";
  }
  return false;
}

/**
 * Extract the sentence around a character index in `normalise(request)`.
 */
export function sentenceAround(
  request: string,
  indexInNormalised: number,
  quoteLength = 0
): string {
  const normLines = normalisePreservingNewlines(request);
  if (normLines.length === 0) return "";

  const clampedStart = Math.max(0, Math.min(indexInNormalised, normLines.length - 1));
  const clampedEnd = Math.max(
    clampedStart,
    Math.min(indexInNormalised + quoteLength, normLines.length)
  );

  let start = clampedStart;
  while (start > 0 && !isSentenceBoundary(normLines, start - 1)) {
    start--;
  }

  let end = clampedEnd;
  while (end < normLines.length && !isSentenceBoundary(normLines, end)) {
    end++;
  }

  return normLines.slice(start, end).replace(/\s+/g, " ").trim();
}

function stemToken(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

function extractKeyWords(text: string): Set<string> {
  const cleaned = normalise(text).replace(/[^a-z0-9\s]/g, " ");
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const keywords = new Set<string>();

  for (const token of tokens) {
    if (!STOPWORDS.has(token) && token.length >= 2) {
      keywords.add(stemToken(token));
    }
  }

  return keywords;
}

function sharesKeyWord(pointText: string, quoteText: string): boolean {
  const pointWords = extractKeyWords(pointText);
  const quoteWords = extractKeyWords(quoteText);
  if (pointWords.size === 0 || quoteWords.size === 0) {
    return false;
  }
  for (const word of pointWords) {
    if (quoteWords.has(word)) {
      return true;
    }
  }
  return false;
}

/**
 * Provenance gate: deterministically assigns confirmed, unclear, or missing.
 * Throws QuoteNotFoundError ("quote_not_found") if a provided quote is absent from request.
 */
export function gate(
  point: Pick<GeminiPoint, "text"> & {
    quote?: string | null;
    source?: "request" | "client_choice";
  },
  request: string
): PointLabel {
  if (point.source === "client_choice") {
    return point.text.trim().length > 0 ? "confirmed" : "missing";
  }

  const rawQuote = point.quote;
  const normQuote = rawQuote ? normalise(rawQuote) : "";

  if (!normQuote) {
    return "missing";
  }

  const normRequest = normalise(request);
  const index = normRequest.indexOf(normQuote);
  if (index < 0) {
    throw new QuoteNotFoundError(rawQuote!);
  }

  const sentence = sentenceAround(request, index, normQuote.length);
  if (HEDGE_OR_NEGATION_RE.test(sentence)) {
    return "unclear";
  }

  if (VAGUE_WORD_RE.test(normQuote)) {
    return "unclear";
  }

  if (!sharesKeyWord(point.text, normQuote)) {
    return "unclear";
  }

  return "confirmed";
}

/**
 * Validate and label all extracted Gemini points through the provenance gate.
 * Never trusts any label from the AI.
 */
export function applyGate(
  geminiPoints: GeminiPoint[],
  request: string
): Point[] {
  const normRequest = normalise(request);
  return geminiPoints.map((gp, idx) => {
    const label = gate({ text: gp.text, quote: gp.quote, source: "request" }, request);
    const trimmedQuote = gp.quote?.trim();
    const point: Point = {
      id: `pt-${idx + 1}`,
      text: gp.text.trim(),
      category: gp.category,
      label,
      source: "request",
    };

    if (trimmedQuote && label !== "missing") {
      point.quote = trimmedQuote;
      const normQuote = normalise(trimmedQuote);
      const start = normRequest.indexOf(normQuote);
      if (start >= 0) {
        point.span = [start, start + normQuote.length];
      }
    }

    return point;
  });
}
