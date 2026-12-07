# Unmirage | CodeAstra India 2026 (Team: Slaygency)

A request-to-brief system where **no assumption can pass as a fact**.  
AI extracts atomic claims or concrete readings; plain TypeScript enforces quote provenance, detects hedges and vague words, surfaces smart-merge conflicts, publishes to InkLoom Docs, exports Adaption Labs evaluation datasets, and runs a Blind Builder handoff check.

## Live Flow (4 Stages)

1. **Paste & Review (`POST /api/extract`)**: Splits a client request into `Confirmed`, `Unclear`, and `Missing` points via the deterministic Provenance Gate (`lib/gate.ts`) and fixed 6-item checklist (`lib/rules/checklist.ts`).
2. **3 Readings + X-Ray (`POST /api/interpret`)**: Generates 3 distinct architectural readings from 10 reusable UI blocks with wireframe previews, tagged `SAID` (solid), `CHOSEN` (filled), or `ASSUMED` (dashed), with `Keep / Remove / Undecided` controls.
3. **Smart Merge, Brief & InkLoom (`POST /api/brief`, `POST /api/sponsors/inkloom`)**: Detects conflicting block choices or removed `"said"` facts (`lib/merge.ts`), builds a brief from `said + chosen` items only, ranks client questions, and publishes verified MDX briefs to InkLoom Docs.
4. **Blind Builder Test, Reply & Adaption Labs (`POST /api/blind-test`, `POST /api/reply`, `POST /api/sponsors/adaption`)**: Rebuilds block types from the brief alone (`lib/compare.ts`), applies client replies through the gate, and exports JSONL evaluation datasets to Adaption Labs.
5. **Diagnostics (`GET /api/health`)**: Reports active LLM/fallback engine, in-memory SHA-256 cache stats, and sponsor configuration status.

## Plan B: Zero-Key Deterministic Mode

If no `GEMINI_API_KEY`, `LLM_API_KEY`, or `OLLAMA_BASE_URL` is configured (or free-tier quota is exhausted), `lib/deterministic.ts` handles general project requests (websites, SaaS dashboards, e-commerce stores, portals, mobile apps) and passes every extracted quote through the exact same `lib/gate.ts` rules.

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Optional* | none | Server-only Google Gemini API key. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model ID. |
| `LLM_API_KEY` | Optional* | none | Server-only OpenAI-compatible key (Groq, OpenRouter, etc.). |
| `LLM_BASE_URL` | No | `https://api.groq.com/openai/v1` | Base URL for OpenAI-compatible provider. |
| `LLM_MODEL` | No | `llama-3.3-70b-versatile` | Model name for OpenAI-compatible provider. |
| `OLLAMA_BASE_URL` | Optional* | none | Local Ollama server URL (e.g. `http://localhost:11434`). |
| `OLLAMA_MODEL` | No | `llama3.2` | Local Ollama model name. |
| `INKLOOM_API_KEY` | Optional | none | InkLoom Docs REST API Bearer token. |
| `INKLOOM_PROJECT_ID` | Optional | none | Target InkLoom documentation project ID. |
| `ADAPTION_API_KEY` | Optional | none | Adaption Labs REST API Bearer token. |
| `ALLOWED_ORIGIN` | No | none | Allowed CORS origin(s) for API routes. |

\*When no AI provider is configured, `allowFallback: true` runs the transparent deterministic Plan B engine; strict API mode returns `502` and preserves user input.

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
