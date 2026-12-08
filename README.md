<div align="center">

# Unmirage

### A request-to-brief system where no assumption can pass as a fact.

[![Next.js 15](https://img.shields.io/badge/Next.js-15.5-14537B?style=for-the-badge&logo=nextdotjs&logoColor=F5EEDD)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-14537B?style=for-the-badge&logo=typescript&logoColor=F5EEDD)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/3D_WebGL-Three.js-84B3CE?style=for-the-badge&logo=threedotjs&logoColor=0B324C)](https://threejs.org/)
[![Vitest](https://img.shields.io/badge/Tests-25_Passing-14537B?style=for-the-badge&logo=vitest&logoColor=F5EEDD)](./tests)
[![CodeAstra India 2026](https://img.shields.io/badge/CodeAstra_India_2026-Slaygency-84B3CE?style=for-the-badge)](https://wecodecoders.in/events/codeastra-india)

[Live Architecture](#system-architecture) &bull; [4-Stage Flow](#4-stage-workflow) &bull; [Provenance Gate](#provenance-gate-rules) &bull; [API Contract](#api-route-contract) &bull; [Quick Start](#quick-start)

</div>

---

## Why Unmirage?

Clients paste short, ambiguous requests like:

> *"I need a modern website for my bakery, with online ordering, quickly."*

Generic AI tools turn that ambiguity into fluent, confident specs that hide unspoken assumptions. **Unmirage** splits extraction from verification: AI proposes atomic claims and architectural readings, while **deterministic TypeScript code** decides what is actually `CONFIRMED`, `UNCLEAR`, or `MISSING`.

| Capability | Plain AI Generator | Unmirage |
| --- | --- | --- |
| **Confirmation authority** | Trusts LLM labels | **AI can never set `confirmed`**; only `lib/gate.ts` can after quote verification |
| **Missing scope detection** | Best-effort prose | **Fixed 6-point checklist** (`pages`, `features`, `content owner`, `deadline`, `budget`, `definition of done`) |
| **Ambiguity exploration** | Single guessed answer | **3 distinct readings** built from 10 UI blocks with **X-Ray** (`SAID` vs `CHOSEN` vs `ASSUMED`) |
| **Prompt injection immunity** | Often obeys pasted instructions | Input treated as untrusted data; gate enforces verbatim quote + hedge checks |
| **Handoff verification** | Assumes brief is clear | **Blind Builder Test** rebuilds from the brief alone and diffs `missing` vs `guessed` |
| **Failure resilience** | Crashes or hallucinates | **2 retries with validation feedback** + deterministic Plan B rule engine |

---

## System Architecture

```mermaid
flowchart LR
    U["Client Request (Text)"] --> S1["01 / POST /api/extract"]
    S1 --> LLM["LLM (Groq / Gemini / Ollama) or Plan B"]
    LLM --> GATE["PROVENANCE GATE (Plain Code, No AI)"]
    GATE -->|quote_not_found| LLM
    GATE --> CHK["6-Point Checklist Audit"]
    CHK --> S2["02 / POST /api/interpret"]
    S2 --> R["3 Readings (10 UI Blocks + X-Ray)"]
    R -->|Keep / Remove / Undecided| S3["03 / POST /api/brief"]
    S3 --> MRG["Smart Merge + Conflict Flags + Ranked Questions"]
    MRG -->|Brief Text Only| S4["04 / POST /api/blind-test & /api/reply"]
    S4 --> EXP["Markdown Export + Adaption Labs Eval JSONL"]
```

---

## State Machines

```mermaid
stateDiagram-v2
    [*] --> Extracted
    Extracted --> CONFIRMED: Exact quote found AND no hedges/vague words AND keyword overlap
    Extracted --> UNCLEAR: Sentence has negation/hedge OR quote has vague word OR zero keyword overlap
    Extracted --> MISSING: Quote is null/empty OR missing from 6-point checklist
    UNCLEAR --> CONFIRMED: Client choice recorded OR client reply verified by gate
    MISSING --> CONFIRMED: Client choice recorded OR client reply verified by gate
```

---

## 4-Stage Workflow

| Stage | Screen | What Happens |
| --- | --- | --- |
| **01. Extract & Verify** | `/analyze` | Paste up to 4,000 chars. Inspect `Confirmed`, `Unclear`, and `Missing` items with live **Source Quote Highlighting** and manual **Resolve** (`client_choice`). |
| **02. 3 Scope Readings** | `/analyze` | View 3 concrete interpretations (`Lean Launch`, `Full Shop + Checkout`, `Brand + Gallery`) with miniature block wireframes and **X-Ray** (`SAID` solid, `CHOSEN` filled, `ASSUMED` dashed). |
| **03. Merge & Export Brief** | `/analyze` | Smart Merge flags removed `"said"` facts or `one page + shop page` conflicts, outputs a brief built strictly from `said + chosen` items, ranks client questions, and exports `.md`. |
| **04. Blind Handoff & Reply** | `/analyze` | Runs the Blind Builder on the brief alone to catch `missing` or `guessed` blocks, applies client replies line-by-line through the gate, and syncs/exports Adaption Labs `.jsonl` evaluation datasets. |

Additional interactive pages:
* **`/`**: Interactive 3D Mirage Prism (Three.js WebGL + Scroll Choreography + Scope Clarity Lens)
* **`/gate`**: Live interactive playground testing `lib/gate.ts` rule by rule
* **`/examples`**: Curated case studies (`Bakery`, `B2B SaaS`, `Adversarial Prompt Injection`)
* **`/sponsors`**: Live `GET /api/health` diagnostics and partner integrations

---

## Provenance Gate Rules (`lib/gate.ts`)

1. If `source === "client_choice"` and text is non-empty: `confirmed`
2. If `quote` is null or empty: `missing`
3. Normalise `request` and `quote` (lowercase, collapse spaces, flatten curly quotes). If `quote` is not a verbatim substring: reject with `quote_not_found` and trigger retry with validation feedback
4. Inspect `sentenceAround(request, index)`: if it contains negations or hedges (`no`, `not`, `maybe`, `if possible`, `later`, `might`, `perhaps`, contractions): `unclear`
5. If `quote` contains vague qualifiers (`modern`, `simple`, `clean`, `quick`, `quickly`, `asap`, `nice`, `good`, `professional`, `user-friendly`): `unclear`
6. If `point.text` shares zero key words with `point.quote`: `unclear`
7. Otherwise: `confirmed`

---

## API Route Contract

| Method & Route | Input | Output | Status Codes |
| --- | --- | --- | --- |
| `POST /api/extract` | `{ text, allowFallback? }` | `{ points[], mode }` | `200`, `400`, `413`, `429`, `502` |
| `POST /api/interpret` | `{ points[], allowFallback? }` | `{ readings[3], mode }` | `200`, `400`, `422`, `429`, `502` |
| `POST /api/brief` | `{ points[], blocks[], allowFallback? }` | `{ briefText, briefFields[], checklist[], questions[], conflicts[], status }` | `200`, `400`, `422`, `429` |
| `POST /api/blind-test` | `{ briefText, blockTypes[], allowFallback? }` | `{ rebuiltBlocks[], missing[], guessed[], matchScore, summary }` | `200`, `400`, `422`, `429`, `502` |
| `POST /api/reply` | `{ points[], reply, allowFallback? }` | `{ points[], changes[], mode }` | `200`, `400`, `413`, `429`, `502` |
| `POST /api/sponsors/adaption` | `{ requestText, points[], blindTest? }` | `{ status, jsonl, datasetId? }` | `200`, `400`, `422`, `429`, `502` |
| `GET /api/health` | none | `{ ok, llm, cache, sponsors }` | `200` |

---

## Quick Start

```bash
git clone https://github.com/pallaviXD/Unmirage.git
cd Unmirage
npm install
cp .env.example .env.local
npm run dev
```

Open **http://localhost:3000**.

### Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `LLM_API_KEY` | Optional* | none | OpenAI-compatible API key (e.g. Groq free tier `llama-3.3-70b-versatile`). |
| `LLM_BASE_URL` | No | `https://api.groq.com/openai/v1` | Base URL for OpenAI-compatible inference. |
| `LLM_MODEL` | No | `llama-3.3-70b-versatile` | Model ID for OpenAI-compatible inference. |
| `GEMINI_API_KEY` | Optional* | none | Server-only Google Gemini API key. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model ID. |
| `OLLAMA_BASE_URL` | Optional* | none | Local Ollama server URL (`http://localhost:11434`). |
| `OLLAMA_MODEL` | No | `llama3.2` | Local Ollama model name. |
| `ADAPTION_API_KEY` | Optional | none | Adaption Labs Bearer token for live dataset sync. |
| `ALLOWED_ORIGIN` | No | none | Allowed CORS origin(s) for API routes. |

\*If no AI key is configured, Unmirage runs its deterministic rule engine (`lib/deterministic.ts`) when `allowFallback: true`, while strict mode returns `502` and preserves user input.

---

## Verification & Tests

```bash
npm test       # Vitest suite (25 tests across 4 files)
npm run typecheck
npm run build
```

Test coverage ([tests/](./tests)):
* [gate.test.ts](./tests/gate.test.ts): Fake quote rejection, hedges, vague modifiers, bakery case, prompt injection immunity, keyword overlap
* [extract.test.ts](./tests/extract.test.ts): Validation (`400`/`413`), `502` input preservation, retry with validation feedback, SHA-256 caching, IP rate limiting (`429`), CORS
* [round2.test.ts](./tests/round2.test.ts): 3 differing readings, undecided assumed block exclusion, Smart Merge conflicts, Blind Builder diff, client reply updates
* [sponsors.test.ts](./tests/sponsors.test.ts): General e-commerce extraction, Markdown export, Adaption Labs dataset sync, `/api/health`

---

## Team, Partners & Disclosures

* **Team**: Slaygency (Solo: **Pallavi M**, RNS Institute of Technology, Bengaluru)
* **Hackathon**: CodeAstra India 2026 (We Code Coders & Lufolio)
* **Partners**: Inkloom AI (`inkloom.art`, early-access credits & judging), Adaption Labs (`adaptionlabs.ai`, dataset sync), `.xyz` domain readiness
* **AI-Use Disclosure**: Built with Next.js App Router, TypeScript, Tailwind CSS, Three.js, Framer Motion, Zod, and Vitest, with AI coding assistance (Antigravity / Kiro / Manus). No database or accounts; workspace state persists in browser `localStorage` and server cache/rate limits are in-memory.
