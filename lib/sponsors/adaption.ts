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
  s3Key?: string;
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

/**
 * Sync verified Unmirage evaluation JSONL to Adaption Labs using the official
 * 3-step upload lifecycle:
 *   1. POST /api/v1/datasets/upload/initiate
 *   2. PUT <pre-signed upload_url>
 *   3. POST /api/v1/datasets/upload/complete
 */
export async function syncDatasetToAdaption(
  input: AdaptionSyncInput,
  options?: { fetchFn?: typeof fetch }
): Promise<AdaptionSyncResult> {
  const jsonl = buildAdaptionEvalJsonl(input) + "\n";
  const apiKey = process.env.ADAPTION_API_KEY?.trim();
  const baseUrl = (
    process.env.ADAPTION_BASE_URL?.trim() || DEFAULT_ADAPTION_BASE_URL
  ).replace(/\/+$/, "");
  const initiateUrl = `${baseUrl}/api/v1/datasets/upload/initiate`;
  const completeUrl = `${baseUrl}/api/v1/datasets/upload/complete`;

  if (!apiKey) {
    return {
      status: "preview_ready",
      provider: "adaption_labs",
      endpoint: initiateUrl,
      jsonl: jsonl.trim(),
      message:
        "Generated Adaption Labs evaluation JSONL record. Add ADAPTION_API_KEY in .env.local to sync datasets directly.",
    };
  }

  const fetchFn = options?.fetchFn ?? fetch;
  const datasetName = input.datasetName || `unmirage-provenance-${Date.now()}`;

  // Step 1: Initiate pre-signed S3 upload
  const initRes = await fetchFn(initiateUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      name: datasetName,
      file_format: "jsonl",
    }),
  });

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => "");
    return {
      status: "error",
      provider: "adaption_labs",
      endpoint: initiateUrl,
      jsonl: jsonl.trim(),
      message: `Adaption Labs initiate returned ${initRes.status}${
        errText ? `: ${errText.slice(0, 160)}` : ""
      }`,
    };
  }

  const initData = (await initRes.json().catch(() => ({}))) as {
    upload_url?: string;
    s3_key?: string;
  };
  if (!initData.upload_url) {
    return {
      status: "error",
      provider: "adaption_labs",
      endpoint: initiateUrl,
      jsonl: jsonl.trim(),
      message: "Adaption Labs initiate did not return an upload_url.",
    };
  }

  const s3Key =
    initData.s3_key ||
    new URL(initData.upload_url).pathname.replace(/^\/+/, "");

  // Step 2: Upload JSONL bytes to S3 pre-signed URL
  const putRes = await fetchFn(initData.upload_url, {
    method: "PUT",
    headers: { "Content-Type": "application/octet-stream" },
    body: jsonl,
  });

  if (!putRes.ok) {
    return {
      status: "error",
      provider: "adaption_labs",
      endpoint: initiateUrl,
      s3Key,
      jsonl: jsonl.trim(),
      message: `Adaption Labs S3 upload returned ${putRes.status}.`,
    };
  }

  // Step 3: Complete dataset registration
  const fileSizeBytes = new TextEncoder().encode(jsonl).length;
  const completeRes = await fetchFn(completeUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      s3_key: s3Key,
      name: datasetName,
      file_format: "jsonl",
      file_size_bytes: fileSizeBytes,
    }),
  });

  if (!completeRes.ok) {
    const errText = await completeRes.text().catch(() => "");
    return {
      status: "error",
      provider: "adaption_labs",
      endpoint: completeUrl,
      s3Key,
      jsonl: jsonl.trim(),
      message: `Adaption Labs complete returned ${completeRes.status}${
        errText ? `: ${errText.slice(0, 160)}` : ""
      }`,
    };
  }

  const completeData = (await completeRes.json().catch(() => ({}))) as {
    id?: string;
    dataset_id?: string;
    dataset?: { id?: string };
  };

  return {
    status: "synced",
    provider: "adaption_labs",
    endpoint: completeUrl,
    datasetId:
      completeData.id ?? completeData.dataset_id ?? completeData.dataset?.id,
    s3Key,
    jsonl: jsonl.trim(),
    message: "Provenance evaluation dataset uploaded and registered in Adaption Labs.",
  };
}
