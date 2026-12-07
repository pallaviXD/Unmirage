import type { Point, PointCategory } from "../schema";

interface ChecklistItem {
  id: string;
  text: string;
  category: PointCategory;
  isCoveredBy: (point: Point) => boolean;
}

function textAndQuote(point: Point): string {
  return `${point.text} ${point.quote ?? ""}`.toLowerCase();
}

export const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "checklist-pages",
    text: "Pages",
    category: "deliverable",
    isCoveredBy: (p) =>
      /\b(?:pages?|screens?|views?|sections?|sitemap|landing\s+page|home\s*page|about\s+page|contact\s+page)\b/i.test(
        textAndQuote(p)
      ),
  },
  {
    id: "checklist-features",
    text: "Features",
    category: "feature",
    isCoveredBy: (p) =>
      p.category === "feature" ||
      /\b(?:features?|functionality|capabilities?|ordering|checkout|payment|login|auth|search|blog|booking|cart|dashboard)\b/i.test(
        textAndQuote(p)
      ),
  },
  {
    id: "checklist-content-owner",
    text: "Content owner",
    category: "responsibility",
    isCoveredBy: (p) =>
      p.category === "responsibility" ||
      /\b(?:content|copy|copywriting|photos?|images?|assets?|text\s+provided|owner|responsible|who\s+will)\b/i.test(
        textAndQuote(p)
      ),
  },
  {
    id: "checklist-deadline",
    text: "Deadline",
    category: "date",
    isCoveredBy: (p) =>
      p.category === "date" ||
      /\b(?:deadline|due|launch|timeline|schedule|quickly|quick|asap|urgent|soon|days?|weeks?|months?|by\s+\w+)\b/i.test(
        textAndQuote(p)
      ),
  },
  {
    id: "checklist-budget",
    text: "Budget",
    category: "constraint",
    isCoveredBy: (p) =>
      /\b(?:budget|cost|price|pricing|fee|rate|spend|afford|dollars?|usd|eur|inr)\b|[$€£₹]\s*\d/i.test(
        textAndQuote(p)
      ),
  },
  {
    id: "checklist-definition-of-done",
    text: "Definition of done",
    category: "constraint",
    isCoveredBy: (p) =>
      /\b(?:definition\s+of\s+done|acceptance\s+criteria|sign[\s-]?off|approval|completion|handover|handoff|done\s+when)\b/i.test(
        textAndQuote(p)
      ),
  },
];

/**
 * Append any checklist item not covered by a confirmed or unclear point
 * as a "missing" point with no quote.
 */
export function applyChecklist(points: Point[]): Point[] {
  const coveredPoints = points.filter(
    (p) => p.label === "confirmed" || p.label === "unclear"
  );

  const missingPoints: Point[] = [];
  for (const item of CHECKLIST_ITEMS) {
    const isCovered = coveredPoints.some((p) => item.isCoveredBy(p));
    if (!isCovered) {
      missingPoints.push({
        id: item.id,
        text: item.text,
        category: item.category,
        label: "missing",
        source: "request",
      });
    }
  }

  return [...points, ...missingPoints];
}
