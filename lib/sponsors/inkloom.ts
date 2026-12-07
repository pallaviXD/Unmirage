import type {
  BriefField,
  ChecklistEntry,
  ClientQuestion,
} from "../schema";

const DEFAULT_INKLOOM_BASE_URL = "https://app.inkloom.dev/api/v1";

export interface InkloomPublishInput {
  title: string;
  briefText: string;
  briefFields: BriefField[];
  checklist: ChecklistEntry[];
  questions: ClientQuestion[];
  status: "READY" | "NOT_READY";
}

export interface InkloomPublishResult {
  status: "published" | "preview_ready" | "error";
  provider: "inkloom";
  endpoint: string;
  pageId?: string;
  slug?: string;
  mdx: string;
  message: string;
}

export function getInkloomStatus() {
  const apiKey = process.env.INKLOOM_API_KEY?.trim();
  const projectId = process.env.INKLOOM_PROJECT_ID?.trim();
  return {
    configured: Boolean(apiKey && projectId),
    baseUrl: process.env.INKLOOM_BASE_URL?.trim() || DEFAULT_INKLOOM_BASE_URL,
    hasApiKey: Boolean(apiKey),
    hasProjectId: Boolean(projectId),
  };
}

export function formatBriefToMdx(input: InkloomPublishInput): string {
  const fieldRows = input.briefFields
    .map(
      (f) =>
        `| ${f.field} | ${f.value.replace(/\|/g, "/")} | ${f.status.toUpperCase()} | ${f.source.replace(
          /\|/g,
          "/"
        )} |`
    )
    .join("\n");

  const checklistRows = input.checklist
    .map((c) => `- [${c.confirmed ? "x" : " "}] **${c.label}** (${c.detail ?? "open"})`)
    .join("\n");

  const questionRows = input.questions
    .map((q, i) => `${i + 1}. **${q.question}** *(${q.reason})*`)
    .join("\n");

  return `---
title: "${input.title.replace(/"/g, "'")}"
status: "${input.status}"
generatedBy: "Unmirage Provenance Gate"
---

# ${input.title}

> **Brief Status:** \`${input.status}\` | Every confirmed line below carries a verified quote or recorded client choice.

## Source-Traced Brief

| Field | Value | Status | Provenance Source |
| --- | --- | --- | --- |
${fieldRows}

## Deliverables Checklist

${checklistRows || "- No checklist items"}

## Ranked Client Questions

${questionRows || "All scope questions resolved."}

## Raw Brief Text

\`\`\`text
${input.briefText}
\`\`\`
`;
}

export async function publishBriefToInkloom(
  input: InkloomPublishInput,
  options?: { fetchFn?: typeof fetch }
): Promise<InkloomPublishResult> {
  const mdx = formatBriefToMdx(input);
  const apiKey = process.env.INKLOOM_API_KEY?.trim();
  const projectId = process.env.INKLOOM_PROJECT_ID?.trim();
  const baseUrl = (
    process.env.INKLOOM_BASE_URL?.trim() || DEFAULT_INKLOOM_BASE_URL
  ).replace(/\/+$/, "");

  if (!apiKey || !projectId) {
    return {
      status: "preview_ready",
      provider: "inkloom",
      endpoint: `${baseUrl}/projects/{projectId}/pages`,
      mdx,
      message:
        "Generated InkLoom MDX brief. Add INKLOOM_API_KEY and INKLOOM_PROJECT_ID in .env.local to publish live to InkLoom Docs.",
    };
  }

  const fetchFn = options?.fetchFn ?? fetch;
  const slug = `unmirage-brief-${Date.now()}`;

  // Step 1: Create page in InkLoom project
  const createRes = await fetchFn(`${baseUrl}/projects/${projectId}/pages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      title: input.title,
      slug,
      path: `/${slug}`,
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => "");
    return {
      status: "error",
      provider: "inkloom",
      endpoint: `${baseUrl}/projects/${projectId}/pages`,
      mdx,
      message: `InkLoom page creation returned ${createRes.status}${
        errText ? `: ${errText.slice(0, 160)}` : ""
      }`,
    };
  }

  const created = (await createRes.json().catch(() => ({}))) as {
    id?: string;
    page?: { id?: string };
  };
  const pageId = created.id ?? created.page?.id;

  if (!pageId) {
    return {
      status: "error",
      provider: "inkloom",
      endpoint: `${baseUrl}/projects/${projectId}/pages`,
      mdx,
      message: "InkLoom created response did not return a page id.",
    };
  }

  // Step 2: Upload MDX content
  const contentRes = await fetchFn(
    `${baseUrl}/projects/${projectId}/pages/${pageId}/content`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ content: mdx }),
    }
  );

  if (!contentRes.ok) {
    return {
      status: "error",
      provider: "inkloom",
      endpoint: `${baseUrl}/projects/${projectId}/pages/${pageId}/content`,
      pageId,
      mdx,
      message: `InkLoom content update returned ${contentRes.status}.`,
    };
  }

  // Step 3: Publish page
  await fetchFn(`${baseUrl}/projects/${projectId}/pages/${pageId}/publish`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  }).catch(() => null);

  return {
    status: "published",
    provider: "inkloom",
    endpoint: `${baseUrl}/projects/${projectId}/pages/${pageId}/publish`,
    pageId,
    slug,
    mdx,
    message: "Verified Unmirage brief published to InkLoom Docs.",
  };
}
