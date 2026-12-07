import type { BlindTestResponse, Point } from "../schema";

const DEFAULT_ADAPTION_BASE_URL = "https://api.prod.adaptionlabs.ai";

export interface AdaptionSyncInput {
  datasetName?: string;
  requestText: string;
  points: Point[];
  blindTest?: BlindTestResponse | null;
}

export interface AdaptionSyncResult {
  status: "synced" | "preview_ready" | "error";
  provider: "adaption_labs";
  endpoint: string;
  datasetId?: string;
  jsonl: string;
  message: string;
}

export function getAdaptionStatus() {
  const apiKey = process.env.ADAPTION_API_KEY?.trim();
  return {
    configured: Boolean(apiKey),
    baseUrl:
      process.env.ADAPTION_BASE_URL?.trim() || DEFAULT_ADAPTION_BASE_URL,
    hasApiKey: Boolean(apiKey),
  };
}

export function buildAdaptionEvalJsonl(input: AdaptionSyncInput): string {
  const confirmed = input.points.filter((p) => p.label === "confirmed");
  const unclear = input.points.filter((p) => p.label === "unclear");
  const missing = input.points.filter((p) => p.label === "missing");

  const row = {
    input_request: input.requestText,
    expected_extraction: input.points.map((p) => ({
      text: p.text,
      category: p.category,
      label: p.label,
      quote: p.quote ?? null,
      source: p.source,
    })),
    metadata: {
      provenance_gate_verified: true,
      confirmed_count: confirmed.length,
      unclear_count: unclear.length,
      missing_count: missing.length,
      blind_match_score: input.blindTest?.matchScore ?? null,
    },
  };

  return JSON.stringify(row);
}

export async function syncDatasetToAdaption(
  input: AdaptionSyncInput,
  options?: { fetchFn?: typeof fetch }
): Promise<AdaptionSyncResult> {
  const jsonl = buildAdaptionEvalJsonl(input);
  const apiKey = process.env.ADAPTION_API_KEY?.trim();
  const baseUrl = (
    process.env.ADAPTION_BASE_URL?.trim() || DEFAULT_ADAPTION_BASE_URL
  ).replace(/\/+$/, "");
  const endpoint = `${baseUrl}/api/v1/datasets`;

  if (!apiKey) {
    return {
      status: "preview_ready",
      provider: "adaption_labs",
      endpoint,
      jsonl,
      message:
        "Generated Adaption Labs evaluation JSONL record. Add ADAPTION_API_KEY in .env.local to sync datasets directly.",
    };
  }

  const fetchFn = options?.fetchFn ?? fetch;
  const res = await fetchFn(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      name: input.datasetName || `unmirage-provenance-${Date.now()}`,
      description:
        "Verified scope extraction and blind-builder evaluation dataset from Unmirage.",
      records: [JSON.parse(jsonl)],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return {
      status: "error",
      provider: "adaption_labs",
      endpoint,
      jsonl,
      message: `Adaption Labs API returned ${res.status}${
        errText ? `: ${errText.slice(0, 160)}` : ""
      }`,
    };
  }

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    dataset_id?: string;
  };

  return {
    status: "synced",
    provider: "adaption_labs",
    endpoint,
    datasetId: data.id ?? data.dataset_id,
    jsonl,
    message: "Provenance dataset synced to Adaption Labs.",
  };
}
