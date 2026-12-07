# Unmirage — CodeAstra India 2026 (Team: Slaygency)

A request-to-brief system where **no assumption can pass as a fact**.  
AI extracts atomic claims or concrete readings; plain TypeScript enforces quote provenance, detects hedges and vague words, surfaces smart-merge conflicts, and runs a Blind Builder handoff check.

## Live Flow (4 Stages)

1. **Paste & Review (`/api/extract`)** — Splits a client request into `Confirmed`, `Unclear`, and `Missing` points via the deterministic Provenance Gate (`lib/gate.ts`) + fixed 6-item checklist (`lib/rules/checklist.ts`).
2. **3 Readings + X-Ray (`/api/interpret`)** — Generates 3 distinct architectural readings from 10 reusable UI blocks, clearly tagged `SAID` (solid), `CHOSEN` (filled), or `ASSUMED` (dashed) with `Keep / Remove / Undecided` controls.
3. **Smart Merge & Brief (`/api/brief`)** — Detects conflicting block choices or removed `"said"` facts (`lib/merge.ts`), builds a brief from `said + chosen` items only, and generates prioritised client questions.
4. **Blind Builder Test & Reply (`/api/blind-test`, `/api/reply`)** — Rebuilds block types from the brief alone (`lib/compare.ts`) to expose handoff gaps, and updates changed lines when a client reply is pasted.

## Plan B: Zero-Key Deterministic Mode

If no `GEMINI_API_KEY` or `LLM_API_KEY` is configured (or free-tier quota is exhausted), the UI supports **Plan B (`deterministic_fallback`)** via `lib/deterministic.ts`—clearly labelled in the UI—passing all extracted quotes through the exact same `lib/gate.ts` rules.

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Optional* | — | Server-only Google Gemini API key. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model ID. |
| `LLM_API_KEY` | Optional* | — | Server-only OpenAI-compatible key (e.g. Inkloom AI, Groq, OpenRouter). |
| `LLM_BASE_URL` | No | `https://api.groq.com/openai/v1` | Base URL for OpenAI-compatible provider. |
| `LLM_MODEL` | No | `llama-3.3-70b-versatile` | Model name for OpenAI-compatible provider. |
| `ALLOWED_ORIGIN` | No | — | Allowed CORS origin(s) for API routes. |

\*When neither API key is set, `allowFallback: true` runs the transparent deterministic Plan B engine; strict API mode returns `502` and preserves user input.

## Commands

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
```

## AI-Use Disclosure & Known Limitations

- Built solo by **Pallavi M (Slaygency)** for **CodeAstra India 2026**.
- Built with Next.js App Router, TypeScript, Tailwind CSS, Three.js, Framer Motion, Zod, and Vitest, with AI coding assistance (Antigravity / Kiro / Manus).
- No database or accounts; workbench state persists in browser `localStorage` and server cache/rate-limits are in-memory.
