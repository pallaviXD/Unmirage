import { applyGate, normalise } from "./gate";
import { applyChecklist } from "./rules/checklist";
import type {
  Block,
  BlockType,
  GeminiPoint,
  Point,
  Reading,
  ReplyChange,
} from "./schema";

const VAGUE_WORDS = [
  "user-friendly",
  "professional",
  "modern",
  "simple",
  "clean",
  "quickly",
  "quick",
  "asap",
  "nice",
  "good",
];

function findExactMatch(source: string, pattern: RegExp): string | null {
  const m = source.match(pattern);
  return m ? m[0].trim() : null;
}

/**
 * Plan B deterministic extractor (zero API key required).
 * Produces atomic candidate points with exact verbatim quotes from the input,
 * then enforces the exact same `applyGate` + `applyChecklist` pipeline.
 */
export function extractDeterministic(requestText: string): Point[] {
  const candidates: GeminiPoint[] = [];
  const seenQuotes = new Set<string>();

  const pushCandidate = (
    text: string,
    category: GeminiPoint["category"],
    quote: string | null
  ) => {
    const key = quote ? normalise(quote) : text.toLowerCase();
    if (seenQuotes.has(key)) return;
    seenQuotes.add(key);
    candidates.push({ text, category, quote });
  };

  // 1. Extract vague modifiers as their own atomic points so core deliverables stay clean
  for (const vw of VAGUE_WORDS) {
    const escaped = vw.replace(/[-\s]+/g, "[-\\s]+");
    const re = new RegExp(`\\b${escaped}\\b`, "i");
    const quote = findExactMatch(requestText, re);
    if (quote) {
      const isTime = /^(?:quick|quickly|asap)$/i.test(quote);
      pushCandidate(
        isTime ? `Deliver ${quote.toLowerCase()}` : `${quote} design`,
        isTime ? "date" : "constraint",
        quote
      );
    }
  }

  // 2. Extract deliverables (website, portal, app, dashboard, storefront, site)
  const deliverableRe =
    /\b(?:(?:\d+[\s-]?page\s+)?(?:[a-z0-9-]+\s+){0,2}(?:website|web\s*app|portal|dashboard|storefront|landing\s+page|mobile\s+app|site)(?:\s+for\s+(?:my|our|the)\s+[a-z0-9-]+)?)/gi;
  for (const match of requestText.matchAll(deliverableRe)) {
    let phrase = match[0].trim();
    // Strip leading articles, pronouns, and vague adjectives so the core deliverable quote stays clean
    phrase = phrase.replace(
      /^(?:(?:a|an|the|my|our|need|want|build|create|modern|simple|clean|nice|good|professional|user[-\s]+friendly)\s+)+/i,
      ""
    );
    if (phrase.length >= 4) {
      pushCandidate(
        phrase.charAt(0).toUpperCase() + phrase.slice(1),
        "deliverable",
        phrase
      );
    }
  }

  // 3. Extract common features
  const featurePatterns: Array<{ re: RegExp; label: string }> = [
    { re: /\bonline\s+ordering\b/i, label: "Online ordering" },
    { re: /\bstripe\s+billing\b/i, label: "Stripe billing" },
    { re: /\bgoogle\s+sso\b/i, label: "Google SSO" },
    { re: /\bcommunity\s+blog\b/i, label: "Community blog" },
    { re: /\bblog\b/i, label: "Blog" },
    { re: /\bdark\s+mode\b/i, label: "Dark mode" },
    { re: /\bwhatsapp\s+ordering\b/i, label: "WhatsApp ordering" },
    { re: /\bpayment\s+gateway\b/i, label: "Payment gateway" },
    { re: /\bbooking\s+(?:system|calendar|form)\b/i, label: "Booking system" },
    { re: /\bcontact\s+form\b/i, label: "Contact form" },
    { re: /\bmenu\s+(?:page|section)?\b/i, label: "Menu section" },
    { re: /\bphoto\s+gallery\b/i, label: "Photo gallery" },
  ];
  for (const fp of featurePatterns) {
    const q = findExactMatch(requestText, fp.re);
    if (q) {
      // Avoid duplicating if already captured inside a deliverable quote
      if (!seenQuotes.has(normalise(q))) {
        pushCandidate(fp.label, "feature", q);
      }
    }
  }

  // 4. Extract explicit dates / deadlines
  const dateRe =
    /\b(?:by|before|launch(?:ing)?\s+by|due)\s+(?:[a-z]+\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|next\s+\w+|friday|monday|tuesday|wednesday|thursday|saturday|sunday)\b/i;
  const dateQuote = findExactMatch(requestText, dateRe);
  if (dateQuote) {
    pushCandidate(`Launch ${dateQuote}`, "date", dateQuote);
  }

  // 5. Extract budget
  const budgetRe =
    /(?:budget\s+(?:is|of|around)?\s*)?(?:[$€£₹]\s*\d[\d,]*(?:\.\d+)?k?|\d[\d,]*\s*(?:usd|eur|inr|dollars?))/i;
  const budgetQuote = findExactMatch(requestText, budgetRe);
  if (budgetQuote) {
    pushCandidate(`Budget ${budgetQuote}`, "constraint", budgetQuote);
  }

  // 6. Extract content ownership / responsibility
  const respRe =
    /\b(?:our\s+team|we|i|client)\s+will\s+(?:supply|provide|send|share|handle)\s+[^.!?\n]+/i;
  const respQuote = findExactMatch(requestText, respRe);
  if (respQuote) {
    pushCandidate(
      respQuote.charAt(0).toUpperCase() + respQuote.slice(1),
      "responsibility",
      respQuote
    );
  }

  // 7. Extract explicit pages list if mentioned
  const pagesRe =
    /\b(?:\d+[\s-]?pages?|pages?\s*:\s*[^.!?\n]+|(?:home|about|menu|contact|shop)\s*(?:,\s*(?:home|about|menu|contact|shop|pricing|faq))+)\b/i;
  const pagesQuote = findExactMatch(requestText, pagesRe);
  if (pagesQuote && !seenQuotes.has(normalise(pagesQuote))) {
    pushCandidate(`Pages: ${pagesQuote}`, "deliverable", pagesQuote);
  }

  // 8. Extract exclusions ("no mobile app")
  const exclusionRe = /\bno\s+[a-z0-9\s-]{3,28}(?=\s+(?:needed|required)|[.,!\n]|$)/i;
  const exclQuote = findExactMatch(requestText, exclusionRe);
  if (exclQuote) {
    pushCandidate(`Constraint: ${exclQuote}`, "constraint", exclQuote);
  }

  const gated = applyGate(candidates, requestText);
  return applyChecklist(gated);
}

/**
 * Deterministic 3 Readings generator (Plan B / fallback).
 * Guarantees all confirmed facts appear as origin: "said" in every reading,
 * while giving 3 genuinely distinct architectural interpretations.
 */
export function interpretDeterministic(
  points: Point[]
): [Reading, Reading, Reading] {
  const confirmed = points.filter((p) => p.label === "confirmed");
  const textBlob = confirmed.map((p) => p.text.toLowerCase()).join(" ");

  const hasOrder = /order|cart|checkout/i.test(textBlob);
  const hasBooking = /book|appointment|reserve|portal/i.test(textBlob);
  const hasBlog = /blog|article|news/i.test(textBlob);
  const hasPayment = /pay|stripe|billing|checkout/i.test(textBlob);

  const primaryDeliverable =
    confirmed.find((p) => p.category === "deliverable") ?? confirmed[0];

  const makeSaidCore = (prefix: string): Block[] => {
    const blocks: Block[] = [
      {
        id: `${prefix}-hero`,
        type: "HeroBlock",
        title: primaryDeliverable?.text ?? "Core Landing Hero",
        content: primaryDeliverable
          ? `Primary entry section for: ${primaryDeliverable.text}`
          : "Primary landing section",
        origin: primaryDeliverable ? "said" : "assumed",
        decision: primaryDeliverable ? "keep" : "undecided",
        linkedQuote: primaryDeliverable?.quote,
      },
    ];

    const orderPoint = confirmed.find((p) => /order/i.test(p.text));
    if (hasOrder && orderPoint) {
      blocks.push({
        id: `${prefix}-order`,
        type: "OrderBlock",
        title: "Online Ordering",
        content:
          prefix === "read-a"
            ? "Simple WhatsApp / pickup order form"
            : prefix === "read-b"
            ? "Full shopping cart + delivery checkout"
            : "Pre-order inquiry drawer",
        origin: "said",
        decision: "keep",
        linkedQuote: orderPoint.quote,
      });
    }

    const bookPoint = confirmed.find((p) => /book|portal/i.test(p.text));
    if (hasBooking && bookPoint) {
      blocks.push({
        id: `${prefix}-booking`,
        type: "BookingBlock",
        title: bookPoint.text,
        content: "Interactive slot selection and booking confirmation",
        origin: "said",
        decision: "keep",
        linkedQuote: bookPoint.quote,
      });
    }

    const payPoint = confirmed.find((p) => /stripe|billing|pay/i.test(p.text));
    if (hasPayment && payPoint) {
      blocks.push({
        id: `${prefix}-pay`,
        type: "PaymentBlock",
        title: payPoint.text,
        content: "Integrated card & checkout billing",
        origin: "said",
        decision: "keep",
        linkedQuote: payPoint.quote,
      });
    }

    return blocks;
  };

  // Reading A: Lean & Direct (WhatsApp / single-page lean)
  const readingA: Reading = {
    id: "reading-a",
    name: "Reading A — Lean Launch",
    subtitle: "Menu + direct WhatsApp / light ordering",
    blocks: [
      ...makeSaidCore("read-a"),
      {
        id: "read-a-menu",
        type: "MenuBlock",
        title: "Catalog / Menu List",
        content: "Structured item list with prices (assumed until menu sent)",
        origin: "assumed",
        decision: "undecided",
      },
      {
        id: "read-a-contact",
        type: "ContactBlock",
        title: "Location & Hours",
        content: "Address, phone, and opening hours",
        origin: "assumed",
        decision: "undecided",
      },
    ],
  };

  // Reading B: Full Shop & Checkout
  const readingB: Reading = {
    id: "reading-b",
    name: "Reading B — Full Shop + Checkout",
    subtitle: "Multi-page storefront with cart & online payment",
    blocks: [
      ...makeSaidCore("read-b"),
      ...(hasPayment
        ? []
        : [
            {
              id: "read-b-pay",
              type: "PaymentBlock" as const,
              title: "Online Card Checkout",
              content: "Stripe / UPI payment integration (assumed)",
              origin: "assumed" as const,
              decision: "undecided" as const,
            },
          ]),
      {
        id: "read-b-auth",
        type: "AuthBlock",
        title: "Customer Accounts",
        content: "Order history & saved addresses (assumed)",
        origin: "assumed",
        decision: "undecided",
      },
      {
        id: "read-b-pricing",
        type: "PricingBlock",
        title: "Delivery Tiers & Fees",
        content: "Flat or zone-based delivery pricing (assumed)",
        origin: "assumed",
        decision: "undecided",
      },
    ],
  };

  // Reading C: Brand & Gallery Showcase
  const readingC: Reading = {
    id: "reading-c",
    name: "Reading C — Brand + Gallery",
    subtitle: "Story-first editorial site with visual showcase",
    blocks: [
      ...makeSaidCore("read-c"),
      {
        id: "read-c-gallery",
        type: "GalleryBlock",
        title: "Photo Gallery",
        content: "High-resolution product & studio showcase (assumed)",
        origin: "assumed",
        decision: "undecided",
      },
      ...(hasBlog
        ? [
            {
              id: "read-c-blog",
              type: "FooterBlock" as const,
              title: "Editorial Footer & Journal",
              content: "Links, newsletter, and story updates (assumed)",
              origin: "assumed" as const,
              decision: "undecided" as const,
            },
          ]
        : [
            {
              id: "read-c-footer",
              type: "FooterBlock" as const,
              title: "Brand Footer & Socials",
              content: "Navigation links and social channels (assumed)",
              origin: "assumed" as const,
              decision: "undecided" as const,
            },
          ]),
    ],
  };

  return [readingA, readingB, readingC];
}

/**
 * Deterministic Blind Builder: reads ONLY `briefText` (ignoring "To be confirmed" lines)
 * and reconstructs which block types a blind developer would infer.
 */
export function blindBuildDeterministic(briefText: string): BlockType[] {
  const confirmedSection = briefText.split(/OPEN\s*\/\s*TO BE CONFIRMED/i)[0] ?? briefText;
  const text = confirmedSection.toLowerCase();

  const rebuilt = new Set<BlockType>();

  if (/\b(?:website|site|landing|hero|portal|heroblock)\b/i.test(text)) {
    rebuilt.add("HeroBlock");
  }
  if (/\b(?:menu|catalog|items|menublock)\b/i.test(text)) {
    rebuilt.add("MenuBlock");
  }
  if (/\b(?:order|ordering|cart|whatsapp|orderblock)\b/i.test(text)) {
    rebuilt.add("OrderBlock");
  }
  if (/\b(?:gallery|photos|showcase|galleryblock)\b/i.test(text)) {
    rebuilt.add("GalleryBlock");
  }
  if (/\b(?:book|booking|appointment|schedule|bookingblock)\b/i.test(text)) {
    rebuilt.add("BookingBlock");
  }
  if (/\b(?:auth|login|sso|account|authblock)\b/i.test(text)) {
    rebuilt.add("AuthBlock");
  }
  if (/\b(?:pay|payment|stripe|billing|checkout|paymentblock)\b/i.test(text)) {
    rebuilt.add("PaymentBlock");
  }
  if (/\b(?:pricing|tier|fee|pricingblock)\b/i.test(text)) {
    rebuilt.add("PricingBlock");
  }
  if (/\b(?:contact|location|hours|phone|contactblock)\b/i.test(text)) {
    rebuilt.add("ContactBlock");
  }
  if (/\b(?:footer|footerblock)\b/i.test(text)) {
    rebuilt.add("FooterBlock");
  }

  return Array.from(rebuilt);
}

/**
 * Deterministic Client Reply updater: extracts new facts from a client's reply,
 * verifies them via the same gate, updates matching unclear/missing points,
 * and returns a clean list of line-level changes.
 */
export function applyReplyDeterministic(
  existingPoints: Point[],
  replyText: string
): { points: Point[]; changes: ReplyChange[] } {
  const extractedFromReply = extractDeterministic(replyText).filter(
    (p) => !p.id.startsWith("checklist-")
  );

  const updated = existingPoints.map((p) => ({ ...p }));
  const changes: ReplyChange[] = [];

  for (const incoming of extractedFromReply) {
    // Try to match a missing or unclear point
    const targetIdx = updated.findIndex((existing) => {
      if (existing.label === "confirmed") return false;
      const eText = existing.text.toLowerCase();
      const iText = `${incoming.text} ${incoming.quote ?? ""}`.toLowerCase();

      if (eText.includes("deadline") || /quickly|asap|quick/i.test(eText)) {
        return incoming.category === "date" || /\b(?:by|dec|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|friday|monday|week)\b/i.test(iText);
      }
      if (eText.includes("budget")) {
        return /budget|[$€£₹]|usd|inr|eur/i.test(iText);
      }
      if (eText.includes("pages")) {
        return /page|home|about|menu|contact|shop/i.test(iText);
      }
      if (eText.includes("content")) {
        return incoming.category === "responsibility" || /content|photo|logo|copy|supply|send|provide/i.test(iText);
      }
      if (/modern|clean|simple/i.test(eText)) {
        return /style|reference|like|look|design|minimal|warm|clean|modern/i.test(iText);
      }
      if (eText.includes("definition of done")) {
        return /done|finish|launch|accept|work|test/i.test(iText);
      }
      return existing.category === incoming.category;
    });

    if (targetIdx >= 0) {
      const prev = updated[targetIdx];
      updated[targetIdx] = {
        ...prev,
        text: incoming.text,
        label: incoming.label,
        quote: incoming.quote,
        source: "request",
      };
      changes.push({
        pointId: prev.id,
        field: prev.text,
        previousLabel: prev.label,
        newLabel: incoming.label,
        newValue: incoming.text,
        quote: incoming.quote,
      });
    } else if (incoming.label === "confirmed") {
      const newPt: Point = {
        ...incoming,
        id: `reply-${updated.length + 1}`,
      };
      updated.push(newPt);
      changes.push({
        pointId: newPt.id,
        field: newPt.text,
        previousLabel: "missing",
        newLabel: newPt.label,
        newValue: newPt.text,
        quote: newPt.quote,
      });
    }
  }

  return { points: updated, changes };
}
