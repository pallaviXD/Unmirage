# Unmirage Backend

Next.js App Router API backend for **Unmirage** — extracts atomic project requirements from a pasted client request and classifies each point as `confirmed`, `unclear`, or `missing` through a deterministic provenance gate.

## Architecture

- `app/api/extract/route.ts` — `POST /api/extract` and `OPTIONS` CORS handler
- `lib/extract.ts` — Request validation, per-IP rate limiting, in-memory cache lookup, and response assembly
- `lib/gemini.ts` — Gemini free-tier REST client with structured JSON output and up to 2 retries (backoff + validation feedback)
- `lib/gate.ts` — Deterministic provenance gate (no AI) verifying verbatim quotes, negations/hedges, vague words, and keyword overlap
- `lib/rules/checklist.ts` — Fixed scope checklist (`pages`, `features`, `content owner`, `deadline`, `budget`, `definition of done`)
- `lib/schema.ts` — Zod schemas and TypeScript types
- `lib/cache.ts` — In-memory cache keyed by SHA-256 of the normalised input
- `lib/rate-limit.ts` — In-memory per-IP sliding-window rate limiter

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes | — | Server-only Google Gemini API key (free tier supported). Never exposed to clients. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model ID used for structured extraction. |
| `ALLOWED_ORIGIN` | No | — | Allowed CORS origin(s) for `Access-Control-Allow-Origin` (single origin, comma-separated list, or `*`). |

## Commands

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
```
