import type {
  BriefField,
  ChecklistEntry,
  ClientQuestion,
} from "./schema";

export interface MarkdownBriefInput {
  title: string;
  briefText: string;
  briefFields: BriefField[];
  checklist: ChecklistEntry[];
  questions: ClientQuestion[];
  status: "READY" | "NOT_READY";
}

export function getInkloomPartnerStatus() {
  return {
    name: "Inkloom AI",
    url: "https://inkloom.art",
    role: "Title Sponsor & Round 3 Judging Partner",
    generationStatus: "early_access",
    creditsReserved: "$100",
  };
}

/**
 * Format a verified Unmirage brief, provenance table, deliverables checklist,
 * and prioritised client questions into clean portable Markdown.
 */
export function formatBriefToMarkdown(input: MarkdownBriefInput): string {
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
    .map(
      (c) =>
        `- [${c.confirmed ? "x" : " "}] **${c.label}** (${c.detail ?? "open"})`
    )
    .join("\n");

  const questionRows = input.questions
    .map((q, i) => `${i + 1}. **${q.question}** *(${q.reason})*`)
    .join("\n");

  return `# ${input.title}

> **Brief Status:** \`${input.status}\` | Every confirmed line below carries a verified quote or recorded client choice.

## Source-Traced Brief

| Field | Value | Status | Provenance Source |
| --- | --- | --- | --- |
${fieldRows}

## Deliverables Checklist

${checklistRows || "- No checklist items"}

## Ranked Client Questions

${questionRows || "All scope questions resolved."}

## Summary Text

\`\`\`text
${input.briefText}
\`\`\`
`;
}
